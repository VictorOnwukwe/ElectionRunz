import type { ProceduralScenarioDirector } from '../election/scenarios/ProceduralScenarioDirector';
import { SCENARIO_IDS, type ScenarioId } from '../election/scenarios/scenarioTypes';
import type { DifficultyService } from '../core/difficulty/DifficultyService';
import { DIFFICULTY_LEVELS } from '../core/difficulty/difficultyProfiles';

export interface ScenarioDebugPanelOptions {
  parent: HTMLElement;
  director: ProceduralScenarioDirector;
  /** Development only: switch difficulty mid-run (production keeps it fixed once Act 1 begins). */
  difficulty?: DifficultyService;
}

const LABELS: Record<ScenarioId, string> = {
  wrong_polling_unit: 'Wrong unit',
  queue_signage_confusion: 'Signage',
  priority_assistance: 'Priority',
  fingerprint_fallback: 'Fingerprint',
  spoiled_ballot: 'Spoiled ballot',
  phone_in_cubicle: 'Phone',
  bvas_malfunction: 'BVAS fault',
  queue_cutoff: 'Close line',
};

/** Development-only: start any polling-unit case on demand, close/reopen the line, and see what is running. */
export class ScenarioDebugPanel {
  private rootEl: HTMLDivElement | null = null;
  private statusEl: HTMLDivElement | null = null;

  constructor(private readonly options: ScenarioDebugPanelOptions) {
    const root = document.createElement('div');
    root.className = 'scenario-debug interactive';
    const status = document.createElement('div');
    status.className = 'scenario-debug-status';
    root.appendChild(status);
    for (const id of SCENARIO_IDS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `scenario-debug-${id}`;
      b.dataset.scenario = id;
      b.textContent = LABELS[id];
      b.addEventListener('click', () => {
        options.director.trigger(id);
        this.render();
      });
      root.appendChild(b);
    }
    const reopen = document.createElement('button');
    reopen.type = 'button';
    reopen.className = 'scenario-debug-reopen';
    reopen.textContent = 'Reopen line';
    reopen.addEventListener('click', () => {
      options.director.clearQueueCutoff();
      this.render();
    });
    root.appendChild(reopen);
    if (options.difficulty) {
      for (const level of DIFFICULTY_LEVELS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `scenario-debug-difficulty-${level}`;
        b.textContent = level[0]!.toUpperCase();
        b.title = `Difficulty: ${level}`;
        b.addEventListener('click', () => {
          options.difficulty!.setLevel(level, { force: true });
          this.render();
        });
        root.appendChild(b);
      }
    }
    options.parent.appendChild(root);
    this.rootEl = root;
    this.statusEl = status;
    this.render();
  }

  render(): void {
    if (!this.statusEl) return;
    const s = this.options.director.snapshot();
    const active = s.active.map((a) => `${a.scenario}:${a.phase}`).join(', ') || 'none';
    const level = this.options.difficulty ? `[${this.options.difficulty.level}] ` : '';
    this.statusEl.textContent = `${level}Cases: ${active}${s.armed ? ` (waiting for voter: ${s.armed})` : ''}${s.cutoff ? ' [line closed]' : ''}`;
  }

  dispose(): void {
    this.rootEl?.remove();
    this.rootEl = null;
    this.statusEl = null;
  }
}
