import type { LocalizationService } from '../core/i18n/LocalizationService';
import type { VoterAssistance } from '../election/assistance/VoterAssistance';

export interface AssistancePanelOptions {
  parent: HTMLElement;
  i18n: LocalizationService;
  assistance: VoterAssistance;
  /** How long a conversation lasts, for the countdown bar. */
  timeoutSeconds?: number;
  /** Difficulty: whether the card explains the situation and emphasises the helpful response. Read when the card renders. */
  guidance?: () => AssistanceGuidance;
}

export interface AssistanceGuidance {
  readonly showSituationLine: boolean;
  readonly emphasiseHelpfulResponse: boolean;
}

/**
 * A small, non-modal card for the voter-assistance moments. It never locks movement and has
 * exactly two buttons: the one helpful action and "Not now". Enter helps, Escape skips.
 */
export class AssistancePanel {
  private readonly root: HTMLDivElement;
  private readonly speaker: HTMLSpanElement;
  private readonly situation: HTMLParagraphElement;
  private readonly body: HTMLParagraphElement;
  private readonly bar: HTMLDivElement;
  private readonly barFill: HTMLDivElement;
  private readonly actions: HTMLDivElement;
  private readonly helpBtn: HTMLButtonElement;
  private readonly skipBtn: HTMLButtonElement;
  private readonly unsubscribe: (() => void)[] = [];
  private readonly timeout: number;
  private lastKey = '';

  constructor(private readonly options: AssistancePanelOptions) {
    this.timeout = options.timeoutSeconds ?? 20;
    const root = document.createElement('div');
    root.className = 'assist-card';
    root.setAttribute('role', 'region');
    root.setAttribute('aria-live', 'polite');
    root.style.display = 'none';

    this.speaker = document.createElement('span');
    this.speaker.className = 'assist-speaker';
    this.situation = document.createElement('p');
    this.situation.className = 'assist-situation';
    this.body = document.createElement('p');
    this.body.className = 'assist-body';
    this.bar = document.createElement('div');
    this.bar.className = 'assist-timer';
    this.barFill = document.createElement('div');
    this.barFill.className = 'assist-timer-fill';
    this.bar.appendChild(this.barFill);

    this.actions = document.createElement('div');
    this.actions.className = 'assist-actions';
    this.helpBtn = document.createElement('button');
    this.helpBtn.type = 'button';
    this.helpBtn.className = 'assist-help interactive';
    this.helpBtn.addEventListener('click', () => options.assistance.help());
    this.skipBtn = document.createElement('button');
    this.skipBtn.type = 'button';
    this.skipBtn.className = 'assist-skip interactive';
    this.skipBtn.addEventListener('click', () => options.assistance.dismiss('skipped'));
    this.actions.appendChild(this.helpBtn);
    this.actions.appendChild(this.skipBtn);

    root.appendChild(this.speaker);
    root.appendChild(this.situation);
    root.appendChild(this.body);
    root.appendChild(this.bar);
    root.appendChild(this.actions);
    options.parent.appendChild(root);
    this.root = root;

    window.addEventListener('keydown', this.handleKey);
    this.unsubscribe.push(options.i18n.events.on('languageChanged', () => this.render(true)));
  }

  private readonly handleKey = (e: KeyboardEvent): void => {
    if (!this.options.assistance.isActive) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      this.options.assistance.help();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      this.options.assistance.dismiss('skipped');
    }
  };

  /** Call once per frame. Cheap: it re-renders text only when what is shown changes. */
  update(): void {
    this.render(false);
  }

  private render(force: boolean): void {
    const snap = this.options.assistance.snapshot();
    const id = snap.active?.id ?? snap.result;
    if (id === null) {
      if (this.lastKey !== '') {
        this.lastKey = '';
        this.root.style.display = 'none';
      }
      return;
    }
    const def = this.options.assistance.getDef(id);
    if (!def) return;

    const mode = snap.active ? 'ask' : 'result';
    const key = `${id}:${mode}`;
    if (force || key !== this.lastKey) {
      const { i18n } = this.options;
      this.lastKey = key;
      this.speaker.textContent = i18n.t(def.speakerKey);
      // What the player sees or hears first (when there is such a line), then the person's own words.
      const guidance = this.options.guidance?.() ?? { showSituationLine: true, emphasiseHelpfulResponse: false };
      const showSituation = mode === 'ask' && def.situationKey !== undefined && guidance.showSituationLine;
      this.helpBtn.classList.toggle('assist-help-emphasis', guidance.emphasiseHelpfulResponse);
      this.situation.textContent = showSituation ? i18n.t(def.situationKey!) : '';
      this.situation.style.display = showSituation ? 'block' : 'none';
      this.body.textContent = i18n.t(mode === 'ask' ? def.askKey : def.resultKey);
      this.helpBtn.textContent = i18n.t(def.helpKey);
      this.skipBtn.textContent = i18n.t('assist.notNow');
      this.actions.style.display = mode === 'ask' ? 'flex' : 'none';
      this.bar.style.display = mode === 'ask' ? 'block' : 'none';
      this.root.setAttribute('data-request', id);
      this.root.setAttribute('data-mode', mode);
      this.root.style.display = 'flex';
    }
    if (snap.active) this.barFill.style.width = `${Math.round((snap.active.remaining / (snap.active.total || this.timeout)) * 100)}%`;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKey);
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.root.remove();
  }
}
