import { TypedEmitter } from '../../core/TypedEmitter';
import type { AssistanceCategory, AssistanceDef } from './assistanceRequests';

export type AssistanceStatus = 'available' | 'active' | 'helped';
export type DismissReason = 'skipped' | 'timeout' | 'walked_away' | 'interrupted';

export interface VoterAssistanceEvents {
  opened: { readonly id: string };
  /** Fires once per request per run, for fixed people and scenarios alike. The civic metric listens to this. */
  helped: {
    readonly id: string;
    readonly helpedCount: number;
    readonly category: AssistanceCategory;
    readonly civicDelta: number;
    readonly dynamic: boolean;
  };
  dismissed: { readonly id: string; readonly reason: DismissReason };
  reset: Record<string, never>;
}

export interface VoterAssistanceOptions {
  /** A conversation closes by itself after this long (counts as "not now"). */
  readonly timeoutSeconds?: number;
  /** Difficulty: scales how long a conversation stays open (read when it opens). */
  readonly timeoutScale?: () => number;
  /** Walking farther than this from the person closes the conversation. */
  readonly leaveDistance?: number;
  /** How long the thank-you stays up after helping. */
  readonly resultSeconds?: number;
  /**
   * People who are always present and helpable once per run. The game passes none (help comes from procedural
   * scenarios attached to roster voters); tests use this to exercise the once-per-run rules.
   */
  readonly fixed?: readonly AssistanceDef[];
}

export interface VoterAssistanceSnapshot {
  readonly active: { readonly id: string; readonly remaining: number; readonly total: number } | null;
  /** The request whose thank-you is showing right now, if any. */
  readonly result: string | null;
  /** The fixed people helped so far (scenario help is counted by the scenario director). */
  readonly helped: readonly string[];
  readonly helpedCount: number;
  readonly total: number;
}

/**
 * Optional, one-step voter help during Act 1. Pure logic: it never touches the DOM or the
 * scene and moves only when `update(dt, …)` is called.
 *
 * Rules: one conversation at a time; each request can be helped once per run (so there is
 * nothing to farm); skipping, timing out or walking away just closes the conversation and
 * the person can be approached again; nothing here ever locks the player's movement.
 */
export class VoterAssistance {
  readonly events = new TypedEmitter<VoterAssistanceEvents>();

  private readonly timeoutSeconds: number;
  private readonly timeoutScale: () => number;
  private openedWith = 0;
  private readonly leaveDistance: number;
  private readonly resultSeconds: number;
  private readonly status = new Map<string, AssistanceStatus>();
  /** Requests created at run time by scenarios. Kept (not deleted) until reset so a thank-you can still be shown. */
  private readonly dynamicDefs = new Map<string, AssistanceDef>();
  private activeId: string | null = null;
  private remaining = 0;
  private resultId: string | null = null;
  private resultRemaining = 0;
  private helpedOrder: string[] = [];
  private readonly fixedDefs: ReadonlyMap<string, AssistanceDef>;

  constructor(options: VoterAssistanceOptions = {}) {
    this.timeoutSeconds = options.timeoutSeconds ?? 20;
    this.timeoutScale = options.timeoutScale ?? (() => 1);
    this.leaveDistance = options.leaveDistance ?? 4.5;
    this.resultSeconds = options.resultSeconds ?? 5;
    this.fixedDefs = new Map((options.fixed ?? []).map((d) => [d.id, d]));
    for (const id of this.fixedDefs.keys()) this.status.set(id, 'available');
  }

  get activeRequestId(): string | null {
    return this.activeId;
  }

  get isActive(): boolean {
    return this.activeId !== null;
  }

  get helpedCount(): number {
    return this.helpedOrder.length;
  }

  statusOf(id: string): AssistanceStatus | null {
    return this.status.get(id) ?? null;
  }

  /** The definition for a fixed person or a scenario's request (still available while its thank-you shows). */
  getDef(id: string): AssistanceDef | undefined {
    return this.fixedDefs.get(id) ?? this.dynamicDefs.get(id);
  }

