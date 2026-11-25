import type { LocalizationService } from '../core/i18n/LocalizationService';
import type { BallotSelection } from '../election/ballot/BallotSelection';

export interface BallotSelectionPanelOptions {
  parent: HTMLElement;
  i18n: LocalizationService;
  selection: BallotSelection;
}

interface OptionView {
  button: HTMLButtonElement;
  state: HTMLSpanElement;
  partyId: string;
}

/**
 * The ballot paper card. Every option is built from the same elements with the
 * same classes and the same behaviour; the only thing that ever differs between
 * options is the party's own name, mark, and tint. The card is a mirror of
 * `BallotSelection`: it is visible only while the selection is open.
 *
 * Input: click/tap, or keyboard (Tab to move, Enter/Space to mark, arrow keys to
 * move the mark, Escape to cancel). Selected is shown by a thick outline, a
 * "Selected" label and aria-checked, never by colour alone.
 */
export class BallotSelectionPanel {
  private rootEl: HTMLDivElement | null = null;
  private titleEl: HTMLHeadingElement | null = null;
  private introEl: HTMLParagraphElement | null = null;
  private listEl: HTMLDivElement | null = null;
  private confirmEl: HTMLButtonElement | null = null;
  private cancelEl: HTMLButtonElement | null = null;
  private options: OptionView[] = [];
  private wasOpen = false;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(private readonly opts: BallotSelectionPanelOptions) {
    const root = document.createElement('div');
    root.className = 'ballot-overlay';
    root.style.display = 'none';

    const card = document.createElement('div');
    card.className = 'ballot-card interactive';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.addEventListener('keydown', (e) => this.onKeyDown(e as KeyboardEvent));

    const title = document.createElement('h2');
    title.className = 'ballot-title';
    const intro = document.createElement('p');
    intro.className = 'ballot-intro';

    const list = document.createElement('div');
    list.className = 'ballot-options';
    list.setAttribute('role', 'radiogroup');

    const actions = document.createElement('div');
    actions.className = 'ballot-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'ballot-cancel';
    cancel.addEventListener('click', () => opts.selection.cancel());
    const confirm = document.createElement('button');
    confirm.type = 'button';
    confirm.className = 'ballot-confirm';
    confirm.addEventListener('click', () => opts.selection.confirm());
    actions.appendChild(cancel);
    actions.appendChild(confirm);

    card.appendChild(title);
    card.appendChild(intro);
    card.appendChild(list);
    card.appendChild(actions);
    root.appendChild(card);
    opts.parent.appendChild(root);

    this.rootEl = root;
    this.titleEl = title;
    this.introEl = intro;
    this.listEl = list;
    this.confirmEl = confirm;
    this.cancelEl = cancel;

    this.unsubscribe.push(
      opts.selection.events.on('changed', () => this.render()),
      opts.i18n.events.on('languageChanged', () => this.render()),
    );
    this.render();
  }

  render(): void {
    const root = this.rootEl;
    if (!root) return;
    const { i18n, selection } = this.opts;
    const open = selection.status === 'open';

    root.style.display = open ? 'flex' : 'none';
    if (!open) {
      this.wasOpen = false;
      this.clearOptions(); // nothing about the last mark lingers in the DOM
      return;
    }

    this.titleEl!.textContent = i18n.t('ballot.title');
    this.introEl!.textContent = i18n.t('ballot.intro');
    this.listEl!.setAttribute('aria-label', i18n.t('ballot.groupLabel'));
    this.cancelEl!.textContent = i18n.t('ballot.cancel');
    this.confirmEl!.textContent = i18n.t('ballot.confirm');

    const parties = selection.parties;
    if (this.options.length !== parties.length || this.options.some((o, i) => o.partyId !== parties[i]!.id)) {
      this.buildOptions();
    }

    const marked = selection.markedId;
    for (const o of this.options) {
      const party = parties.find((p) => p.id === o.partyId)!;
      const on = o.partyId === marked;
      o.button.setAttribute('aria-checked', on ? 'true' : 'false');
      o.button.setAttribute('data-selected', on ? 'true' : 'false');
      o.button.setAttribute(
        'aria-label',
        `${party.name} (${party.acronym}), ${i18n.t('ballot.symbol')}: ${party.symbol}`,
      );
      o.state.textContent = on ? i18n.t('common.selected') : '';
    }

    const canConfirm = marked !== null;
    this.confirmEl!.disabled = !canConfirm;
    this.confirmEl!.setAttribute('aria-disabled', canConfirm ? 'false' : 'true');

    if (!this.wasOpen) {
      this.wasOpen = true;
      this.options[0]?.button.focus(); // focus lands on the card without choosing anything
    }
  }

  private buildOptions(): void {
    this.clearOptions();
    const { selection } = this.opts;
    for (const party of selection.parties) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'ballot-option';
      button.setAttribute('role', 'radio');
      button.setAttribute('data-party', party.id);
      button.setAttribute('style', `--party-color: ${party.color}`);
      button.addEventListener('click', () => selection.select(party.id));

      const mark = document.createElement('span');
      mark.className = 'ballot-mark';
      mark.textContent = party.mark;
      mark.setAttribute('aria-hidden', 'true');

      const text = document.createElement('span');
      text.className = 'ballot-text';
      const name = document.createElement('span');
      name.className = 'ballot-name';
      name.textContent = party.name;
      const meta = document.createElement('span');
      meta.className = 'ballot-meta';
      meta.textContent = `${party.acronym} · ${party.symbol}`;
      text.appendChild(name);
      text.appendChild(meta);

      const state = document.createElement('span');
      state.className = 'ballot-state';

      button.appendChild(mark);
      button.appendChild(text);
      button.appendChild(state);
      this.listEl!.appendChild(button);
      this.options.push({ button, state, partyId: party.id });
    }
  }

  private clearOptions(): void {
    for (const o of this.options) o.button.remove();
    this.options = [];
  }

  private onKeyDown(e: KeyboardEvent): void {
    // The card owns the keyboard while it is up: keys must not also drive the game.
    e.stopPropagation();
    const { selection } = this.opts;
    if (e.key === 'Escape') {
      e.preventDefault();
      selection.cancel();
      return;
    }
    const ids = this.options.map((o) => o.partyId);
    const current = selection.markedId;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const forward = e.key === 'ArrowDown' || e.key === 'ArrowRight';
      const from = current ? ids.indexOf(current) : forward ? -1 : 0;
      const next = (from + (forward ? 1 : -1) + ids.length) % ids.length;
      selection.select(ids[next]!);
      this.options[next]?.button.focus();
      return;
    }
    // Enter/Space on a focused option marks it; on the Confirm/Cancel buttons the browser clicks them.
    const target = e.target as { getAttribute?: (n: string) => string | null } | null;
    const party = target?.getAttribute?.('data-party');
    if ((e.key === 'Enter' || e.key === ' ') && party) {
      e.preventDefault();
      selection.select(party);
    }
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.clearOptions();
    this.rootEl?.remove();
    this.rootEl = null;
  }
}
