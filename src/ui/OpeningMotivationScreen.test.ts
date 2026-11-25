import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalizationService } from '../core/i18n/LocalizationService';
import { OpeningMotivationScreen } from './OpeningMotivationScreen';

class MockClassList {
  private classes = new Set<string>();
  add(...names: string[]): void {
    names.forEach((n) => this.classes.add(n));
  }
  remove(...names: string[]): void {
    names.forEach((n) => this.classes.delete(n));
  }
  toggle(name: string, force?: boolean): boolean {
    if (force !== undefined) {
      if (force) this.classes.add(name);
      else this.classes.delete(name);
      return force;
    }
    if (this.classes.has(name)) {
      this.classes.delete(name);
      return false;
    }
    this.classes.add(name);
    return true;
  }
  contains(name: string): boolean {
    return this.classes.has(name);
  }
}

class MockElement {
  tagName: string;
  id = '';
  type = '';
  textContent = '';
  style: Record<string, string> = {};
  classList = new MockClassList();
  attributes = new Map<string, string>();
  children: MockElement[] = [];
  listeners = new Map<string, ((e: unknown) => void)[]>();
  parent: MockElement | null = null;

  constructor(tagName: string) {
    this.tagName = tagName.toUpperCase();
  }

  set className(val: string) {
    this.classList = new MockClassList();
    val.split(/\s+/).filter(Boolean).forEach((c) => this.classList.add(c));
  }

  get className(): string {
    return Array.from((this.classList as unknown as { classes: Set<string> }).classes || []).join(' ');
  }

  setAttribute(name: string, val: string): void {
    this.attributes.set(name, String(val));
  }

  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }

  appendChild<T extends MockElement>(child: T): T {
    child.parent = this;
    this.children.push(child);
    return child;
  }

  remove(): void {
    if (this.parent) {
      const idx = this.parent.children.indexOf(this);
      if (idx !== -1) {
        this.parent.children.splice(idx, 1);
      }
      this.parent = null;
    }
  }

  addEventListener(type: string, listener: (e: unknown) => void): void {
    let list = this.listeners.get(type);
    if (!list) {
      list = [];
      this.listeners.set(type, list);
    }
    list.push(listener);
  }

  dispatchEvent(event: { type: string; [key: string]: unknown }): void {
    const list = this.listeners.get(event.type);
    if (list) {
      list.forEach((fn) => fn(event));
    }
  }

  focus(): void {
    // mock focus
  }
}

describe('OpeningMotivationScreen', () => {
  let mockParent: MockElement;
  let i18n: LocalizationService;

  beforeEach(() => {
    mockParent = new MockElement('div');
    i18n = new LocalizationService('en');

    (globalThis as unknown as { document: unknown }).document = {
      createElement: (tag: string) => new MockElement(tag),
    };
  });

  afterEach(() => {
    delete (globalThis as unknown as { document?: unknown }).document;
    vi.restoreAllMocks();
  });

  it('renders grounded civic narrative in English', () => {
    const screen = new OpeningMotivationScreen({
      parent: mockParent as unknown as HTMLElement,
      i18n,
    });

    expect(mockParent.children.length).toBe(1);
    const overlay = mockParent.children[0];
    const card = overlay.children[0];

    const tag = card.children[0];
    const header = card.children[1];
    const title = header.children[0];
    const bodyWrap = card.children[2];
    const p1 = bodyWrap.children[0];
    const p2 = bodyWrap.children[1];
    const actions = card.children[3];
    const continueBtn = actions.children[0];

    expect(tag.textContent).toBe('Act 1 — Arrive and Vote');
    expect(title.textContent).toBe('Election Morning');
    expect(p1.textContent).toContain('ordinary citizen who cares about this country');
    expect(p2.textContent).toContain('protect its integrity');
    expect(continueBtn.textContent).toBe('Begin Election Day');

    screen.dispose();
  });

  it('renders equivalent grounded civic narrative in Nigerian Pidgin', () => {
    i18n.setLanguage('pcm');
    const screen = new OpeningMotivationScreen({
      parent: mockParent as unknown as HTMLElement,
      i18n,
    });

    const overlay = mockParent.children[0];
    const card = overlay.children[0];
    const tag = card.children[0];
    const title = card.children[1].children[0];
    const bodyWrap = card.children[2];
    const p1 = bodyWrap.children[0];
    const p2 = bodyWrap.children[1];
    const continueBtn = card.children[3].children[0];

    expect(tag.textContent).toBe('Act 1 — Reach & Vote');
    expect(title.textContent).toBe('Election Morning');
    expect(p1.textContent).toContain('ordinary citizen wey love this country');
    expect(p2.textContent).toContain('protect am');
    expect(continueBtn.textContent).toBe('Start Election Day');

    screen.dispose();
  });

  it('triggers onContinue and marks completed when continue button is clicked', () => {
    const onContinue = vi.fn();
    const screen = new OpeningMotivationScreen({
      parent: mockParent as unknown as HTMLElement,
      i18n,
      onContinue,
    });

    expect(screen.completed).toBe(false);

    const overlay = mockParent.children[0];
    const card = overlay.children[0];
    const continueBtn = card.children[3].children[0];

    continueBtn.dispatchEvent({ type: 'click' });

    expect(screen.completed).toBe(true);
    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(overlay.style.display).toBe('none');

    screen.dispose();
  });

  it('supports keyboard continuation with Enter and Space keys', () => {
    const onContinue = vi.fn();
    const screen = new OpeningMotivationScreen({
      parent: mockParent as unknown as HTMLElement,
      i18n,
      onContinue,
    });

    const overlay = mockParent.children[0];
    const card = overlay.children[0];
    const continueBtn = card.children[3].children[0];

    // Space key
    let spacePrevented = false;
    continueBtn.dispatchEvent({
      type: 'keydown',
      key: ' ',
      preventDefault: () => {
        spacePrevented = true;
      },
    });

    expect(spacePrevented).toBe(true);
    expect(onContinue).toHaveBeenCalledTimes(1);

    screen.dispose();
  });

  it('updates localized copy dynamically when language changes', () => {
    const screen = new OpeningMotivationScreen({
      parent: mockParent as unknown as HTMLElement,
      i18n,
    });

    const overlay = mockParent.children[0];
    const card = overlay.children[0];
    const continueBtn = card.children[3].children[0];

    expect(continueBtn.textContent).toBe('Begin Election Day');

    i18n.setLanguage('pcm');
    expect(continueBtn.textContent).toBe('Start Election Day');

    screen.dispose();
  });

  it('supports reset to allow opening sequence to be re-experienced on game reset', () => {
    const screen = new OpeningMotivationScreen({
      parent: mockParent as unknown as HTMLElement,
      i18n,
    });

    const overlay = mockParent.children[0];
    const card = overlay.children[0];
    const continueBtn = card.children[3].children[0];

    continueBtn.dispatchEvent({ type: 'click' });
    expect(screen.completed).toBe(true);

    screen.reset();
    expect(screen.completed).toBe(false);

    screen.dispose();
  });

  it('disposes cleanly and removes elements and listeners', () => {
    const screen = new OpeningMotivationScreen({
      parent: mockParent as unknown as HTMLElement,
      i18n,
    });

    expect(mockParent.children.length).toBe(1);
    screen.dispose();
    expect(mockParent.children.length).toBe(0);
  });
});
