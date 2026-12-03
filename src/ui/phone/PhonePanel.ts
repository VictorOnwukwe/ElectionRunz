import type { LocalizationService } from '../../core/i18n/LocalizationService';
import { formatClockTime } from '../../election/clock/ElectionClock';
import type { PhoneInbox, PhoneMessage } from './PhoneInbox';
import { minutesOfElapsed, type PhoneModel, type PhoneObjectiveItem, type PhoneText } from './phoneModel';

export const PHONE_TABS = ['missions', 'evidence', 'messages', 'timeline'] as const;
export type PhoneTab = (typeof PHONE_TABS)[number];

export interface PhonePanelOptions {
  parent: HTMLElement;
  i18n: LocalizationService;
  inbox: PhoneInbox;
  /** Builds the player-known model (only called while the phone is open or about to open). */
  model: () => PhoneModel;
  /** Election clock start, to show message times as clock times. */
  clockStartMinutes: number;
  /** Whether the phone may open right now (not during setup screens or a full-screen card). */
  canOpen: () => boolean;
  onOpenChange?: (open: boolean) => void;
  /** Key events target (tests pass a stand-in). */
  keyTarget?: Window;
}

/**
 * The phone (Prompt 44): a HUD button with an unread badge, a short notification chip, and a modal sheet with four
 * tabs: tasks, evidence, messages and timeline, plus the clock and a one-line readiness summary.
 *
 * Controls: P (or the Phone button) opens and closes it; Esc and the Close button close it; 1-4 pick a tab while it
 * is open. While open it covers the game: the backdrop takes pointer input (no camera drags leak through), and keys
 * it handles never reach the conversation card. It does not stop time: the game owner gives it the same bounded
 * reading slow-down as a conversation (Prompt 35). Everything rendered comes from `PhoneModel`/`PhoneInbox`, which
 * hold player-known text keys only; text is set with `textContent`, never parsed as HTML.
 */
