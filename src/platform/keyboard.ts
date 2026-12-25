import { digitalAxis, type Action, type InputSample, type InputSource } from '../core/input';

/** Default bindings by physical key (KeyboardEvent.code). Remappable later. */
export const DEFAULT_KEY_BINDINGS: Readonly<Record<string, Action>> = {
  KeyE: 'interact',
  Enter: 'interact',
  KeyJ: 'melee',
  KeyK: 'ranged',
  KeyL: 'spell',
  Space: 'dodge',
  KeyQ: 'wheel',
  Tab: 'inventory',
  KeyI: 'inventory',
  KeyM: 'map',
  Escape: 'pause',
  KeyP: 'pause',
};

const MOVE_KEYS = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
};
const ALL_MOVE = new Set(Object.values(MOVE_KEYS).flat());

export class KeyboardInput implements InputSource {
  private down = new Set<string>();
  /** Keys pressed since the last poll, so a very quick tap is never missed. */
  private tapped = new Set<string>();
  /**
   * While true (a name is being typed) letter keys and Backspace go to
   * onText instead of acting as game buttons; arrows, Enter, Space and
   * Escape keep working so the on-screen letter grid stays usable.
   */
  textMode = false;
  /** Receives a single letter, or 'DEL' for Backspace, in text mode. */
  onText: ((ch: string) => void) | null = null;

  constructor(target: Window, private bindings: Readonly<Record<string, Action>> = DEFAULT_KEY_BINDINGS) {
    target.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.textMode) {
        const letter = /^[a-zA-Z]$/.test(e.key) ? e.key.toUpperCase() : /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : '';
        if (letter !== '' || e.code === 'Backspace') {
          // A letter still held from the menu before must not auto-repeat into the name.
          if (letter === '' || !e.repeat) this.onText?.(letter !== '' ? letter : 'DEL');
          e.preventDefault();
          return;
        }
      }
      if (this.isBound(e.code)) {
        this.down.add(e.code);
        this.tapped.add(e.code);
        e.preventDefault();
      }
    });
    target.addEventListener('keyup', (e) => {
      this.down.delete(e.code);
    });
  }

  private isBound(code: string): boolean {
    return ALL_MOVE.has(code) || code in this.bindings;
  }

  private any(codes: string[]): boolean {
    return codes.some((c) => this.down.has(c) || this.tapped.has(c));
  }

  poll(): InputSample {
    const held = new Set<Action>();
    for (const code of [...this.down, ...this.tapped]) {
      const a = this.bindings[code];
      if (a) held.add(a);
    }
    const move = {
      x: digitalAxis(this.any(MOVE_KEYS.left), this.any(MOVE_KEYS.right)),
      y: digitalAxis(this.any(MOVE_KEYS.up), this.any(MOVE_KEYS.down)),
    };
    this.tapped.clear();
    return { move, held };
  }

  reset(): void {
    this.down.clear();
    this.tapped.clear();
  }
}
