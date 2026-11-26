import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LocalizationService } from '../core/i18n/LocalizationService';
import { CivicMetric } from '../election/civic/CivicMetric';
import { asHTMLElement, installMockDocument, MockElement } from '../testing/mockDom';
import { CivicIndicator } from './CivicIndicator';

let uninstall: () => void;
beforeEach(() => {
  uninstall = installMockDocument();
});
afterEach(() => uninstall());

describe('CivicIndicator', () => {
  it('renders current value and updates on changes', () => {
    const parent = new MockElement('div');
    const i18n = new LocalizationService('en');
    const civic = new CivicMetric({ start: 50, min: 0, max: 100, assistanceCapPerRun: 12 });

    const indicator = new CivicIndicator({ parent: asHTMLElement(parent), i18n, civic });
    expect(parent.find('hud-civic-value')?.textContent).toBe('50');

    // Reward triggers positive change and delta display
    civic.reward(2, 'help:test');
    expect(parent.find('hud-civic-value')?.textContent).toBe('52');
    const deltaEl = parent.find('hud-civic-delta');
    expect(deltaEl?.textContent).toBe('+2');
    expect(deltaEl?.className).toContain('positive');

    // Penalize triggers negative change
    civic.penalize(4, 'penalty:test');
    expect(parent.find('hud-civic-value')?.textContent).toBe('48');
    expect(deltaEl?.textContent).toBe('-4');
    expect(deltaEl?.className).toContain('negative');

    // Language switch updates label
    i18n.setLanguage('pcm');
    expect(parent.find('hud-civic-label')?.textContent).toBe('Civic Courage');

    // Reset restores start value
    civic.reset();
    expect(parent.find('hud-civic-value')?.textContent).toBe('50');

    indicator.dispose();
    expect(parent.children.length).toBe(0);
  });
});
