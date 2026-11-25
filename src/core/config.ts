/**
 * Central configuration. Keep values here rather than scattered through code.
 * This is intentionally a plain object, not a framework.
 */

const isDev = import.meta.env.DEV;
const params = new URLSearchParams(window.location.search);

/** `?debug=1` forces debug on (e.g. on a production build); `?debug=0` forces it off. */
function flag(name: string, fallback: boolean): boolean {
  const value = params.get(name);
  if (value === null) return fallback;
  return value === '1' || value === 'true';
}

export const config = {
  debug: {
    enabled: flag('debug', isDev),
    showFps: flag('fps', isDev),
    showMarkers: flag('markers', isDev),
    /** Invalid act/phase transitions throw instead of being ignored. On in dev. */
    strictState: flag('strict', isDev),
  },

  renderer: {
    antialias: true,
    /** Caps devicePixelRatio. High-DPI phones are the main fill-rate risk. */
    maxPixelRatio: 2,
    shadows: true,
    /** One modest shadow map; mobile performance matters from day one. */
    shadowMapSize: 1024,
    clearColor: 0xbfd1de,
  },

  camera: {
    fov: 60,
    near: 0.1,
    far: 500,
    /** Approach view looking from the roadside into the school gate. */
    position: { x: 0, y: 5.2, z: 27.5 },
    lookAt: { x: 0, y: 1.5, z: 12.0 },
  },

  loop: {
    /**
     * Max seconds simulated in one frame. Prevents huge jumps after the tab
     * was hidden or the device stalled.
     */
    maxDeltaSeconds: 0.1,
  },

  world: {
    groundSize: 60,
  },
} as const;

export type GameConfig = typeof config;
