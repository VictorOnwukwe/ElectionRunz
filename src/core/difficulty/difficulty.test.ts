import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { config } from '../config';
import { LocalizationService } from '../i18n/LocalizationService';
import { TRANSLATIONS } from '../i18n/translations';
import { MemoryStorage, SettingsStore, SETTINGS_STORAGE_KEY } from '../settings/SettingsStore';
import { CivicMetric } from '../../election/civic/CivicMetric';
import { VoterAssistance } from '../../election/assistance/VoterAssistance';
import { TEST_FIXED_REQUESTS as ASSISTANCE_REQUESTS } from '../../election/assistance/assistanceTestFixtures';
import { QueueSystem } from '../../election/queue/QueueSystem';
import { ProceduralScenarioDirector } from '../../election/scenarios/ProceduralScenarioDirector';
import type { ScenarioTuning } from '../../election/scenarios/scenarioTypes';
import { PollingPopulationDirector } from '../../npc/PollingPopulationDirector';
import { asHTMLElement, installMockDocument, MockElement } from '../../testing/mockDom';
import { DifficultySelectionScreen } from '../../ui/DifficultySelectionScreen';
import {
  getObservationPoses,
  getPollingStationPoses,
  getQueueDepartureRoute,
  getQueueSlotPoses,
  getVoterExitRoute,
} from '../../world/markers';
import { DifficultyService } from './DifficultyService';
import {
  DEFAULT_DIFFICULTY,
  DIFFICULTY_LEVELS,
  DIFFICULTY_PROFILES,
  getDifficultyProfile,
  type DifficultyLevel,
  type DifficultyProfile,
} from './difficultyProfiles';

const P = DIFFICULTY_PROFILES;

/** Deterministic Math.random for the population (and anything else that uses it). */
function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function polling(profile: DifficultyProfile, seed = 11, quiet = 0) {
  vi.spyOn(Math, 'random').mockImplementation(seeded(seed));
  const queue = new QueueSystem({
    slots: getQueueSlotPoses(),
    departureRoute: getQueueDepartureRoute(),
    stations: getPollingStationPoses(),
    exitRoute: getVoterExitRoute(),
    observationPoses: getObservationPoses(),
    settings: {
      ...config.queue,
      get driftGraceSeconds() {
        return config.queue.driftGraceSeconds * profile.interactionTimeAllowance;
      },
    },
  });
  const population = new PollingPopulationDirector({
    queue,
    config: config.population,
    stations: getPollingStationPoses(),
    exitRoute: getVoterExitRoute(),
    observationPoses: getObservationPoses(),
    arrivalPressure: () => profile,
  });
  const assistance = new VoterAssistance({ timeoutScale: () => profile.interactionTimeAllowance });
  const tuning = { ...config.scenarios, openingQuietSeconds: quiet } as ScenarioTuning;
  const director = new ProceduralScenarioDirector({
    queue,
    population,
    assistance,
    tuning,
    random: seeded(seed + 1),
    canStart: () => true,
    pressure: () => profile,
  });
  const arrivals: number[] = [];
  population.events.on('civilianArrived', () => arrivals.push(1));
  let maxActive = 0;
  let starts = 0;
  director.events.on('started', () => starts++);
  const run = (seconds: number, dt = 0.1) => {
    for (let t = 0; t < seconds; t += dt) {
      queue.update(dt, 0, 21);
      population.update(dt);
      director.update(dt);
      assistance.update(dt, 0, 21);
      maxActive = Math.max(maxActive, director.snapshot().active.length);
    }
  };
  return { queue, population, assistance, director, run, arrivals, stats: () => ({ starts, maxActive }) };
}

afterEach(() => vi.restoreAllMocks());

