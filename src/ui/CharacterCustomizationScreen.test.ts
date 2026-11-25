import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalizationService } from '../core/i18n/LocalizationService';
import { MemoryStorage, SettingsStore } from '../core/settings/SettingsStore';
import { DEFAULT_APPEARANCE } from '../player/appearance';
import { CharacterCustomizationScreen } from './CharacterCustomizationScreen';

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

describe('CharacterCustomizationScreen', () => {
  let mockParent: MockElement;
  let storage: MemoryStorage;
  let settings: SettingsStore;
  let i18n: LocalizationService;

  beforeEach(() => {
    mockParent = new MockElement('div');
    storage = new MemoryStorage();
    settings = new SettingsStore({ storage });
    i18n = new LocalizationService(settings.getLanguage());

    (globalThis as unknown as { document: unknown }).document = {
      createElement: (tag: string) => new MockElement(tag),
    };
  });

  afterEach(() => {
    delete (globalThis as unknown as { document?: unknown }).document;
    vi.restoreAllMocks();
  });

  it('renders with preloaded default appearance', () => {
    const screen = new CharacterCustomizationScreen({
      parent: mockParent as unknown as HTMLElement,
      settings,
      i18n,
    });

    expect(screen.currentAppearance).toEqual(DEFAULT_APPEARANCE);
    expect(mockParent.children.length).toBe(1);

    const overlay = mockParent.children[0];
    expect(overlay.classList.contains('customization-screen-overlay')).toBe(true);

    screen.dispose();
  });

  it('switches body preset between male and female and triggers onAppearanceChanged', () => {
    const onAppearanceChanged = vi.fn();
    const screen = new CharacterCustomizationScreen({
      parent: mockParent as unknown as HTMLElement,
      settings,
      i18n,
      onAppearanceChanged,
    });

    const overlay = mockParent.children[0];
    const card = overlay.children[0];
    const bodySection = card.children[1];
    const bodyGrid = bodySection.children[1];
    const femaleBtn = bodyGrid.children[1];

    expect(screen.currentAppearance.body).toBe('male');

    // Click female button
    femaleBtn.dispatchEvent({ type: 'click' });
    expect(screen.currentAppearance.body).toBe('female');
    expect(onAppearanceChanged).toHaveBeenCalledWith(
      expect.objectContaining({ body: 'female' }),
    );

    screen.dispose();
  });

  it('switches skin tone swatch and triggers onAppearanceChanged', () => {
    const onAppearanceChanged = vi.fn();
    const screen = new CharacterCustomizationScreen({
      parent: mockParent as unknown as HTMLElement,
      settings,
      i18n,
      onAppearanceChanged,
    });

    const overlay = mockParent.children[0];
    const card = overlay.children[0];
    const skinSection = card.children[2];
    const skinGrid = skinSection.children[1];
    const tone4Btn = skinGrid.children[3]; // 4th swatch

    tone4Btn.dispatchEvent({ type: 'click' });
    expect(screen.currentAppearance.skinTone).toBe('tone_4');
    expect(onAppearanceChanged).toHaveBeenCalledWith(
      expect.objectContaining({ skinTone: 'tone_4' }),
    );

    screen.dispose();
  });

  it('cycles hairstyles with next and previous buttons', () => {
    const onAppearanceChanged = vi.fn();
    const screen = new CharacterCustomizationScreen({
      parent: mockParent as unknown as HTMLElement,
      settings,
      i18n,
      onAppearanceChanged,
    });

    const overlay = mockParent.children[0];
    const card = overlay.children[0];
    const hairSection = card.children[3];
    const hairRow = hairSection.children[1];
    const prevBtn = hairRow.children[0];
    const nextBtn = hairRow.children[2];

    expect(screen.currentAppearance.hair).toBe('short_fade');

    // Next hair -> buzz
    nextBtn.dispatchEvent({ type: 'click' });
    expect(screen.currentAppearance.hair).toBe('buzz');

    // Prev hair -> short_fade
    prevBtn.dispatchEvent({ type: 'click' });
    expect(screen.currentAppearance.hair).toBe('short_fade');

    screen.dispose();
  });

  it('cycles clothing presets with next and previous buttons', () => {
    const onAppearanceChanged = vi.fn();
    const screen = new CharacterCustomizationScreen({
      parent: mockParent as unknown as HTMLElement,
      settings,
      i18n,
      onAppearanceChanged,
    });

    const overlay = mockParent.children[0];
    const card = overlay.children[0];
    const clothingSection = card.children[4];
    const clothingRow = clothingSection.children[1];
    const nextBtn = clothingRow.children[2];

    expect(screen.currentAppearance.clothing).toBe('civic_green');

    // Next clothing -> indigo_casual
    nextBtn.dispatchEvent({ type: 'click' });
    expect(screen.currentAppearance.clothing).toBe('indigo_casual');

    screen.dispose();
  });

  it('navigates back when Back button is clicked', () => {
    const onBack = vi.fn();
    const screen = new CharacterCustomizationScreen({
      parent: mockParent as unknown as HTMLElement,
      settings,
      i18n,
      onBack,
    });

    const overlay = mockParent.children[0];
    const card = overlay.children[0];
    const actions = card.children[5];
    const backBtn = actions.children[0];

    backBtn.dispatchEvent({ type: 'click' });
    expect(onBack).toHaveBeenCalled();

    screen.dispose();
  });

  it('persists selection to settings and fires onConfirm when Confirm is clicked', () => {
    const onConfirm = vi.fn();
    const screen = new CharacterCustomizationScreen({
      parent: mockParent as unknown as HTMLElement,
      settings,
      i18n,
      onConfirm,
    });

    const overlay = mockParent.children[0];
    const card = overlay.children[0];
    const bodySection = card.children[1];
    const femaleBtn = bodySection.children[1].children[1];
    const actions = card.children[5];
    const confirmBtn = actions.children[1];

    // Select female
    femaleBtn.dispatchEvent({ type: 'click' });

    // Confirm
    confirmBtn.dispatchEvent({ type: 'click' });

    expect(settings.getAppearance().body).toBe('female');
    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ body: 'female' }),
    );

    screen.dispose();
  });

  it('cleans up and disposes cleanly', () => {
    const screen = new CharacterCustomizationScreen({
      parent: mockParent as unknown as HTMLElement,
      settings,
      i18n,
    });

    expect(mockParent.children.length).toBe(1);
    screen.dispose();
    expect(mockParent.children.length).toBe(0);
  });
});
