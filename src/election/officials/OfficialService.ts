import { TypedEmitter } from '../../core/TypedEmitter';
import { config } from '../../core/config';
import type { BallotRecord } from '../ballot/BallotRecord';
import type { ActStateMachine } from '../ActStateMachine';
import type { QueueSystem } from '../queue/QueueSystem';

export interface OfficialServiceEvents {
  accredited: { readonly at: number };
  ballotCollected: { readonly at: number; readonly ballot: BallotRecord };
  voteCast: { readonly at: number };
  reset: Record<string, never>;
  changed: Record<string, never>;
}

/**
 * Authoritative service managing polling official eligibility and interactions.
 * Decoupled from Three.js scene presentation and direct ActState mutations.
 *
 * Eligibility rules:
 * - Accreditation official: inactive before front of queue, active at front when phase allows, inactive after accreditation.
 * - Ballot official: inactive before accreditation, active after success, inactive after ballot received or vote cast.
 */
export class OfficialService {
  readonly events = new TypedEmitter<OfficialServiceEvents>();

  private isPlayerAccredited = false;
  private hasPlayerBallot = false;
  private hasPlayerVoted = false;
  private currentBallot: BallotRecord | null = null;
  private serialCounter = 1;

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

  get hasVoted(): boolean {
    return this.hasPlayerVoted;
  }

  get ballot(): BallotRecord | null {
    return this.currentBallot;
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
   * inactive after ballot received or vote already cast.
   */
  isBallotEligible(): boolean {
    if (!this.isPlayerAccredited) return false;
    if (this.hasPlayerBallot) return false;
    if (this.hasPlayerVoted) return false;
    const { act, phase } = this.progress.state;
    if (act !== 'act1_vote') return false;
    return phase === 'accreditation' || phase === 'ballot_received';
  }

  /** True if the player is eligible to vote in the voting booth (must hold ballot and not have voted). */
  canVote(): boolean {
    if (!this.hasPlayerBallot || this.hasPlayerVoted) return false;
    const { act, phase } = this.progress.state;
    if (act !== 'act1_vote') return false;
    return phase === 'ballot_received' || phase === 'voting';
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

    const serialNumber = `${config.ballot.serialPrefix}-${String(this.serialCounter++).padStart(4, '0')}`;
    const ballot: BallotRecord = {
      serialNumber,
      issuedAt: Date.now(),
      parties: config.ballot.parties,
      isCast: false,
    };

    this.currentBallot = ballot;
    this.hasPlayerBallot = true;

    // Advance phase to ballot_received
    if (this.progress.is('act1_vote', 'accreditation')) {
      this.progress.transitionToPhase('ballot_received');
    }

    this.events.emit('ballotCollected', { at: ballot.issuedAt, ballot });
    this.events.emit('changed', {});
    return true;
  }

  /** Records vote casting at the ballot box. */
  recordVoteCast(): boolean {
    if (!this.hasPlayerBallot || this.hasPlayerVoted) return false;

    this.hasPlayerVoted = true;
    this.hasPlayerBallot = false;
    if (this.currentBallot) {
      this.currentBallot = { ...this.currentBallot, isCast: true };
    }

    if (this.progress.is('act1_vote', 'voting')) {
      this.progress.transitionToPhase('ballot_cast');
    }

    this.events.emit('voteCast', { at: Date.now() });
    this.events.emit('changed', {});
    return true;
  }

  reset(): void {
    this.isPlayerAccredited = false;
    this.hasPlayerBallot = false;
    this.hasPlayerVoted = false;
    this.currentBallot = null;
    this.events.emit('reset', {});
    this.events.emit('changed', {});
  }

  dispose(): void {
    this.events.clear();
  }
}
