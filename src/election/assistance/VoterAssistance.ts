import { TypedEmitter } from '../../core/TypedEmitter';
import { ASSISTANCE_REQUESTS, getAssistanceRequest, type AssistanceRequestId } from './assistanceRequests';

export type AssistanceStatus = 'available' | 'active' | 'helped';
export type DismissReason = 'skipped' | 'timeout' | 'walked_away' | 'interrupted';

export interface VoterAssistanceEvents {
  opened: { readonly id: AssistanceRequestId };
  /** Fires once per request per run. This is the hook a later civic-confidence metric subscribes to. */
  helped: { readonly id: AssistanceRequestId; readonly helpedCount: number };
  dismissed: { readonly id: AssistanceRequestId; readonly reason: DismissReason };
  reset: Record<string, never>;
}

export interface VoterAssistanceOptions {
  /** A conversation closes by itself after this long (counts as "not now"). */
  readonly timeoutSeconds?: number;
  /** Walking farther than this from the person closes the conversation. */
  readonly leaveDistance?: number;
  /** How long the thank-you stays up after helping. */
  readonly resultSeconds?: number;
}

export interface VoterAssistanceSnapshot {
  readonly active: { readonly id: AssistanceRequestId; readonly remaining: number } | null;
  /** The request whose thank-you is showing right now, if any. */
  readonly result: AssistanceRequestId | null;
  readonly helped: readonly AssistanceRequestId[];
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
  private readonly leaveDistance: number;
  private readonly resultSeconds: number;
  private readonly status = new Map<AssistanceRequestId, AssistanceStatus>();
  private activeId: AssistanceRequestId | null = null;
  private remaining = 0;
  private resultId: AssistanceRequestId | null = null;
  private resultRemaining = 0;
  private helpedOrder: AssistanceRequestId[] = [];

  constructor(options: VoterAssistanceOptions = {}) {
    this.timeoutSeconds = options.timeoutSeconds ?? 20;
    this.leaveDistance = options.leaveDistance ?? 4.5;
    this.resultSeconds = options.resultSeconds ?? 5;
    for (const r of ASSISTANCE_REQUESTS) this.status.set(r.id, 'available');
  }

  get activeRequestId(): AssistanceRequestId | null {
    return this.activeId;
  }

  get isActive(): boolean {
    return this.activeId !== null;
  }

  get helpedCount(): number {
    return this.helpedOrder.length;
  }

  statusOf(id: string): AssistanceStatus | null {
    return this.status.get(id as AssistanceRequestId) ?? null;
  }

  /** True when the person can be approached right now. */
  canOpen(id: string): boolean {
    return this.activeId === null && this.statusOf(id) === 'available';
  }

  open(id: string): boolean {
    if (!this.canOpen(id)) return false;
    const req = getAssistanceRequest(id);
    if (!req) return false;
    this.activeId = req.id;
    this.remaining = this.timeoutSeconds;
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
    this.helpedOrder.push(id);
    this.resultId = id;
    this.resultRemaining = this.resultSeconds;
    this.events.emit('helped', { id, helpedCount: this.helpedOrder.length });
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
    const req = getAssistanceRequest(id);
    if (req && Math.hypot(playerX - req.x, playerZ - req.z) > this.leaveDistance) {
      this.dismiss('walked_away');
      return;
    }
    this.remaining -= dt;
    if (this.remaining <= 0) this.dismiss('timeout');
  }

  snapshot(): VoterAssistanceSnapshot {
    return {
      active: this.activeId === null ? null : { id: this.activeId, remaining: Math.max(0, this.remaining) },
      result: this.resultId,
      helped: [...this.helpedOrder],
      helpedCount: this.helpedOrder.length,
      total: ASSISTANCE_REQUESTS.length,
    };
  }

  /** Act 1 reset: everyone needs help again, nothing is open, no thank-you is showing. */
  reset(): void {
    this.activeId = null;
    this.remaining = 0;
    this.resultId = null;
    this.resultRemaining = 0;
    this.helpedOrder = [];
    for (const r of ASSISTANCE_REQUESTS) this.status.set(r.id, 'available');
    this.events.emit('reset', {});
  }

  dispose(): void {
    this.events.clear();
  }
}
