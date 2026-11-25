import type { AccreditationService } from '../election/accreditation/AccreditationService';

export interface AccreditationDebugPanelOptions {
  parent: HTMLElement;
  accreditation: AccreditationService;
  /** Whether the act is still early enough for "reset accreditation" to make sense. */
  canRewind: () => boolean;
}

/** Development-only: shows the accreditation state and can force success, force failure or reset it. */
export class AccreditationDebugPanel {
  private rootEl: HTMLDivElement | null = null;
  private labelEl: HTMLDivElement | null = null;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(private readonly options: AccreditationDebugPanelOptions) {
    const root = document.createElement('div');
    root.className = 'accreditation-debug interactive';

    const label = document.createElement('div');
    label.className = 'accreditation-debug-label';

    const button = (cls: string, text: string, onClick: () => void): HTMLButtonElement => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls;
      b.textContent = text;
      b.addEventListener('click', onClick);
      return b;
    };

    root.appendChild(label);
    root.appendChild(button('accreditation-debug-success', 'Force success', () => options.accreditation.debugForceSuccess()));
    root.appendChild(button('accreditation-debug-fail', 'Force failure', () => options.accreditation.debugForceFailure()));
    root.appendChild(
      button('accreditation-debug-reset', 'Reset accreditation', () =>
        options.accreditation.debugResetAccreditation(options.canRewind()),
      ),
    );
    options.parent.appendChild(root);

    this.rootEl = root;
    this.labelEl = label;
    this.unsubscribe.push(options.accreditation.events.on('changed', () => this.render()));
    this.render();
  }

  render(): void {
    if (!this.labelEl) return;
    const a = this.options.accreditation;
    this.labelEl.textContent = `Accreditation: ${a.status}${a.failureArmed ? ' (fail armed)' : ''}`;
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.rootEl?.remove();
    this.rootEl = null;
  }
}
