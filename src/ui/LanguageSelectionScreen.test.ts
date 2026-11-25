import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalizationService } from '../core/i18n/LocalizationService';
import { MemoryStorage, SettingsStore } from '../core/settings/SettingsStore';
import { LanguageSelectionScreen } from './LanguageSelectionScreen';

// Lightweight DOM mock for unit testing in Node environment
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

  removeEventListener(type: string, listener: (e: unknown) => void): void {
    const list = this.listeners.get(type);
    if (!list) return;
    const idx = list.indexOf(listener);
    if (idx !== -1) list.splice(idx, 1);
  }

  dispatchEvent(event: { type: string; [key: string]: unknown }): void {
    const list = this.listeners.get(event.type);
    if (list) {
      list.forEach((fn) => fn(event));
    }
  }

  querySelector(selector: string): MockElement | null {
    if (selector.startsWith('.')) {
      const cls = selector.slice(1);
      for (const child of this.children) {
        if (child.classList.contains(cls)) return child;
        const found = child.querySelector(selector);
        if (found) return found;
      }
    }
    return null;
  }

  focus(): void {
    // mock focus
  }
}

describe('LanguageSelectionScreen', () => {
  let mockParent: MockElement;
  let storage: MemoryStorage;
  let settings: SettingsStore;
  let i18n: LocalizationService;

  beforeEach(() => {
    mockParent = new MockElement('div');
    storage = new MemoryStorage();
    settings = new SettingsStore({ storage });
    i18n = new LocalizationService(settings.getLanguage());

    // Provide minimal global document
    (globalThis as unknown as { document: unknown }).document = {
      createElement: (tag: string) => new MockElement(tag),
    };
  });

  afterEach(() => {
    delete (globalThis as unknown as { document?: unknown }).document;
    vi.restoreAllMocks();
  });

  it('renders with preloaded English language selection', () => {
    const screen = new LanguageSelectionScreen({
      parent: mockParent as unknown as HTMLElement,
      settings,
      i18n,
    });

    expect(screen.currentSelectedLanguage).toBe('en');

    const overlay = mockParent.children[0];
    expect(overlay).toBeDefined();
    expect(overlay.classList.contains('language-screen-overlay')).toBe(true);

    const enBtn = overlay.children[0].children[1].children[0];
    const pcmBtn = overlay.children[0].children[1].children[1];

    expect(enBtn.getAttribute('aria-checked')).toBe('true');
    expect(enBtn.classList.contains('selected')).toBe(true);
    expect(pcmBtn.getAttribute('aria-checked')).toBe('false');
    expect(pcmBtn.classList.contains('selected')).toBe(false);

    screen.dispose();
  });

  it('preloads Nigerian Pidgin when already stored in settings', () => {
    settings.setLanguage('pcm');
    const screen = new LanguageSelectionScreen({
      parent: mockParent as unknown as HTMLElement,
      settings,
      i18n,
    });

    expect(screen.currentSelectedLanguage).toBe('pcm');

    const overlay = mockParent.children[0];
    const enBtn = overlay.children[0].children[1].children[0];
    const pcmBtn = overlay.children[0].children[1].children[1];

    expect(enBtn.getAttribute('aria-checked')).toBe('false');
    expect(pcmBtn.getAttribute('aria-checked')).toBe('true');
    expect(pcmBtn.classList.contains('selected')).toBe(true);

    screen.dispose();
  });

  it('switches to Nigerian Pidgin on click and live-updates UI preview', () => {
    const screen = new LanguageSelectionScreen({
      parent: mockParent as unknown as HTMLElement,
      settings,
      i18n,
    });

    const overlay = mockParent.children[0];
    const card = overlay.children[0];
    const title = card.children[0].children[0];
    const continueBtn = card.children[2].children[0];
    const pcmBtn = card.children[1].children[1];

    expect(title.textContent).toBe('Select Language');
    expect(continueBtn.textContent).toBe('Continue');

    // Click Pidgin button
    pcmBtn.dispatchEvent({ type: 'click' });

    expect(screen.currentSelectedLanguage).toBe('pcm');
    expect(i18n.language).toBe('pcm');
    expect(title.textContent).toBe('Pick Your Language');
    expect(continueBtn.textContent).toBe('Kontinue');
    expect(pcmBtn.getAttribute('aria-checked')).toBe('true');

    screen.dispose();
  });

  it('supports keyboard navigation with Arrow keys', () => {
    const screen = new LanguageSelectionScreen({
      parent: mockParent as unknown as HTMLElement,
      settings,
      i18n,
    });

    const overlay = mockParent.children[0];
    const card = overlay.children[0];
    const enBtn = card.children[1].children[0];
    const pcmBtn = card.children[1].children[1];

    // ArrowDown on English option switches to Pidgin
    let prevented = false;
    enBtn.dispatchEvent({
      type: 'keydown',
      key: 'ArrowDown',
      preventDefault: () => {
        prevented = true;
      },
    });

    expect(prevented).toBe(true);
    expect(screen.currentSelectedLanguage).toBe('pcm');

    // ArrowUp on Pidgin option switches back to English
    pcmBtn.dispatchEvent({
      type: 'keydown',
      key: 'ArrowUp',
      preventDefault: () => {},
    });
    expect(screen.currentSelectedLanguage).toBe('en');

    screen.dispose();
  });

  it('persists language and calls onConfirm when Continue is clicked', () => {
    const onConfirm = vi.fn();
    const screen = new LanguageSelectionScreen({
      parent: mockParent as unknown as HTMLElement,
      settings,
      i18n,
      onConfirm,
    });

    const overlay = mockParent.children[0];
    const card = overlay.children[0];
    const pcmBtn = card.children[1].children[1];
    const continueBtn = card.children[2].children[0];

    // Select Pidgin then click continue
    pcmBtn.dispatchEvent({ type: 'click' });
    continueBtn.dispatchEvent({ type: 'click' });

    expect(settings.getLanguage()).toBe('pcm');
    expect(onConfirm).toHaveBeenCalledWith('pcm');

    screen.dispose();
  });

  it('disposes cleanly removing elements and listeners', () => {
    const screen = new LanguageSelectionScreen({
      parent: mockParent as unknown as HTMLElement,
      settings,
      i18n,
    });

    expect(mockParent.children.length).toBe(1);
    screen.dispose();
    expect(mockParent.children.length).toBe(0);
  });
});
