import { describe, expect, it } from 'vitest';
import { config } from '../../core/config';
import { TRANSLATIONS as translations } from '../../core/i18n/translations';

const parties = config.ballot.parties;

// Acronyms/names of real or recently proposed Nigerian parties. A fictional party must not collide.
const REAL_ACRONYMS = ['APC', 'PDP', 'LP', 'NNPP', 'APGA', 'ADC', 'SDP', 'PRP', 'APP', 'NDC', 'UPF', 'MFA', 'YPP', 'ZLP', 'AA', 'ADP', 'AAC', 'BP', 'NRM', 'APM', 'YP'];

describe('ballot party data neutrality', () => {
  it('has 3 to 5 parties', () => {
    expect(parties.length).toBeGreaterThanOrEqual(3);
    expect(parties.length).toBeLessThanOrEqual(5);
  });

  it('uses no real Nigerian party acronym', () => {
    for (const p of parties) expect(REAL_ACRONYMS).not.toContain(p.acronym.toUpperCase());
  });

  it('has unique ids, names, acronyms, marks and colours', () => {
    for (const key of ['id', 'name', 'acronym', 'mark', 'color', 'symbol'] as const) {
      expect(new Set(parties.map((p) => p[key])).size).toBe(parties.length);
    }
  });

  it('gives every party exactly the same fields, with no campaign text', () => {
    const keys = Object.keys(parties[0]!).sort();
    expect(keys).toEqual(['acronym', 'color', 'id', 'mark', 'name', 'symbol']);
    for (const p of parties) expect(Object.keys(p).sort()).toEqual(keys);
  });

  it('lists parties alphabetically so position carries no meaning', () => {
    const names = parties.map((p) => p.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it('keeps party colours of similar brightness', () => {
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
      const f = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const l = parties.map((p) => lum(p.color));
    expect(Math.max(...l) - Math.min(...l)).toBeLessThan(0.2);
  });

  it('has no ballot copy that recommends or favours an option', () => {
    for (const lang of Object.values(translations)) {
      for (const [key, text] of Object.entries(lang)) {
        if (!key.startsWith('ballot.')) continue;
        expect(text).not.toMatch(/recommend|best|should vote|popular|winning|favou?rite/i);
      }
    }
  });
});
