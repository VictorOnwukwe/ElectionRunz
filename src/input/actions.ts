/**
 * Semantic input actions. Gameplay code asks about these, never about keys.
 * Add new actions here; sources (keyboard, touch, gamepad) map onto them.
 */
export const INPUT_ACTIONS = [
  'moveForward',
  'moveBackward',
  'moveLeft',
  'moveRight',
  'sprint',
  'interact',
] as const;

export type InputAction = (typeof INPUT_ACTIONS)[number];
