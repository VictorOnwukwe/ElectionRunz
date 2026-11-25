export const BODY_PRESETS = ['male', 'female'] as const;
export type BodyPreset = (typeof BODY_PRESETS)[number];

export const SKIN_TONES = ['tone_1', 'tone_2', 'tone_3', 'tone_4'] as const;
export type SkinToneId = (typeof SKIN_TONES)[number];

export const HAIRSTYLES = ['short_fade', 'buzz', 'braids', 'afro'] as const;
export type HairstyleId = (typeof HAIRSTYLES)[number];

export const CLOTHING_PRESETS = [
  'civic_green',
  'indigo_casual',
  'warm_terracotta',
  'charcoal_civic',
] as const;
export type ClothingPresetId = (typeof CLOTHING_PRESETS)[number];

export interface PlayerAppearanceConfig {
  readonly body: BodyPreset;
  readonly skinTone: SkinToneId;
  readonly hair: HairstyleId;
  readonly clothing: ClothingPresetId;
}

export const DEFAULT_APPEARANCE: PlayerAppearanceConfig = {
  body: 'male',
  skinTone: 'tone_2',
  hair: 'short_fade',
  clothing: 'civic_green',
};

/** Palette mapping for skin tones (natural Nigerian/African melanin tones). */
export const SKIN_TONE_COLORS: Record<SkinToneId, { hex: number; cssHex: string; label: string }> = {
  tone_1: { hex: 0x2a1810, cssHex: '#2a1810', label: 'Deep Espresso' },
  tone_2: { hex: 0x4a2c1b, cssHex: '#4a2c1b', label: 'Rich Umber' },
  tone_3: { hex: 0x6d422a, cssHex: '#6d422a', label: 'Warm Chestnut' },
  tone_4: { hex: 0x935e3d, cssHex: '#935e3d', label: 'Golden Caramel' },
};

/** Palette mapping for clothing presets. */
export const CLOTHING_COLORS: Record<
  ClothingPresetId,
  {
    shirt: number;
    shirtCss: string;
    pants: number;
    pantsCss: string;
    label: string;
  }
> = {
  civic_green: {
    shirt: 0x1e5631,
    shirtCss: '#1e5631',
    pants: 0x262a2b,
    pantsCss: '#262a2b',
    label: 'Civic Green',
  },
  indigo_casual: {
    shirt: 0x273c75,
    shirtCss: '#273c75',
    pants: 0x8c7b64,
    pantsCss: '#8c7b64',
    label: 'Indigo Casual',
  },
  warm_terracotta: {
    shirt: 0xb33927,
    shirtCss: '#b33927',
    pants: 0x192a56,
    pantsCss: '#192a56',
    label: 'Warm Terracotta',
  },
  charcoal_civic: {
    shirt: 0x2f3640,
    shirtCss: '#2f3640',
    pants: 0x18191a,
    pantsCss: '#18191a',
    label: 'Charcoal Civic',
  },
};

export const HAIRSTYLE_METADATA: Record<HairstyleId, { label: string }> = {
  short_fade: { label: 'Short Fade' },
  buzz: { label: 'Buzz Cut' },
  braids: { label: 'Braids / Cornrows' },
  afro: { label: 'Afro' },
};

/**
 * Validates that an unknown object conforms strictly to PlayerAppearanceConfig.
 */
export function isValidAppearanceConfig(val: unknown): val is PlayerAppearanceConfig {
  if (!val || typeof val !== 'object') return false;
  const c = val as Record<string, unknown>;
  return (
    (BODY_PRESETS as readonly unknown[]).includes(c.body) &&
    (SKIN_TONES as readonly unknown[]).includes(c.skinTone) &&
    (HAIRSTYLES as readonly unknown[]).includes(c.hair) &&
    (CLOTHING_PRESETS as readonly unknown[]).includes(c.clothing)
  );
}

/**
 * Sanitizes input into a valid PlayerAppearanceConfig, safely replacing missing
 * or invalid properties with safe defaults.
 */
export function sanitizeAppearanceConfig(val: unknown): PlayerAppearanceConfig {
  if (!val || typeof val !== 'object') return { ...DEFAULT_APPEARANCE };
  const c = val as Record<string, unknown>;

  const body = (BODY_PRESETS as readonly unknown[]).includes(c.body)
    ? (c.body as BodyPreset)
    : DEFAULT_APPEARANCE.body;

  const skinTone = (SKIN_TONES as readonly unknown[]).includes(c.skinTone)
    ? (c.skinTone as SkinToneId)
    : DEFAULT_APPEARANCE.skinTone;

  const hair = (HAIRSTYLES as readonly unknown[]).includes(c.hair)
    ? (c.hair as HairstyleId)
    : DEFAULT_APPEARANCE.hair;

  const clothing = (CLOTHING_PRESETS as readonly unknown[]).includes(c.clothing)
    ? (c.clothing as ClothingPresetId)
    : DEFAULT_APPEARANCE.clothing;

  return { body, skinTone, hair, clothing };
}
