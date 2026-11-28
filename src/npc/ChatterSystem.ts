import { TypedEmitter } from '../core/TypedEmitter';
import type { LocalizationService } from '../core/i18n/LocalizationService';
import type { LanguageId } from '../core/i18n/types';
import type { Civilian } from './Civilian';
import type { CrowdMoodState } from '../election/mood/crowdMoodTypes';
import { ACT_1_CHATTER, MOOD_CHATTER, type ChatterItem } from './chatterData';

export interface ActiveChatter {
  readonly id: string;
  readonly speakerId: string;
  readonly speakerName: string;
  readonly text: string;
  readonly speakerX: number;
  readonly speakerZ: number;
  /** Seconds remaining for this speech bubble to stay visible */
  timer: number;
}

export interface ChatterEvents {
  chatterSpoken: ActiveChatter;
  chatterCleared: { readonly speakerId: string };
}

/** What the crowd's mood does to chatter. Read each time a line is chosen; calm leaves chatter exactly as it was. */
export interface ChatterMood {
  readonly state: CrowdMoodState;
  /** Scales the gap between lines (< 1 = more often). */
  readonly intervalScale: number;
  /** Chance that the next line is a mood line. */
  readonly lineChance: number;
}

export interface ChatterSystemOptions {
  readonly i18n: LocalizationService;
  readonly chatterPool?: readonly ChatterItem[];
  /** Lines for a crowd that is not calm (default: the built-in mood lines). */
  readonly moodPool?: readonly ChatterItem[];
  /** The crowd's mood right now, if there is one. */
  readonly mood?: () => ChatterMood;
  /** Minimum interval in seconds between chatter lines across the entire polling unit (default: 14s) */
  readonly minIntervalSeconds?: number;
  /** Maximum interval in seconds (default: 26s) */
  readonly maxIntervalSeconds?: number;
  /** Bubble duration in seconds (default: 4.5s) */
  readonly bubbleDurationSeconds?: number;
  /** Maximum audible/visible radius in metres from player to show chatter (default: 12m) */
  readonly playerProximityRadius?: number;
}

/**
 * Manages organic, non-intrusive NPC ambient text chatter across the polling unit.
 *
 * Rules:
 * - Does not spam (spaced out by 14-26 seconds)
 * - Only one NPC speaks at any given time (no overlapping dialogue)
 * - Selects an active civilian within reasonable proximity of the player
 * - Avoids recent repeats with a memory buffer
 * - Automatically localizes to current language (English and Pidgin)
 * - Safe to pause/resume during tutorial popups, accreditation, or private voting
 */
export class ChatterSystem {
  readonly events = new TypedEmitter<ChatterEvents>();
  private readonly i18n: LocalizationService;
  private readonly pool: readonly ChatterItem[];
  private readonly moodPool: readonly ChatterItem[];
  private readonly mood: (() => ChatterMood) | null;
  private readonly minInterval: number;
  private readonly maxInterval: number;
  private readonly bubbleDuration: number;
  private readonly proximityRadius: number;

  private activeChatter: ActiveChatter | null = null;
  private timer = 0;
  private nextInterval = 12;
  private recentItemIds: string[] = [];
  private paused = false;

  constructor(options: ChatterSystemOptions) {
    this.i18n = options.i18n;
    this.pool = options.chatterPool ?? ACT_1_CHATTER;
    this.moodPool = options.moodPool ?? MOOD_CHATTER;
    this.mood = options.mood ?? null;
    this.minInterval = options.minIntervalSeconds ?? 14;
    this.maxInterval = options.maxIntervalSeconds ?? 26;
    this.bubbleDuration = options.bubbleDurationSeconds ?? 4.5;
    this.proximityRadius = options.playerProximityRadius ?? 12;

    this.nextInterval = this.randomRange(this.minInterval, this.maxInterval);
  }