export class PhonePanel {
  private readonly button: HTMLButtonElement;
  private readonly buttonLabel: HTMLSpanElement;
  private readonly badge: HTMLSpanElement;
  private readonly toast: HTMLButtonElement;
  private readonly backdrop: HTMLDivElement;
  private readonly sheet: HTMLElement;
  private readonly titleEl: HTMLHeadingElement;
  private readonly timeEl: HTMLSpanElement;
  private readonly readinessEl: HTMLParagraphElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly tabButtons = new Map<PhoneTab, HTMLButtonElement>();
  private readonly body: HTMLDivElement;
  private readonly hint: HTMLParagraphElement;
  private readonly offs: (() => void)[] = [];
  private readonly keyTarget: Window;
  private openValue = false;
  private available = false;
  private tab: PhoneTab = 'missions';
  private rendered = '';
  private toastTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly options: PhonePanelOptions) {
    this.keyTarget = options.keyTarget ?? window;

    this.button = el('button', 'phone-button interactive');
    this.button.type = 'button';
    this.buttonLabel = el('span', 'phone-button-label');
    this.badge = el('span', 'phone-badge');
    this.button.append(this.buttonLabel, this.badge);
    this.button.addEventListener('click', () => this.toggle());

    this.toast = el('button', 'phone-toast interactive');
    this.toast.type = 'button';
    this.toast.setAttribute('aria-live', 'polite');
    this.toast.addEventListener('click', () => this.open('messages'));

    this.backdrop = el('div', 'phone-backdrop interactive');
    this.backdrop.addEventListener('pointerdown', (e) => {
      // A tap outside the sheet closes the phone; inside it, nothing reaches the game.
      if (e.target === this.backdrop) this.close();
    });
    this.sheet = el('section', 'phone-sheet');
    this.sheet.setAttribute('role', 'dialog');
    this.sheet.setAttribute('aria-modal', 'true');
    this.sheet.id = 'phone-sheet';
    const header = el('div', 'phone-header');
    this.titleEl = el('h2', 'phone-title');
    this.titleEl.id = 'phone-title';
    this.sheet.setAttribute('aria-labelledby', 'phone-title');
    this.timeEl = el('span', 'phone-time');
    this.closeBtn = el('button', 'phone-close');
    this.closeBtn.type = 'button';
    this.closeBtn.addEventListener('click', () => this.close());
    header.append(this.titleEl, this.timeEl, this.closeBtn);
    this.readinessEl = el('p', 'phone-readiness');
    const tabs = el('div', 'phone-tabs');
    tabs.setAttribute('role', 'tablist');
    for (const t of PHONE_TABS) {
      const b = el('button', 'phone-tab');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.addEventListener('click', () => this.setTab(t));
      this.tabButtons.set(t, b);
      tabs.append(b);
    }
    this.body = el('div', 'phone-body');
    this.body.setAttribute('role', 'tabpanel');
    this.hint = el('p', 'phone-hint');
    this.sheet.append(header, this.readinessEl, tabs, this.body, this.hint);
    this.backdrop.append(this.sheet);
    this.backdrop.style.display = 'none';

    options.parent.append(this.button, this.toast, this.backdrop);
    this.keyTarget.addEventListener('keydown', this.handleKey, true);
    this.offs.push(
      options.inbox.events.on('added', ({ messages }) => this.notify(messages)),
      options.inbox.events.on('changed', () => this.refresh()),
      options.i18n.events.on('languageChanged', () => {
        this.rendered = '';
        this.refresh();
      }),
    );
    this.setAvailable(false);
  }

  get isOpen(): boolean {
    return this.openValue;
  }

  get currentTab(): PhoneTab {
    return this.tab;
  }

  /** Shows or hides the phone button (Act 2 only). Hiding also closes the phone. */
  setAvailable(available: boolean): void {
    this.available = available;
    this.button.style.display = available ? '' : 'none';
    if (!available) {
      this.close();
      this.hideToast();
    }
    this.refresh();
  }

  open(tab?: PhoneTab): boolean {
    if (!this.available || !this.options.canOpen()) return false;
    if (tab) this.tab = tab;
    this.hideToast();
    if (!this.openValue) {
      this.openValue = true;
      this.backdrop.style.display = 'flex';
      this.button.setAttribute('aria-expanded', 'true');
      this.options.onOpenChange?.(true);
    }
    this.rendered = '';
    this.refresh();
    this.tabButtons.get(this.tab)?.focus();
    return true;
  }

  close(): void {
    if (!this.openValue) return;
    this.openValue = false;
    this.backdrop.style.display = 'none';
    this.button.setAttribute('aria-expanded', 'false');
    // Hand the keyboard back to the game: a focused phone control would otherwise take Enter/Space.
    const active = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
    active?.blur?.();
    this.options.onOpenChange?.(false);
  }

  toggle(): void {
    if (this.openValue) this.close();
    else this.open();
  }

  setTab(tab: PhoneTab): void {
    this.tab = tab;
    this.refresh();
  }

  /** Re-renders what changed (cheap when nothing did): badge always, the sheet only while open. */
  refresh(): void {
    const { i18n, inbox } = this.options;
    const unread = inbox.unreadCount;
    this.buttonLabel.textContent = i18n.t('phone.open');
    this.badge.textContent = unread > 0 ? String(unread) : '';
    this.badge.style.display = unread > 0 ? '' : 'none';
    this.button.setAttribute('aria-label', i18n.t('phone.open_aria', { count: unread }));
    this.button.setAttribute('aria-controls', 'phone-sheet');
    if (!this.openValue) return;
    const model = this.options.model();
    // Read state is left out of the signature: marking shown messages read must not redraw them, so the unread marks
    // stay visible until the player leaves the tab.
    // The clock line updates on its own, so a ticking minute does not redraw (and re-scroll) the open tab.
    this.timeEl.textContent = i18n.t('phone.now', { time: model.now });
    const signature = JSON.stringify([i18n.language, this.tab, { ...model, now: '' }, inbox.messages.map((m) => m.key)]);
    if (signature !== this.rendered) {
      const tabChanged = !this.rendered.startsWith(JSON.stringify([i18n.language, this.tab]).slice(0, -1));
      this.rendered = signature;
      this.renderSheet(model);
      if (tabChanged) this.body.scrollTop = 0;
    }
    // Showing the messages counts as reading them.
    if (this.tab === 'messages' && unread > 0) inbox.markAllRead();
    this.renderTabLabels();
  }

  private renderTabLabels(): void {
    const { i18n, inbox } = this.options;
    const unread = inbox.unreadCount;
    PHONE_TABS.forEach((t, i) => {
      const b = this.tabButtons.get(t)!;
      const label = i18n.t(`phone.tab.${t}`);
      b.textContent = `${i + 1}. ${t === 'messages' && unread > 0 ? i18n.t('phone.tab.unread', { label, count: unread }) : label}`;
      b.setAttribute('aria-selected', t === this.tab ? 'true' : 'false');
      b.classList.toggle('selected', t === this.tab);
    });
  }

  dispose(): void {
    this.keyTarget.removeEventListener('keydown', this.handleKey, true);
    for (const off of this.offs) off();
    this.offs.length = 0;
    this.hideToast();
    if (this.openValue) this.options.onOpenChange?.(false);
    this.openValue = false;
    this.button.remove();
    this.toast.remove();
    this.backdrop.remove();
  }

  /** Back to a closed phone on the first tab (a new run). */
  reset(): void {
    this.close();
    this.hideToast();
    this.tab = 'missions';
    this.rendered = '';
    this.refresh();
  }

  // ------------------------------------------------------------------ internals

  private readonly handleKey = (e: KeyboardEvent): void => {
    if (isTypingTarget(e.target)) return;
    if (!this.openValue) {
      if (e.code === 'KeyP' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && this.open()) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      return;
    }
    if (e.code === 'KeyP' || e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) this.close();
      return;
    }
    const n = Number.parseInt(e.key, 10);
    if (n >= 1 && n <= PHONE_TABS.length) {
      // While the phone is open, number keys pick a tab and never answer a conversation behind it.
      e.preventDefault();
      e.stopImmediatePropagation();
      this.setTab(PHONE_TABS[n - 1]!);
      this.tabButtons.get(this.tab)?.focus();
      return;
    }
    if (e.key === 'Tab') this.trapFocus(e);
  };

  private trapFocus(e: KeyboardEvent): void {
    if (typeof document === 'undefined') return;
    const focusables = [...this.sheet.querySelectorAll<HTMLElement>('button')];
    if (focusables.length === 0) return;
    const first = focusables[0]!;
    const last = focusables[focusables.length - 1]!;
    const active = document.activeElement;
    if (!this.sheet.contains(active)) {
      e.preventDefault();
      first.focus();
    } else if (e.shiftKey && active === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  private notify(messages: readonly PhoneMessage[]): void {
    if (this.openValue || !this.available || messages.length === 0) return;
    const { i18n } = this.options;
    this.toast.textContent = messages.length === 1 ? this.text(messages[0]!.text) : i18n.t('phone.notify_many', { count: messages.length });
    this.toast.style.display = '';
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.hideToast(), 5000);
  }

  private hideToast(): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = null;
    this.toast.style.display = 'none';
  }

  private text(t: PhoneText): string {
    const { i18n } = this.options;
    const params: Record<string, string | number> = { ...(t.params ?? {}) };
    for (const [k, v] of Object.entries(t.keyParams ?? {})) params[k] = i18n.t(v);
    return i18n.t(t.key, params);
  }

  private renderSheet(model: PhoneModel): void {
    const { i18n } = this.options;
    this.titleEl.textContent = i18n.t('phone.title');
    this.closeBtn.textContent = i18n.t('phone.close');
    this.readinessEl.textContent = model.readiness ? this.text(model.readiness) : '';
    this.readinessEl.style.display = model.readiness ? '' : 'none';
    this.hint.textContent = i18n.t('phone.key_hint');
    const content =
      this.tab === 'missions' ? this.renderMissions(model) : this.tab === 'evidence' ? this.renderEvidence(model) : this.tab === 'messages' ? this.renderMessages() : this.renderTimeline(model);
    this.body.replaceChildren(...content);
  }

  private renderMissions(model: PhoneModel): HTMLElement[] {
    if (model.missions.length === 0) return [para('phone-empty', this.options.i18n.t('phone.empty.missions')), ...this.renderHelp(model)];
    const out: HTMLElement[] = [];
    for (const m of model.missions) {
      const card = el('article', 'phone-card');
      const head = el('div', 'phone-card-head');
      head.append(para('phone-card-title', this.text(m.title)), chip(`phone-status status-${m.status}`, this.text(m.statusText)));
      card.append(head);
      if (m.current.length > 0) {
        card.append(para('phone-section', this.options.i18n.t('phone.section.current')));
        for (const o of m.current) card.append(this.renderObjective(o));
      }
      if (m.history.length > 0) {
        card.append(para('phone-section', this.options.i18n.t('phone.section.history')));
        for (const o of m.history) card.append(this.renderObjective(o));
      }
      out.push(card);
    }
    return [...out, ...this.renderHelp(model)];
  }

  private renderObjective(o: PhoneObjectiveItem): HTMLElement {
    const { i18n } = this.options;
    const item = el('div', `phone-objective status-${o.status}`);
    const head = el('div', 'phone-objective-head');
    head.append(para('phone-objective-text', this.text(o.text)), chip(`phone-status status-${o.status}`, this.text(o.statusText)));
    item.append(head);
    if (o.closesAt) item.append(para(`phone-deadline${o.closingSoon ? ' soon' : ''}`, `${i18n.t('phone.closes', { time: o.closesAt })}${o.closingSoon ? ` · ${i18n.t('phone.closing_soon')}` : ''}`));
    if (o.steps.length > 0) {
      item.append(para('phone-subhead', i18n.t('phone.section.next')));
      for (const s of o.steps) item.append(para('phone-step', this.text(s)));
    }
    if (o.leads.length > 0) {
      item.append(para('phone-subhead', i18n.t('phone.section.leads')));
      const list = el('ul', 'phone-leads');
      for (const l of o.leads) {
        const li = el('li', '');
        li.textContent = this.text(l);
        list.append(li);
      }
      item.append(list);
    }
    if (o.acknowledgement) item.append(para('phone-ack', this.text(o.acknowledgement)));
    return item;
  }

  private renderEvidence(model: PhoneModel): HTMLElement[] {
    const { i18n } = this.options;
    if (model.evidence.length === 0 && model.observations.length === 0) return [para('phone-empty', i18n.t('phone.empty.evidence'))];
    const out: HTMLElement[] = [];
    for (const c of model.evidence) {
      const card = el('article', `phone-card phone-claim status-${c.status}`);
      card.append(para('phone-claim-text', this.text(c.claim)), chip(`phone-status status-${c.status}`, this.text(c.statusText)));
      const list = el('ul', 'phone-sources');
      for (const s of c.sources) {
        const li = el('li', '');
        li.textContent = i18n.t('phone.evidence.source', { who: this.text(s.who), how: this.text(s.how), time: s.at });
        list.append(li);
      }
      card.append(list);
      if (c.conflicts.length > 0) card.append(para('phone-conflict', i18n.t('phone.evidence.conflicts', { claims: c.conflicts.map((x) => this.text(x)).join(' / ') })));
      if (c.note) card.append(para('phone-note', this.text(c.note)));
      out.push(card);
    }
    if (model.observations.length > 0) {
      out.push(para('phone-section', i18n.t('phone.section.observations')));
      for (const o of model.observations) {
        const card = el('article', 'phone-card');
        card.append(para('phone-claim-text', this.text(o.text)), chip('phone-status', `${this.text(o.statusText)} · ${o.at}`));
        out.push(card);
      }
    }
    return out;
  }

  private renderMessages(): HTMLElement[] {
    const { i18n, inbox, clockStartMinutes } = this.options;
    if (inbox.messages.length === 0) return [para('phone-empty', i18n.t('phone.empty.messages'))];
    // Newest first; unread ones are marked until shown.
    return [...inbox.messages].reverse().map((m) => {
      const row = el('div', `phone-message kind-${m.kind}${m.read ? '' : ' unread'}`);
      row.append(
        para('phone-message-time', formatClockTime(minutesOfElapsed(clockStartMinutes, m.atSeconds))),
        para('phone-message-text', this.text(m.text)),
      );
      return row;
    });
  }

  private renderTimeline(model: PhoneModel): HTMLElement[] {
    const { i18n } = this.options;
    const out: HTMLElement[] = [para('phone-section', i18n.t('phone.section.schedule'))];
    const list = el('ol', 'phone-timeline');
    let nowShown = false;
    for (const item of model.timeline) {
      if (!nowShown && !item.past) {
        nowShown = true;
        list.append(timelineRow('now', model.now, i18n.t('phone.timeline.now')));
      }
      list.append(timelineRow(`${item.kind}${item.past ? ' past' : ''}`, item.at, this.text(item.text)));
    }
    if (!nowShown) list.append(timelineRow('now', model.now, i18n.t('phone.timeline.now')));
    out.push(list);
    return out;
  }

  private renderHelp(model: PhoneModel): HTMLElement[] {
    const box = el('div', 'phone-help');
    box.append(para('phone-section', this.options.i18n.t('phone.section.help')));
    for (const h of model.help) box.append(para('phone-help-line', this.text(h)));
    return [box];
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function para(className: string, text: string): HTMLParagraphElement {
  const p = el('p', className);
  p.textContent = text;
  return p;
}

function chip(className: string, text: string): HTMLSpanElement {
  const s = el('span', className);
  s.textContent = text;
  return s;
}

function timelineRow(className: string, at: string, text: string): HTMLLIElement {
  const li = el('li', `phone-timeline-item ${className}`);
  const time = el('span', 'phone-timeline-time');
  time.textContent = at;
  const label = el('span', 'phone-timeline-text');
  label.textContent = text;
  li.append(time, label);
  return li;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';
}
