import type { PollingPopulationDirector } from '../npc/PollingPopulationDirector';

export interface PopulationDebugPanelOptions {
  parent: HTMLElement;
  director: PollingPopulationDirector;
}

/**
 * Development-only population debug panel displaying active unvoted voters,
 * post-vote observers, capacity, deferred returns, and fixture controls.
 */
export class PopulationDebugPanel {
  private readonly rootEl: HTMLDivElement;
  private readonly statusEl: HTMLDivElement;
  private shown = '';
  private readonly unsubscribe: (() => void)[] = [];

  constructor(private readonly options: PopulationDebugPanelOptions) {
    const { director } = options;
    const root = document.createElement('div');
    root.className = 'population-debug interactive';

    this.statusEl = document.createElement('div');
    root.appendChild(this.statusEl);

    const buttons = document.createElement('div');
    const add = (label: string, fn: () => void) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', fn);
      buttons.appendChild(b);
    };

    // Fixture buttons
    add('Seam: Counting', () => {
      director.triggerCountingSeam();
      this.render();
    });

    add('Force Next: Leave', () => {
      const next = director.civilians.find((c) => !c.hasVoted) ?? director.civilians[0];
      if (next) {
        director.forceIntention(next.id, 'immediate', { dwellSeconds: 2 });
        this.render();
      }
    });

    add('Force Next: Temp Stay', () => {
      const next = director.civilians.find((c) => !c.hasVoted) ?? director.civilians[0];
      if (next) {
        director.forceIntention(next.id, 'temporary_stay', { dwellSeconds: 1800 });
        this.render();
      }
    });

    add('Force Next: Long Stay', () => {
      const next = director.civilians.find((c) => !c.hasVoted) ?? director.civilians[0];
      if (next) {
        director.forceIntention(next.id, 'long_stay');
        this.render();
      }
    });

    add('Force Next: Return', () => {
      const next = director.civilians.find((c) => !c.hasVoted) ?? director.civilians[0];
      if (next) {
        director.forceIntention(next.id, 'leave_and_return', { dwellSeconds: 5, returnAtSeconds: 15 });
        this.render();
      }
    });

    add('Simulate Panic Departure', () => {
      director.triggerSafeDeparture();
      this.render();
    });

    root.appendChild(buttons);
    options.parent.appendChild(root);
    this.rootEl = root;

    this.unsubscribe.push(
      director.events.on('changed', () => this.render()),
      director.events.on('civilianDeparted', () => this.render()),
      director.events.on('civilianReturned', () => this.render()),
      director.events.on('countingSeamTriggered', () => this.render()),
    );

    this.render();
  }

  render(): void {
    const s = this.options.director.getPopulationSummary();

    const lines = [
      `Pop: active=${s.active.total}/${s.caps.maxTotalCivilians} (unvoted=${s.active.unvoted}, post-vote=${s.active.postVote}/${s.caps.maxPostVoteCivilians}, deferred=${s.away.deferredReturns})`,
      `Intentions: imm=${s.assigned.immediate} temp=${s.assigned.temporaryStay} long=${s.assigned.longStay} ret=${s.assigned.leaveAndReturn} | Away=${s.away.temporarilyAway}`,
    ];

    const key = lines.join('\n');
    if (key === this.shown) return;
    this.shown = key;
    this.statusEl.textContent = key;
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.rootEl.remove();
  }
}
