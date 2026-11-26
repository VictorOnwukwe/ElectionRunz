import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Mobile layout guards. The audit that produced these is a headless-browser run (see README, "Mobile audit");
 * these assertions keep the targeted fixes from being quietly undone. They read the CSS as text.
 */
const css = (file: string): string => readFileSync(new URL(`../styles/${file}`, import.meta.url), 'utf8');
const rule = (source: string, selector: string): string => {
  const start = source.indexOf(`${selector} {`);
  expect(start, `rule ${selector}`).toBeGreaterThanOrEqual(0);
  return source.slice(start, source.indexOf('}', start));
};

describe('full-screen setup cards scroll from the top on short screens', () => {
  it.each([
    ['language-screen.css', '.language-screen-overlay', '.language-card'],
    ['customization-screen.css', '.customization-screen-overlay', '.customization-card'],
    ['opening-screen.css', '.opening-screen-overlay', '.opening-card'],
  ])('%s centres with margin:auto, not flex centring that clips the top', (file, overlay, card) => {
    const source = css(file);
    const o = rule(source, overlay);
    expect(o).not.toMatch(/align-items:\s*center/);
    expect(o).toMatch(/overflow-y:\s*auto/);
    expect(o).toMatch(/overscroll-behavior:\s*contain/);
    expect(rule(source, card)).toMatch(/margin:\s*auto/);
  });
});

describe('ballot card keeps its actions on screen', () => {
  const main = css('main.css');
  it('only the option list scrolls; the action row never leaves the screen', () => {
    expect(rule(main, '.ballot-card')).toMatch(/overflow:\s*hidden/);
    const options = rule(main, '.ballot-options');
    expect(options).toMatch(/overflow-y:\s*auto/);
    expect(options).toMatch(/min-height:\s*0/);
  });
  it('sizes against the dynamic viewport so browser chrome cannot hide the buttons', () => {
    expect(rule(main, '.ballot-card')).toMatch(/max-height:\s*88dvh/);
    expect(rule(css('accreditation.css'), '.accreditation-card')).toMatch(/max-height:\s*88dvh/);
  });
  it('the backdrop is a real modal: touches do not reach the game behind it', () => {
    const overlay = rule(main, '.ballot-overlay');
    expect(overlay).toMatch(/pointer-events:\s*auto/);
    expect(overlay).toMatch(/touch-action:\s*none/);
  });
});

describe('top HUD strip', () => {
  const main = css('main.css');
  it('civic chip is left, ballot chip is right, and the ballot chip cannot run under the civic chip', () => {
    expect(rule(main, '.hud-civic-indicator')).toMatch(/left:/);
    expect(rule(main, '.hud-civic-indicator')).not.toMatch(/right:/);
    const ballot = rule(main, '.hud-ballot-indicator');
    expect(ballot).toMatch(/max-width:\s*calc\(100% - \d+px\)/);
    expect(ballot).toMatch(/pointer-events:\s*none/);
  });
  it('cards sit below the chip row', () => {
    for (const [file, selector] of [
      ['tutorial.css', '.tutorial-card'],
      ['main.css', '.assist-card'],
      ['main.css', '.npc-chatter-bubble'],
    ] as const) {
      const top = rule(css(file), selector).match(/top:\s*calc\(env\(safe-area-inset-top\) \+ (\d+)px\)/);
      expect(top, selector).not.toBeNull();
      expect(Number(top![1])).toBeGreaterThanOrEqual(56 - 4);
    }
  });
});

describe('browser behaviour', () => {
  const main = css('main.css');
  it('the page never scrolls, rubber-bands or double-tap zooms', () => {
    const base = rule(main, 'html,\nbody');
    expect(base).toMatch(/overflow:\s*hidden/);
    expect(base).toMatch(/overscroll-behavior:\s*none/);
    expect(main).toMatch(/html,\s*body\s*{\s*touch-action:\s*manipulation;\s*}/);
    expect(rule(main, '.game-root canvas')).toMatch(/touch-action:\s*none/);
  });
  it('the app fills the dynamic viewport', () => {
    expect(rule(main, '#app')).toMatch(/height:\s*100dvh/);
  });
  it('has short-screen (landscape phone) rules for the cards that appear in Act 1', () => {
    for (const file of ['main.css', 'tutorial.css', 'act-complete.css']) {
      expect(css(file), file).toMatch(/@media \(max-height: 520px\)/);
    }
  });
});