  /** Adds a request a scenario created for a voter. Fails (false) if the id is already in use. */
  register(def: AssistanceDef): boolean {
    if (this.status.has(def.id) || this.fixedDefs.has(def.id)) return false;
    this.dynamicDefs.set(def.id, { ...def, dynamic: true });
    this.status.set(def.id, 'available');
    // Bounded: only the most recent few are kept for thank-you lookups.
    while (this.dynamicDefs.size > 24) {
      const oldest = this.dynamicDefs.keys().next().value as string;
      if (this.status.has(oldest)) break;
      this.dynamicDefs.delete(oldest);
    }
    return true;
  }

  /**
   * Withdraws a scenario's request: it can no longer be opened, and a conversation about it closes
   * ("interrupted"). A thank-you that is already showing is left to finish.
   */
  unregister(id: string): void {
    if (!this.dynamicDefs.has(id)) return;
    if (this.activeId === id) this.dismiss('interrupted');
    this.status.delete(id);
  }

  /** Scenario requests that can currently be talked to, for drawing their markers. */
  openDynamicRequests(): readonly { readonly id: string; readonly x: number; readonly z: number; readonly active: boolean }[] {
    const out: { id: string; x: number; z: number; active: boolean }[] = [];
    for (const [id, def] of this.dynamicDefs) {
      const st = this.status.get(id);
      if (st === 'available' || st === 'active') out.push({ id, x: def.x, z: def.z, active: st === 'active' });
    }
    return out;
  }

  /** True when the person can be approached right now. */
  canOpen(id: string): boolean {
    return this.activeId === null && this.statusOf(id) === 'available';
  }

  open(id: string): boolean {
    if (!this.canOpen(id)) return false;
    const req = this.getDef(id);
    if (!req) return false;
    this.activeId = req.id;
    const scale = this.timeoutScale();
    this.openedWith = this.timeoutSeconds * (Number.isFinite(scale) && scale > 0 ? scale : 1);
    this.remaining = this.openedWith;
    this.status.set(req.id, 'active');
    this.resultId = null; // a thank-you for someone else gives way to the new conversation
    this.events.emit('opened', { id: req.id });
    return true;
  }

  /** Gives the helpful answer. Only valid during a conversation; completes the request for good. */
  help(): boolean {
    const id = this.activeId;
    if (id === null) return false;
    this.activeId = null;
    this.remaining = 0;
    this.status.set(id, 'helped');
    const def = this.getDef(id);
    const dynamic = def?.dynamic === true;
    if (!dynamic) this.helpedOrder.push(id);
    this.resultId = id;
    this.resultRemaining = this.resultSeconds;
    this.events.emit('helped', {
      id,
      helpedCount: this.helpedOrder.length,
      category: def?.category ?? 'PROCEDURAL_GUIDANCE',
      civicDelta: def?.civicDelta ?? 0,
      dynamic,
    });
    return true;
  }

  /** Closes the conversation without helping ("not now"). The person can be approached again. */
  dismiss(reason: DismissReason = 'skipped'): boolean {
    const id = this.activeId;
    if (id === null) return false;
    this.activeId = null;
    this.remaining = 0;
    this.status.set(id, 'available');
    this.events.emit('dismissed', { id, reason });
    return true;
  }

  update(dt: number, playerX: number, playerZ: number): void {
    if (this.resultId !== null) {
      this.resultRemaining -= dt;
      if (this.resultRemaining <= 0) this.resultId = null;
    }
    const id = this.activeId;
    if (id === null) return;
    const req = this.getDef(id);
    if (req && Math.hypot(playerX - req.x, playerZ - req.z) > this.leaveDistance) {
      this.dismiss('walked_away');
      return;
    }
    this.remaining -= dt;
    if (this.remaining <= 0) this.dismiss('timeout');
  }

  snapshot(): VoterAssistanceSnapshot {
    return {
      active: this.activeId === null ? null : { id: this.activeId, remaining: Math.max(0, this.remaining), total: this.openedWith },
      result: this.resultId,
      helped: [...this.helpedOrder],
      helpedCount: this.helpedOrder.length,
      total: this.fixedDefs.size,
    };
  }

  /** Act 1 reset: everyone needs help again, nothing is open, no thank-you is showing. */
  reset(): void {
    this.activeId = null;
    this.remaining = 0;
    this.resultId = null;
    this.resultRemaining = 0;
    this.helpedOrder = [];
    this.dynamicDefs.clear();
    this.status.clear();
    for (const id of this.fixedDefs.keys()) this.status.set(id, 'available');
    this.events.emit('reset', {});
  }

  dispose(): void {
    this.events.clear();
  }
}
