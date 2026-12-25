import { STICK_DEADZONE } from '../core/config';
import { digitalAxis, type Action, type InputSample, type InputSource } from '../core/input';
import { applyDeadzone } from '../core/movement';

/** Button indices of the W3C "standard" gamepad mapping (Xbox-style labels). */
export const DEFAULT_PAD_BINDINGS: Readonly<Record<number, Action>> = {
  0: 'interact', // A
  1: 'ranged', // B
  2: 'melee', // X
  3: 'inventory', // Y
  4: 'wheel', // LB
  5: 'dodge', // RB
  7: 'spell', // RT
  8: 'map', // View / Select
  9: 'pause', // Menu / Start
};
const DPAD = { up: 12, down: 13, left: 14, right: 15 };

export class GamepadInput implements InputSource {
  constructor(private bindings: Readonly<Record<number, Action>> = DEFAULT_PAD_BINDINGS) {}

  poll(): InputSample {
    const held = new Set<Action>();
    let x = 0;
    let y = 0;
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      // Some pads report triggers only as an analog value.
      const pressed = (i: number): boolean => {
        const b = pad.buttons[i];
        return b !== undefined && (b.pressed || b.value > 0.5);
      };
      for (const [index, action] of Object.entries(this.bindings)) {
        if (pressed(Number(index))) held.add(action);
      }
      const stick = applyDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, STICK_DEADZONE);
      x += stick.x + digitalAxis(pressed(DPAD.left), pressed(DPAD.right));
      y += stick.y + digitalAxis(pressed(DPAD.up), pressed(DPAD.down));
    }
    return { move: { x, y }, held };
  }

  reset(): void {
    // Gamepad state is polled fresh every frame; nothing is latched.
  }
}
