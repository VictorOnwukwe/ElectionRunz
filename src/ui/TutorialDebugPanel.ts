import { TUTORIAL_STEPS } from '../election/tutorial/tutorialSteps';
import type { TutorialProgression } from '../election/tutorial/TutorialProgression';

export interface TutorialDebugPanelOptions {
  parent: HTMLElement;
  tutorial: TutorialProgression;
}

/**
 * Development-only controls: shows the current tutorial step and can skip it
 * or restart the tutorial. Not localized on purpose; it is never shown to players.
 */
export class TutorialDebugPanel {
  private rootEl: HTMLDivElement | null = null;
  private labelEl: HTMLDivElement | null = null;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(private readonly options: TutorialDebugPanelOptions) {
    const root = document.createElement('div');
    root.className = 'tutorial-debug interactive';

    const label = document.createElement('div');
    label.className = 'tutorial-debug-label';

    const skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'tutorial-debug-skip';
    skip.textContent = 'Skip step';
    skip.addEventListener('click', () => options.tutorial.skipCurrentStep());

    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'tutorial-debug-reset';
    reset.textContent = 'Reset tutorial';
    reset.addEventListener('click', () => options.tutorial.restart());

    root.appendChild(label);
    root.appendChild(skip);
    root.appendChild(reset);
    options.parent.appendChild(root);

    this.rootEl = root;
    this.labelEl = label;
    this.unsubscribe.push(options.tutorial.events.on('changed', () => this.render()));
    this.render();
  }

  render(): void {
    if (!this.labelEl) return;
    this.labelEl.textContent = this.describe();
  }

  /** e.g. "Tutorial 2/5: look" / "Tutorial: not started" / "Tutorial: complete". */
  describe(): string {
    const snap = this.options.tutorial.snapshot();
    if (snap.state === 'completed') return 'Tutorial: complete';
    if (snap.state === 'inactive' || !snap.step) return 'Tutorial: not started';
    return `Tutorial ${snap.stepIndex + 1}/${TUTORIAL_STEPS.length}: ${snap.step.id}`;
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.rootEl?.remove();
    this.rootEl = null;
  }
}
