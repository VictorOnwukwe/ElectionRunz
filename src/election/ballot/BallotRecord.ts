import type { FictionalParty } from '../../core/config';

/**
 * Authoritative record of an issued official ballot paper.
 * Represents ballot possession explicitly, decoupled from Three.js scene
 * presentation, DOM visibility, or animation state.
 */
export interface BallotRecord {
  /** Unique sequential identifier stamped on the physical paper (e.g. PU01-2026-0042). */
  readonly serialNumber: string;
  /** Unix timestamp when the ballot was issued by the ballot official. */
  readonly issuedAt: number;
  /** Official candidate / party options printed on this ballot. */
  readonly parties: readonly FictionalParty[];
  /** Mark indicating whether this ballot has been deposited into the ballot box. */
  readonly isCast: boolean;
}