describe('difficulty profiles', () => {
  it('has exactly Easy, Medium and Hard, with Medium the default', () => {
    expect([...DIFFICULTY_LEVELS]).toEqual(['easy', 'medium', 'hard']);
    expect(DEFAULT_DIFFICULTY).toBe('medium');
    expect(getDifficultyProfile('nonsense' as DifficultyLevel)).toBe(P.medium);
  });

  it('every profile has the same fields', () => {
    const keys = Object.keys(P.medium).sort();
    for (const l of DIFFICULTY_LEVELS) expect(Object.keys(P[l]).sort()).toEqual(keys);
  });

  it('moves in one direction from Easy to Hard on every axis', () => {
    const up: (keyof DifficultyProfile)[] = [
      'tutorialHintDelaySeconds', 'secondaryIssueChance', 'incidentRateMultiplier', 'trustLossMultiplier',
      'maxConcurrentIncidents', 'overlapChance', 'arrivalPressureMultiplier', 'arrivalBurstMultiplier', 'futureReadinessPressure',
      'coverSignalScale',
    ];
    const down: (keyof DifficultyProfile)[] = [
      'helpMarkerScale', 'frustrationIntervalSeconds', 'npcCooperation', 'incidentCooldownMultiplier',
      'trustRecoveryMultiplier', 'overlapMinGapSeconds', 'interactionTimeAllowance', 'longPauseMultiplier', 'threatDetectionAssistance',
    ];
    for (const k of up) {
      expect(P.easy[k] as number, k).toBeLessThanOrEqual(P.medium[k] as number);
      expect(P.medium[k] as number, k).toBeLessThanOrEqual(P.hard[k] as number);
      expect(P.easy[k] as number, k).toBeLessThan(P.hard[k] as number);
    }
    for (const k of down) {
      expect(P.easy[k] as number, k).toBeGreaterThanOrEqual(P.medium[k] as number);
      expect(P.medium[k] as number, k).toBeGreaterThanOrEqual(P.hard[k] as number);
      expect(P.easy[k] as number, k).toBeGreaterThan(P.hard[k] as number);
    }
  });

  it('Medium keeps Act 1’s existing baseline balancing', () => {
    expect(P.medium.tutorialHintDelaySeconds).toBe(config.tutorial.hintDelaySeconds);
    for (const k of ['incidentRateMultiplier', 'incidentCooldownMultiplier', 'trustLossMultiplier', 'trustRecoveryMultiplier',
      'interactionTimeAllowance', 'arrivalPressureMultiplier', 'longPauseMultiplier', 'arrivalBurstMultiplier'] as const) {
      expect(P.medium[k], k).toBe(1);
    }
  });

  it('Hard stays fair: still some guidance, still bounded overlap, nothing turned off', () => {
    expect(P.hard.helpMarkerRange).toBeGreaterThan(4);
    expect(P.hard.maxConcurrentIncidents).toBeLessThanOrEqual(2);
    expect(P.hard.interactionTimeAllowance).toBeGreaterThanOrEqual(0.5);
    expect(P.hard.npcCooperation).toBeGreaterThan(0);
    expect(P.easy.maxConcurrentIncidents).toBe(1);
  });

  it('carries no election-procedure fields (eligibility, accreditation, secrecy and outcomes are not difficulty settings)', () => {
    const banned = /eligib|accredit|secre|ballot|cast|vote|fallback|outcome|procedure/i;
    for (const k of Object.keys(P.medium)) expect(banned.test(k), k).toBe(false);
    // The one probabilistic procedural outcome stays in shared config, the same at every level.
    expect(config.scenarios.fallbackFailureProbability).toBe(0.15);
  });
});

describe('2/10. persistence and fallback', () => {
  it('persists the chosen difficulty across reloads', () => {
    const storage = new MemoryStorage();
    const a = new SettingsStore({ storage });
    expect(a.getDifficulty()).toBe('medium');
    expect(a.setDifficulty('hard')).toBe(true);
    expect(new SettingsStore({ storage }).getDifficulty()).toBe('hard');
  });

  it('falls back to Medium for a missing, invalid or corrupt saved difficulty', () => {
    for (const raw of [
      JSON.stringify({ language: 'pcm' }),
      JSON.stringify({ language: 'pcm', difficulty: 'nightmare' }),
      JSON.stringify({ difficulty: 3 }),
      '{not json',
    ]) {
      const storage = new MemoryStorage();
      storage.setItem(SETTINGS_STORAGE_KEY, raw);
      expect(new SettingsStore({ storage }).getDifficulty(), raw).toBe('medium');
    }
    // An invalid value is refused rather than stored.
    const s = new SettingsStore({ storage: new MemoryStorage() });
    expect(s.setDifficulty('nightmare' as DifficultyLevel)).toBe(false);
    expect(s.getDifficulty()).toBe('medium');
  });

  it('keeps the language when difficulty is saved (one settings record)', () => {
    const storage = new MemoryStorage();
    const s = new SettingsStore({ storage });
    s.setLanguage('pcm');
    s.setDifficulty('easy');
    const reloaded = new SettingsStore({ storage });
    expect(reloaded.getLanguage()).toBe('pcm');
    expect(reloaded.getDifficulty()).toBe('easy');
  });
});

