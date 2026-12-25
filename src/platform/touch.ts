import { STICK_DEADZONE } from '../core/config';
import type { Action, InputSample, InputSource } from '../core/input';
import { applyDeadzone, type Vec } from '../core/movement';

/** Keep receiving a pointer's events after it slides off the control. */
function capture(el: HTMLElement, pointerId: number): void {
  try {
    el.setPointerCapture(pointerId);
  } catch {
    // The pointer is already gone (or synthetic): the control still works without capture.
  }
}

/**
 * On-screen controls: a virtual joystick plus one button per action.
 * Each control tracks its own pointer id, so the joystick and several
 * buttons can be used at the same time (multi-touch).
 */
export class TouchInput implements InputSource {
  private move: Vec = { x: 0, y: 0 };
  private held = new Map<Action, number>(); // action -> pointer id
  private stickPointer: number | null = null;
  /** Buttons tapped since the last poll, so a very quick tap is never missed. */
  private tapped = new Set<Action>();

  constructor(
    private root: HTMLElement,
    private stickBase: HTMLElement,
    private stickKnob: HTMLElement,
  ) {
    stickBase.addEventListener('pointerdown', (e) => {
      if (this.stickPointer !== null) return;
      this.stickPointer = e.pointerId;
      capture(stickBase, e.pointerId);
      this.updateStick(e);
      e.preventDefault();
    });
    stickBase.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stickPointer) this.updateStick(e);
    });
    const endStick = (e: PointerEvent): void => {
      if (e.pointerId === this.stickPointer) this.releaseStick();
    };
    stickBase.addEventListener('pointerup', endStick);
    stickBase.addEventListener('pointercancel', endStick);
    stickBase.addEventListener('lostpointercapture', endStick);

    for (const el of root.querySelectorAll<HTMLElement>('[data-action]')) {
      const action = el.dataset.action as Action;
      el.addEventListener('pointerdown', (e) => {
        this.held.set(action, e.pointerId);
        this.tapped.add(action);
        capture(el, e.pointerId);
        el.classList.add('down');
        e.preventDefault();
      });
      const end = (e: PointerEvent): void => {
        if (this.held.get(action) === e.pointerId) {
          this.held.delete(action);
          el.classList.remove('down');
        }
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('lostpointercapture', end);
    }
    root.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private updateStick(e: PointerEvent): void {
    const r = this.stickBase.getBoundingClientRect();
    const radius = r.width / 2;
    let dx = (e.clientX - (r.left + radius)) / radius;
    let dy = (e.clientY - (r.top + radius)) / radius;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    this.move = applyDeadzone(dx, dy, STICK_DEADZONE);
    this.stickKnob.style.transform = `translate(${dx * radius * 0.6}px, ${dy * radius * 0.6}px)`;
  }

  private releaseStick(): void {
    this.stickPointer = null;
    this.move = { x: 0, y: 0 };
    this.stickKnob.style.transform = '';
  }

  poll(): InputSample {
    const held = new Set<Action>([...this.held.keys(), ...this.tapped]);
    this.tapped.clear();
    return { move: this.move, held };
  }

  reset(): void {
    this.releaseStick();
    this.held.clear();
    this.tapped.clear();
    for (const el of this.root.querySelectorAll('.down')) el.classList.remove('down');
  }
}