  get currentChatter(): ActiveChatter | null {
    return this.activeChatter;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  pause(): void {
    this.paused = true;
    this.clearCurrent();
  }

  resume(): void {
    this.paused = false;
  }

  clearCurrent(): void {
    if (this.activeChatter) {
      const speakerId = this.activeChatter.speakerId;
      this.activeChatter = null;
      this.events.emit('chatterCleared', { speakerId });
    }
  }

  /**
   * Updates chatter timer and manages active speech bubble lifetime.
   * `playerX` and `playerZ` are player coordinates.
   * `civilians` is the list of active NPCs in the scene.
   */
  update(dt: number, playerX: number, playerZ: number, civilians: readonly Civilian[]): void {
    if (this.paused || !(dt > 0) || !Number.isFinite(dt)) return;

    // 1. Update active bubble timer
    if (this.activeChatter) {
      this.activeChatter.timer -= dt;
      if (this.activeChatter.timer <= 0) {
        this.clearCurrent();
      } else {
        // Keep active chatter coordinates synced with speaking civilian if they move
        const speaker = civilians.find((c) => c.id === this.activeChatter?.speakerId);
        if (speaker) {
          (this.activeChatter as { speakerX: number }).speakerX = speaker.x;
          (this.activeChatter as { speakerZ: number }).speakerZ = speaker.z;
        }
      }
    }

    // 2. Advance interval timer towards next chatter line
    this.timer += dt;
    if (this.timer >= this.nextInterval * this.intervalScale() && !this.activeChatter) {
      this.timer = 0;
      this.nextInterval = this.randomRange(this.minInterval, this.maxInterval);
      this.triggerRandomChatter(playerX, playerZ, civilians);
    }
  }

  /**
   * Has a specific person say a specific line (e.g. someone close to a problem the player may notice).
   * Never interrupts another speaker: returns false if someone is already talking, the system is paused,
   * or the person cannot speak right now.
   */
  speak(item: ChatterItem, speaker: Civilian): boolean {
    if (this.paused || this.activeChatter) return false;
    if (speaker.state === 'departed' || speaker.state === 'voting_privately' || speaker.state === 'casting_ballot') return false;
    this.activeChatter = {
      id: item.id,
      speakerId: speaker.id,
      speakerName: this.formatSpeakerLabel(speaker),
      text: item.text[this.i18n.language] ?? item.text.en,
      speakerX: speaker.x,
      speakerZ: speaker.z,
      timer: this.bubbleDuration,
    };
    this.events.emit('chatterSpoken', this.activeChatter);
    return true;
  }

  /**
   * Triggers a chatter line from a suitable nearby eligible civilian.
   */
  triggerRandomChatter(
    playerX: number,
    playerZ: number,
    civilians: readonly Civilian[],
    forcedItem?: ChatterItem,
  ): ActiveChatter | null {
    // 1. Filter civilians eligible to speak:
    // - Not departed
    // - Within proximity of the player
    // - Not currently accredited / voting privately / casting ballot (respect quiet in booth)
    const eligibleSpeakers = civilians.filter((c) => {
      if (c.state === 'departed' || c.state === 'voting_privately' || c.state === 'casting_ballot') {
        return false;
      }
      const dist = Math.hypot(c.x - playerX, c.z - playerZ);
      return dist <= this.proximityRadius;
    });

    if (eligibleSpeakers.length === 0) return null;

    // 2. Pick speaker
    const speaker = eligibleSpeakers[Math.floor(Math.random() * eligibleSpeakers.length)]!;

    // 3. Pick chatter line avoiding recent repeats
    let item = forcedItem;
    if (!item) {
      item = this.pickMoodLine() ?? this.pickAmbientLine();
    }

    // Update recent memory buffer (keep last 6 items)
    this.recentItemIds.push(item.id);
    if (this.recentItemIds.length > 6) {
      this.recentItemIds.shift();
    }

    const lang: LanguageId = this.i18n.language;
    const text = item.text[lang] ?? item.text.en;

    this.activeChatter = {
      id: item.id,
      speakerId: speaker.id,
      speakerName: this.formatSpeakerLabel(speaker),
      text,
      speakerX: speaker.x,
      speakerZ: speaker.z,
      timer: this.bubbleDuration,
    };

    this.events.emit('chatterSpoken', this.activeChatter);
    return this.activeChatter;
  }

  private intervalScale(): number {
    const s = this.mood?.().intervalScale ?? 1;
    return Number.isFinite(s) && s > 0 ? s : 1;
  }

  private pickAmbientLine(): ChatterItem {
    const candidates = this.pool.filter((it) => !this.recentItemIds.includes(it.id));
    const chosenPool = candidates.length > 0 ? candidates : this.pool;
    return chosenPool[Math.floor(Math.random() * chosenPool.length)]!;
  }

  /** A line for the crowd's current mood, or null (calm, or the dice say ordinary talk this time). Draws no dice when calm. */
  private pickMoodLine(): ChatterItem | null {
    const m = this.mood?.();
    if (!m || m.lineChance <= 0 || Math.random() >= m.lineChance) return null;
    const fresh = this.moodPool.filter((it) => it.moods?.includes(m.state) && !this.recentItemIds.includes(it.id));
    const all = fresh.length > 0 ? fresh : this.moodPool.filter((it) => it.moods?.includes(m.state));
    return all.length > 0 ? all[Math.floor(Math.random() * all.length)]! : null;
  }

  private formatSpeakerLabel(civilian: Civilian): string {
    if (civilian.state === 'queued' || civilian.state === 'moving_forward') {
      return this.i18n.language === 'pcm' ? 'Voter for line' : 'Voter in line';
    }
    if (civilian.state === 'staying_to_observe') {
      return this.i18n.language === 'pcm' ? 'Observer' : 'Observer';
    }
    if (civilian.state === 'socializing') {
      return this.i18n.language === 'pcm' ? 'Citizen' : 'Citizen';
    }
    return this.i18n.language === 'pcm' ? 'Voter' : 'Voter';
  }

  private randomRange(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }

  reset(): void {
    this.clearCurrent();
    this.timer = 0;
    this.nextInterval = this.randomRange(this.minInterval, this.maxInterval);
    this.recentItemIds = [];
    this.paused = false;
  }

  dispose(): void {
    this.clearCurrent();
    this.events.clear();
  }
}