describe('DifficultyService', () => {
  it('reads its initial level from settings and persists changes', () => {
    const saved: DifficultyLevel[] = [];
    const d = new DifficultyService({ initial: 'easy', persist: (l) => saved.push(l) });
    expect(d.profile).toBe(P.easy);
    d.setLevel('hard');
    expect(d.profile).toBe(P.hard);
    expect(saved).toEqual(['hard']);
  });

  it('is fixed once Act 1 begins (locked), except for a development override', () => {
    const d = new DifficultyService();
    d.lock();
    expect(d.setLevel('hard')).toBe(false);
    expect(d.level).toBe('medium');
    expect(d.setLevel('hard', { force: true })).toBe(true);
    d.unlock();
    expect(d.setLevel('easy')).toBe(true);
  });

  it('9. an Act reset does not touch the choice: a fresh service from the same settings keeps it', () => {
    const storage = new MemoryStorage();
    const settings = new SettingsStore({ storage });
    const d = new DifficultyService({ initial: settings.getDifficulty(), persist: (l) => settings.setDifficulty(l) });
    d.setLevel('hard');
    d.lock();
    d.unlock(); // reset back to setup
    expect(d.level).toBe('hard');
    expect(new SettingsStore({ storage }).getDifficulty()).toBe('hard');
  });
});

describe('1. setup selection screen', () => {
  let uninstall: () => void;
  beforeEach(() => {
    uninstall = installMockDocument();
  });
  afterEach(() => uninstall());

  function rig(current: DifficultyLevel = 'medium', language: 'en' | 'pcm' = 'en') {
    const parent = new MockElement('div');
    const confirmed: DifficultyLevel[] = [];
    let backs = 0;
    const screen = new DifficultySelectionScreen({
      parent: asHTMLElement(parent),
      i18n: new LocalizationService(language),
      current: () => current,
      onConfirm: (l) => confirmed.push(l),
      onBack: () => backs++,
    });
    const option = (l: DifficultyLevel) => {
      const group = parent.find('language-options-group')!;
      return group.children.find((c) => c.getAttribute('data-difficulty') === l)!;
    };
    return { parent, screen, confirmed, option, backs: () => backs };
  }

  it('shows three equal options with Medium preselected and marked recommended', () => {
    const { screen, option, parent } = rig();
    screen.show();
    expect(option('medium').getAttribute('aria-checked')).toBe('true');
    expect(option('easy').getAttribute('aria-checked')).toBe('false');
    expect(option('medium').find('difficulty-recommended')?.textContent).toBe('Recommended');
    expect(option('easy').find('difficulty-recommended')).toBeNull();
    expect(option('hard').find('difficulty-recommended')).toBeNull();
    for (const l of DIFFICULTY_LEVELS) expect(option(l).classList.contains('language-option-btn')).toBe(true);
    expect(parent.find('difficulty-label')?.textContent).toBe('Guided');
  });

  it('selects by tap and by arrow keys, and confirms the selection', () => {
    const { screen, option, parent, confirmed } = rig();
    screen.show();
    option('hard').dispatchEvent({ type: 'click' });
    expect(option('hard').getAttribute('aria-checked')).toBe('true');
    option('hard').dispatchEvent({ type: 'keydown', key: 'ArrowDown', preventDefault: () => undefined });
    expect(screen.currentSelection).toBe('easy');
    parent.find('difficulty-continue-btn')!.dispatchEvent({ type: 'click' });
    expect(confirmed).toEqual(['easy']);
  });

  it('opens on the saved choice and goes back to customization', () => {
    const { screen, option, parent, backs } = rig('hard');
    screen.show();
    expect(option('hard').getAttribute('aria-checked')).toBe('true');
    parent.find('difficulty-back-btn')!.dispatchEvent({ type: 'click' });
    expect(backs()).toBe(1);
  });

  it('is localised', () => {
    const { screen, parent } = rig('medium', 'pcm');
    screen.show();
    expect(parent.find('language-title')?.textContent).toBe(TRANSLATIONS.pcm['difficulty.title']);
  });

  it('copy is respectful: no level is mocked or glorified', () => {
    const bad = /\b(baby|noob|weak|real gamers?|hardcore|true player|for experts|too easy|cowards?|brave)\b/i;
    for (const lang of ['en', 'pcm'] as const) {
      for (const [k, v] of Object.entries(TRANSLATIONS[lang])) {
        if (k.startsWith('difficulty.')) expect(bad.test(v), `${lang} ${k}`).toBe(false);
      }
    }
  });
});

