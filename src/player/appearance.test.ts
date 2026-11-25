import { describe, expect, it } from 'vitest';
import {
  BODY_PRESETS,
  CLOTHING_COLORS,
  CLOTHING_PRESETS,
  DEFAULT_APPEARANCE,
  HAIRSTYLE_METADATA,
  HAIRSTYLES,
  isValidAppearanceConfig,
  sanitizeAppearanceConfig,
  SKIN_TONE_COLORS,
  SKIN_TONES,
} from './appearance';

describe('PlayerAppearanceConfig and metadata', () => {
  it('defines the required body presets (male, female)', () => {
    expect(BODY_PRESETS).toEqual(['male', 'female']);
  });

  it('defines at least 4 configurable skin tones with natural melanin palettes', () => {
    expect(SKIN_TONES.length).toBeGreaterThanOrEqual(4);
    for (const tone of SKIN_TONES) {
      expect(SKIN_TONE_COLORS[tone]).toBeDefined();
      expect(typeof SKIN_TONE_COLORS[tone].hex).toBe('number');
      expect(typeof SKIN_TONE_COLORS[tone].cssHex).toBe('string');
      expect(typeof SKIN_TONE_COLORS[tone].label).toBe('string');
    }
  });

  it('defines at least 4 configurable hairstyles with labels', () => {
    expect(HAIRSTYLES.length).toBeGreaterThanOrEqual(4);
    for (const style of HAIRSTYLES) {
      expect(HAIRSTYLE_METADATA[style]).toBeDefined();
      expect(typeof HAIRSTYLE_METADATA[style].label).toBe('string');
    }
  });

  it('defines at least 4 configurable clothing presets with shirt and pants colors', () => {
    expect(CLOTHING_PRESETS.length).toBeGreaterThanOrEqual(4);
    for (const preset of CLOTHING_PRESETS) {
      expect(CLOTHING_COLORS[preset]).toBeDefined();
      expect(typeof CLOTHING_COLORS[preset].shirt).toBe('number');
      expect(typeof CLOTHING_COLORS[preset].pants).toBe('number');
      expect(typeof CLOTHING_COLORS[preset].label).toBe('string');
    }
  });

  it('provides safe default appearance', () => {
    expect(isValidAppearanceConfig(DEFAULT_APPEARANCE)).toBe(true);
    expect(DEFAULT_APPEARANCE.body).toBe('male');
    expect(DEFAULT_APPEARANCE.skinTone).toBe('tone_2');
    expect(DEFAULT_APPEARANCE.hair).toBe('short_fade');
    expect(DEFAULT_APPEARANCE.clothing).toBe('civic_green');
  });

  it('validates appearance configs correctly', () => {
    expect(
      isValidAppearanceConfig({
        body: 'female',
        skinTone: 'tone_4',
        hair: 'afro',
        clothing: 'warm_terracotta',
      }),
    ).toBe(true);

    // Invalid values
    expect(isValidAppearanceConfig(null)).toBe(false);
    expect(isValidAppearanceConfig({})).toBe(false);
    expect(
      isValidAppearanceConfig({
        body: 'robot',
        skinTone: 'tone_1',
        hair: 'afro',
        clothing: 'civic_green',
      }),
    ).toBe(false);
    expect(
      isValidAppearanceConfig({
        body: 'male',
        skinTone: 'neon_pink',
        hair: 'afro',
        clothing: 'civic_green',
      }),
    ).toBe(false);
  });

  it('sanitizes missing or corrupt appearance fields to safe defaults', () => {
    const sanitized = sanitizeAppearanceConfig({
      body: 'invalid_body',
      skinTone: 'tone_3',
    });

    expect(sanitized.body).toBe(DEFAULT_APPEARANCE.body);
    expect(sanitized.skinTone).toBe('tone_3');
    expect(sanitized.hair).toBe(DEFAULT_APPEARANCE.hair);
    expect(sanitized.clothing).toBe(DEFAULT_APPEARANCE.clothing);
  });
});
