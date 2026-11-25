import { LocalizationService } from './LocalizationService';
import type { TranslationKey } from './translations';
import type { InterpolationParams } from './LocalizationService';

export * from './types';
export * from './translations';
export * from './LocalizationService';

/** Default shared instance for convenient global access. */
export const i18n = new LocalizationService();

/**
 * Clean helper function to translate keys, e.g. `t('tutorial.move')`.
 */
export const t = (key: TranslationKey | string, params?: InterpolationParams): string => {
  return i18n.t(key, params);
};
