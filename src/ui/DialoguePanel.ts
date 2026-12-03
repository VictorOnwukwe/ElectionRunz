import type { LocalizationService } from '../core/i18n/LocalizationService';
import type { DialogueEngine, DialogueView } from '../dialogue/DialogueEngine';

export interface DialoguePanelOptions {
  parent: HTMLElement;
  i18n: LocalizationService;
  engine: DialogueEngine;
}

/**
 * Bottom-sheet conversation card: the NPC's line and up to four reply buttons (also keys 1-4), plus Leave
 * (also Esc). It holds no conversation state; it draws what the engine's `view()` says, only when that
 * changes. Every button is at least 44px high. Choice colour and order carry no hint about knowledge or role.
 */
export class DialoguePanel {
  private readonly root: HTMLDivElement;
  private readonly line: HTMLParagraphElement;
  private readonly choices: HTMLDivElement;
  private readonly hint: HTMLParagraphElement;
  private readonly leaveBtn: HTMLButtonElement;
  private readonly unsubscribe: (() => void)[] = [];
  private lastKey = '';
  private current: DialogueView | null = null;

  constructor(private readonly options: DialoguePanelOptions) {
    const root = document.createElement('div');
    root.className = 'dialogue-card interactive';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-live', 'polite');
    root.style.display = 'none';
    this.line = document.createElement('p');
    this.line.className = 'dialogue-line';
    this.choices = document.createElement('div');
    this.choices.className = 'dialogue-choices';
    this.hint = document.createElement('p');
    this.hint.className = 'dialogue-hint';
    this.leaveBtn = document.createElement('button');
    this.leaveBtn.type = 'button';
    this.leaveBtn.className = 'dialogue-leave';
    this.leaveBtn.addEventListener('click', () => options.engine.cancel('user'));
    root.append(this.line, this.choices, this.leaveBtn, this.hint);
    options.parent.appendChild(root);
    this.root = root;

    window.addEventListener('keydown', this.handleKey);
    this.unsubscribe.push(
      options.engine.events.on('changed', ({ view }) => this.render(view)),
      options.engine.events.on('ended', () => this.render(null)),
      options.i18n.events.on('languageChanged', () => {
        this.lastKey = '';
        this.render(this.options.engine.view());
      }),
    );
  }

  get isOpen(): boolean {
    return this.current !== null;
  }

  private readonly handleKey = (e: KeyboardEvent): void => {
    if (!this.current) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      this.options.engine.cancel('user');
      return;
    }
    const n = Number.parseInt(e.key, 10);
    const choice = Number.isInteger(n) ? this.current.choices[n - 1] : undefined;
    if (choice) {
      e.preventDefault();
      this.options.engine.choose(choice.id);
    }
  };

  private render(view: DialogueView | null): void {
    this.current = view;
    if (!view) {
      if (this.lastKey !== '') {
        this.lastKey = '';
        this.root.style.display = 'none';
        this.choices.replaceChildren();
      }
      return;
    }
    const { i18n, engine } = this.options;
    // The line key is part of the signature: a context/personality/familiarity variant can change the visible line
    // without changing the node or its choices, and that must still redraw.
    const key = `${view.dialogueId}:${view.nodeId}:${view.lineKey}:${view.choices.map((c) => c.id).join(',')}:${i18n.language}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.line.textContent = i18n.t(view.lineKey);
    this.choices.replaceChildren(
      ...view.choices.map((c, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'dialogue-choice';
        b.dataset.choice = c.id;
        b.textContent = `${i + 1}. ${i18n.t(c.textKey)}`;
        b.addEventListener('click', () => engine.choose(c.id));
        return b;
      }),
    );
    this.leaveBtn.textContent = i18n.t('dialogue.leave');
    this.hint.textContent = i18n.t('dialogue.hint');
    this.root.style.display = 'flex';
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKey);
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.root.remove();
  }
}
