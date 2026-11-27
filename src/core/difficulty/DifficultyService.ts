import { TypedEmitter } from '../TypedEmitter';
import {
  DEFAULT_DIFFICULTY,
  getDifficultyProfile,
  isValidDifficulty,
  type DifficultyLevel,
  type DifficultyProfile,
} from './difficultyProfiles';

export interface DifficultyEvents {
  changed: { readonly level: DifficultyLevel; readonly profile: DifficultyProfile };
}

export interface DifficultyServiceOptions {
  readonly initial?: DifficultyLevel;
  /** Called after every accepted change (the game persists it in settings). */
  readonly persist?: (level: DifficultyLevel) => void;
}

/**
 * Holds the run's difficulty. Chosen during setup, then locked once Act 1 begins so it stays fixed for the
 * run (development builds may still change it, with `force`). Every system reads `profile` live.
 */
export class DifficultyService {
  readonly events = new TypedEmitter<DifficultyEvents>();
  private current: DifficultyLevel;
  private locked = false;
  private readonly persist?: (level: DifficultyLevel) => void;

  constructor(options: DifficultyServiceOptions = {}) {
    this.current = isValidDifficulty(options.initial) ? options.initial : DEFAULT_DIFFICULTY;
    this.persist = options.persist;
  }

  get level(): DifficultyLevel {
    return this.current;
  }

  get profile(): DifficultyProfile {
    return getDifficultyProfile(this.current);
  }

  get isLocked(): boolean {
    return this.locked;
  }

  /** Returns false (and changes nothing) for an unknown level, or while locked unless `force` is set. */
  setLevel(level: DifficultyLevel, options: { force?: boolean } = {}): boolean {
    if (!isValidDifficulty(level)) return false;
    if (this.locked && !options.force) return false;
    if (level === this.current) return true;
    this.current = level;
    this.persist?.(level);
    this.events.emit('changed', { level, profile: this.profile });
    return true;
  }

  lock(): void {
    this.locked = true;
  }

  unlock(): void {
    this.locked = false;
  }

  dispose(): void {
    this.events.clear();
  }
}