describe('3. tutorial hint timing', () => {
  it('Easy offers the hint soonest, Hard waits longest (the prompt itself is always shown)', () => {
    expect(P.easy.tutorialHintDelaySeconds).toBeLessThan(P.medium.tutorialHintDelaySeconds);
    expect(P.hard.tutorialHintDelaySeconds).toBeGreaterThan(P.medium.tutorialHintDelaySeconds);
    expect(P.hard.tutorialHintDelaySeconds).toBeLessThanOrEqual(30); // still offered
  });

  it('help cards explain the situation on Easy/Medium only; Easy also emphasises the helpful response', () => {
    expect([P.easy.showSituationLine, P.medium.showSituationLine, P.hard.showSituationLine]).toEqual([true, true, false]);
    expect([P.easy.emphasiseHelpfulResponse, P.medium.emphasiseHelpfulResponse, P.hard.emphasiseHelpfulResponse]).toEqual([true, false, false]);
    expect(P.hard.helpMarkerRange).not.toBeNull();
  });
});

describe('4/8. procedural-event rate and overlap', () => {
  const RUN = 900; // 15 simulated minutes

  it('Hard starts more cases than Medium, and Medium more than Easy (same seeds)', () => {
    const totals = { easy: 0, medium: 0, hard: 0 } as Record<DifficultyLevel, number>;
    for (const seed of [3, 17, 29]) {
      for (const l of DIFFICULTY_LEVELS) {
        const p = polling(P[l], seed);
        p.run(RUN);
        totals[l] += p.stats().starts;
        p.director.dispose();
        vi.restoreAllMocks();
      }
    }
    expect(totals.easy).toBeLessThan(totals.medium);
    expect(totals.medium).toBeLessThan(totals.hard);
  });

  it('ordinary voting still dominates on Hard: per-run limits hold', () => {
    const p = polling(P.hard, 5);
    const counts = new Map<string, number>();
    p.director.events.on('started', ({ scenarioId }) => counts.set(scenarioId, (counts.get(scenarioId) ?? 0) + 1));
    p.run(1800);
    for (const [id, n] of counts) expect(n, id).toBeLessThanOrEqual(config.scenarios.cases[id as keyof typeof config.scenarios.cases].perRun);
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    expect(total).toBeLessThanOrEqual(12);
  });

  it('Easy never overlaps; Hard can run two at once; nobody ever exceeds the cap', () => {
    const easy = polling(P.easy, 7);
    easy.run(RUN);
    expect(easy.stats().maxActive).toBeLessThanOrEqual(1);
    vi.restoreAllMocks();

    let hardMax = 0;
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const hard = polling(P.hard, seed);
      hard.run(RUN);
      expect(hard.stats().maxActive).toBeLessThanOrEqual(P.hard.maxConcurrentIncidents);
      hardMax = Math.max(hardMax, hard.stats().maxActive);
      vi.restoreAllMocks();
    }
    expect(hardMax).toBe(2);
  });

  it('the cap holds even when overlap is always allowed', () => {
    const p = polling({ ...P.hard, maxConcurrentIncidents: 1, overlapChance: 1, overlapMinGapSeconds: 0 }, 4);
    p.run(RUN);
    expect(p.stats().maxActive).toBe(1);
  });

  it('debug triggers respect the overlap cap per difficulty', () => {
    const easy = polling(P.easy);
    expect(easy.director.trigger('bvas_malfunction')).toEqual({ ok: true, started: true });
    expect(easy.director.trigger('wrong_polling_unit')).toEqual({ ok: false, reason: 'busy' });
    vi.restoreAllMocks();
    const hard = polling(P.hard);
    hard.director.trigger('bvas_malfunction');
    expect(hard.director.trigger('bvas_malfunction')).toEqual({ ok: false, reason: 'already_active' });
    expect(hard.director.trigger('wrong_polling_unit').ok).toBe(true);
  });
});

