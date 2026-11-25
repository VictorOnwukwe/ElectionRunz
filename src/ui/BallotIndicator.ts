import type { LocalizationService } from '../core/i18n/LocalizationService';
import type { OfficialService } from '../election/officials/OfficialService';

export interface BallotIndicatorOptions {
  parent: HTMLElement;
  i18n: LocalizationService;
  officials: OfficialService;
}

/**
 * Subtle HUD indicator displaying official ballot possession.
 * Visible only while the player physically holds an uncast official ballot paper.
 */
export class BallotIndicator {
  private readonly rootEl: HTMLDivElement;
  private readonly labelEl: HTMLSpanElement;
  private readonly i18n: LocalizationService;
  private readonly officials: OfficialService;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(options: BallotIndicatorOptions) {
    this.i18n = options.i18n;
    this.officials = options.officials;

    const root = document.createElement('div');
    root.className = 'hud-ballot-indicator interactive';
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    root.style.display = 'none';

    const icon = document.createElement('span');
    icon.className = 'hud-ballot-icon';
    icon.textContent = '📄';
    icon.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'hud-ballot-label';

    root.appendChild(icon);
    root.appendChild(label);
    options.parent.appendChild(root);

    this.rootEl = root;
    this.labelEl = label;

    this.unsubscribe.push(
      this.officials.events.on('ballotCollected', () => this.render()),
      this.officials.events.on('ballotMarked', () => this.render()),
      this.officials.events.on('voteCast', () => this.render()),
      this.officials.events.on('reset', () => this.render()),
      this.officials.events.on('changed', () => this.render()),
      this.i18n.events.on('languageChanged', () => this.render()),
    );

    this.render();
  }

  get isVisible(): boolean {
    return this.rootEl.style.display !== 'none';
  }

  render(): void {
    if (!this.officials.hasBallot) {
      this.rootEl.style.display = 'none';
      return;
    }

    const serial = this.officials.ballot?.serialNumber ? ` (${this.officials.ballot.serialNumber})` : '';
    const labelKey = this.officials.hasSelectedVote ? 'voting.ballotMarkedInHand' : 'voting.ballotInHand';
    this.labelEl.textContent = `${this.i18n.t(labelKey)}${serial}`;
    this.rootEl.style.display = 'flex';
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.rootEl.remove();
  }
}
