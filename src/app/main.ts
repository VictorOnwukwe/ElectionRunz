import '../styles/main.css';
import { Game } from '../core/Game';

function showFatal(root: HTMLElement, message: string): void {
  const el = document.createElement('div');
  el.className = 'fatal-error';
  el.textContent = message;
  root.appendChild(el);
}

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function boot(): Game | null {
  const container = document.getElementById('game-root');
  const hud = document.getElementById('hud-root');
  if (!container || !hud) throw new Error('Missing #game-root or #hud-root in index.html');

  if (!hasWebGL()) {
    showFatal(hud, 'Election Day needs WebGL. Please try a recent version of Chrome, Safari, Firefox or Edge.');
    return null;
  }

  const game = new Game({ container, hud });
  game.start();
  return game;
}

const game = boot();

if (import.meta.env.DEV && game) {
  // Handy for poking at things from the console during development.
  (window as unknown as { game: Game }).game = game;
}

// iOS Safari ignores user-scalable=no; stop pinch-zoom gestures from scaling the page under the game.
const preventGestureZoom = (event: Event) => event.preventDefault();
document.addEventListener('gesturestart', preventGestureZoom);

// Vite HMR: tear down listeners and GL resources before booting again.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    document.removeEventListener('gesturestart', preventGestureZoom);
    game?.dispose();
  });
}
