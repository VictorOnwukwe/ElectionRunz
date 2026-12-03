/**
 * A tiny DOM stand-in for unit-testing HUD classes in Node without adding a DOM
 * library. Supports exactly what the HUD code uses: createElement, appendChild,
 * remove, classList, attributes, textContent, style, and add/dispatch of events.
 */

export class MockClassList {
  private classes = new Set<string>();
  add(...names: string[]): void {
    names.forEach((n) => this.classes.add(n));
  }
  remove(...names: string[]): void {
    names.forEach((n) => this.classes.delete(n));
  }
  contains(name: string): boolean {
    return this.classes.has(name);
  }
  toggle(name: string, force?: boolean): boolean {
    const on = force ?? !this.classes.has(name);
    if (on) this.classes.add(name);
    else this.classes.delete(name);
    return on;
  }
  toString(): string {
    return [...this.classes].join(' ');
  }
}

export class MockElement {
  tagName: string;
  id = '';
  type = '';
  textContent = '';
  disabled = false;
  style: Record<string, string> = {};
  dataset: Record<string, string> = {};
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
    return this.classList.toString();
  }

  setAttribute(name: string, val: string): void {
    this.attributes.set(name, String(val));
  }
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }

  appendChild<T extends MockElement>(child: T): T {
    child.parent = this;
    this.children.push(child);
    return child;
  }

  append(...nodes: MockElement[]): void {
    for (const n of nodes) this.appendChild(n);
  }

  replaceChildren(...nodes: MockElement[]): void {
    for (const c of this.children) c.parent = null;
    this.children = [];
    this.append(...nodes);
  }

  contains(node: unknown): boolean {
    if (node === this) return true;
    return this.children.some((c) => c.contains(node));
  }

  querySelectorAll(tag: string): MockElement[] {
    const out: MockElement[] = [];
    const walk = (e: MockElement) => {
      for (const c of e.children) {
        if (c.tagName === tag.toUpperCase()) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }

  /** Every text in this subtree, depth-first (what a reader would see). */
  allText(): string[] {
    const out = this.textContent ? [this.textContent] : [];
    for (const c of this.children) out.push(...c.allText());
    return out;
  }

  remove(): void {
    if (!this.parent) return;
    const i = this.parent.children.indexOf(this);
    if (i !== -1) this.parent.children.splice(i, 1);
    this.parent = null;
  }

  addEventListener(type: string, listener: (e: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }
  removeEventListener(type: string, listener: (e: unknown) => void): void {
    const list = this.listeners.get(type);
    if (list) this.listeners.set(type, list.filter((l) => l !== listener));
  }
  dispatchEvent(event: { type: string; [key: string]: unknown }): void {
    for (const fn of [...(this.listeners.get(event.type) ?? [])]) fn(event);
  }

  focus(): void {}

  /** Depth-first search by class name, for assertions. */
  find(className: string): MockElement | null {
    if (this.classList.contains(className)) return this;
    for (const c of this.children) {
      const hit = c.find(className);
      if (hit) return hit;
    }
    return null;
  }

  listenerCount(): number {
    let n = 0;
    for (const l of this.listeners.values()) n += l.length;
    return n;
  }
}

/** Installs a global `document` that makes MockElements. Call the returned function to remove it. */
export function installMockDocument(): () => void {
  (globalThis as unknown as { document: unknown }).document = {
    createElement: (tag: string) => new MockElement(tag),
  };
  return () => {
    delete (globalThis as unknown as { document?: unknown }).document;
  };
}

export const asHTMLElement = (el: MockElement): HTMLElement => el as unknown as HTMLElement;
