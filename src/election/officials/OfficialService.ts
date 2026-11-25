import { TypedEmitter } from '../../core/TypedEmitter';
import type { ActStateMachine } from '../ActStateMachine';
import type { QueueSystem } from '../queue/QueueSystem';

export interface OfficialServiceEvents {
  accredited: { readonly at: number };
  ballotCollected: { readonly at: number };
  reset: Record<string, never>;
  changed: Record<string, never>;
}

/**
 * Authoritative service managing polling official eligibility and interactions.
 * Decoupled from Three.js scene presentation and direct ActState mutations.
 *
 * Eligibility rules:
 * - Accreditation official: inactive before front of queue, active at front when phase allows, inactive after accreditation.
 * - Ballot official: inactive before accreditation, active after success, inactive after ballot received.
 */
export class OfficialService {
  readonly events = new TypedEmitter<OfficialServiceEvents>();

  private isPlayerAccredited = false;
  private hasPlayerBallot = false;

  constructor(
    private readonly queue: QueueSystem,
    private readonly progress: ActStateMachine,
  ) {}

  get isAccredited(): boolean {
    return this.isPlayerAccredited;
  }

  get hasBallot(): boolean {
    return this.hasPlayerBallot;
  }

  /**
   * Accreditation Official Eligibility:
   * Inactive before front of queue, active at front when phase allows,
   * inactive after accreditation.
   */
  isAccreditationEligible(): boolean {
    if (this.isPlayerAccredited) return false;
    if (!this.queue.canAccredit) return false;
    const { act, phase } = this.progress.state;
    if (act !== 'act1_vote') return false;
    return phase === 'queue' || phase === 'accreditation';
  }

  /**
   * Ballot Official Eligibility:
   * Inactive before accreditation, active after success,
   * inactive after ballot received.
   */
  isBallotEligible(): boolean {
    if (!this.isPlayerAccredited) return false;
    if (this.hasPlayerBallot) return false;
    const { act, phase } = this.progress.state;
    if (act !== 'act1_vote') return false;
    return phase === 'accreditation' || phase === 'ballot_received';
  }

  /**
   * Performs player accreditation through the official desk.
   * Hands player out of the queue and marks accreditation complete.
   */
  accreditPlayer(): boolean {
    if (!this.isAccreditationEligible()) return false;

    this.isPlayerAccredited = true;

    // Transition phase from queue -> accreditation if still in queue phase
    if (this.progress.is('act1_vote', 'queue')) {
      this.progress.transitionToPhase('accreditation');
    }

    // Release player from front of line
    if (this.queue.playerStatus === 'at_front') {
      this.queue.releaseFront();
    }

    this.events.emit('accredited', { at: Date.now() });
    this.events.emit('changed', {});
    return true;
  }

  /**
   * Performs ballot collection from the ballot issuance official.
   * Grants the official ballot paper and advances to ballot_received.
   */
  collectBallot(): boolean {
    if (!this.isBallotEligible()) return false;

    this.hasPlayerBallot = true;

    // Advance phase to ballot_received
    if (this.progress.is('act1_vote', 'accreditation')) {
      this.progress.transitionToPhase('ballot_received');
    }

    this.events.emit('ballotCollected', { at: Date.now() });
    this.events.emit('changed', {});
    return true;
  }

  reset(): void {
    this.isPlayerAccredited = false;
    this.hasPlayerBallot = false;
    this.events.emit('reset', {});
    this.events.emit('changed', {});
  }

  dispose(): void {
    this.events.clear();
  }
}