describe('5. civic trust loss and recovery', () => {
  const metric = (p: DifficultyProfile) =>
    new CivicMetric({ ...config.civic, recoveryMultiplier: () => p.trustRecoveryMultiplier, lossMultiplier: () => p.trustLossMultiplier });

  it('the same mistake costs least on Easy and most on Hard', () => {
    const lost = DIFFICULTY_LEVELS.map((l) => -metric(P[l]).penalize(2, 'queue_disruption_3'));
    expect(lost).toEqual([1, 2, 3]);
  });

  it('the same help earns most on Easy and least on Hard, still capped per run', () => {
    const gained = DIFFICULTY_LEVELS.map((l) => metric(P[l]).reward(2, 'helped_x'));
    expect(gained).toEqual([3, 2, 1.5]);
    const easy = metric(P.easy);
    for (let i = 0; i < 20; i++) easy.reward(2, `r${i}`);
    expect(easy.totalGained).toBe(config.civic.assistanceCapPerRun);
  });

  it('choosing a difficulty never changes trust by itself', () => {
    for (const l of DIFFICULTY_LEVELS) expect(metric(P[l]).value).toBe(config.civic.start);
  });
});

describe('6. timing windows', () => {
  it('a help conversation stays open longer on Easy and shorter on Hard', () => {
    const totals = DIFFICULTY_LEVELS.map((l) => {
      const a = new VoterAssistance({ timeoutScale: () => P[l].interactionTimeAllowance, fixed: ASSISTANCE_REQUESTS });
      const def = ASSISTANCE_REQUESTS[0]!;
      const id = def.id;
      a.update(0.01, def.x, def.z);
      a.open(id);
      return a.snapshot().active!.total;
    });
    expect(totals[0]).toBeGreaterThan(totals[1]!);
    expect(totals[1]).toBeGreaterThan(totals[2]!);
  });

  it('the walk-away grace in the line scales the same way (the rule itself is unchanged)', () => {
    const warn = (l: DifficultyLevel) => {
      const p = polling(P[l]);
      p.queue.joinPlayer();
      let secondsLeft = 0;
      p.queue.events.on('driftWarning', (e) => (secondsLeft = e.secondsLeft));
      p.queue.update(0.1, 30, -30);
      vi.restoreAllMocks();
      return secondsLeft;
    };
    expect(warn('easy')).toBeGreaterThan(warn('medium'));
    expect(warn('medium')).toBeGreaterThan(warn('hard'));
    expect(warn('medium')).toBe(config.queue.driftGraceSeconds);
  });
});

describe('7. NPC cooperation', () => {
  it('a helped voter acts on the help sooner on Easy than on Hard', () => {
    const duration = (l: DifficultyLevel) => {
      const p = polling(P[l], 21, 9999);
      p.director.trigger('queue_signage_confusion');
      for (let i = 0; i < 2400 && p.assistance.openDynamicRequests().length === 0; i++) p.run(0.1);
      const civ = p.director.civilianIn('queue_signage_confusion')!;
      for (let i = 0; i < 200 && civ.isMoving; i++) p.run(0.1);
      const req = p.assistance.openDynamicRequests()[0]!;
      p.assistance.update(0.1, civ.x, civ.z);
      p.assistance.open(req.id);
      p.assistance.help();
      let t = 0;
      while (!p.director.isIdle && t < 120) {
        p.run(0.1);
        t += 0.1;
      }
      vi.restoreAllMocks();
      return t;
    };
    const easy = duration('easy');
    const hard = duration('hard');
    expect(hard).toBeGreaterThan(easy + 1);
  });
});

describe('arrival pressure', () => {
  it('the arrival-pressure multiplier alone shortens gaps between arrivals', () => {
    const n = (k: number) => {
      const p = polling({ ...P.medium, incidentRateMultiplier: 0, arrivalPressureMultiplier: k }, 13, 9999);
      p.run(600);
      vi.restoreAllMocks();
      return p.arrivals.length;
    };
    expect(n(1.5)).toBeGreaterThan(n(0.7));
  });

  it('Hard brings arrivals closer together than Easy without raising the population caps', () => {
    const counts: Record<string, number> = {};
    for (const l of ['easy', 'hard'] as const) {
      const p = polling({ ...P[l], incidentRateMultiplier: 0 }, 13, 9999);
      let peak = 0;
      for (let i = 0; i < 6000; i++) {
        p.run(0.1);
        peak = Math.max(peak, p.population.civilians.filter((c) => c.state !== 'departed').length);
      }
      counts[l] = p.arrivals.length;
      expect(peak, l).toBeLessThanOrEqual(config.population.maxTotalCivilians);
      vi.restoreAllMocks();
    }
    expect(counts.hard).toBeGreaterThan(counts.easy!);
  });
});
