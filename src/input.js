import { KEY_BINDINGS } from './config.js';

const PREVENT_DEFAULT_CODES = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

class InputManager {
  constructor() {
    this.heldCodes = new Set();
    this.justPressedCodes = new Set();
    this.prevActions = {
      p1: this._emptyActions(),
      p2: this._emptyActions(),
    };
    this.actions = {
      p1: this._emptyActions(),
      p2: this._emptyActions(),
    };

    window.addEventListener('keydown', (e) => {
      if (PREVENT_DEFAULT_CODES.has(e.code)) {
        e.preventDefault();
      }
      if (!this.heldCodes.has(e.code)) {
        this.justPressedCodes.add(e.code);
      }
      this.heldCodes.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.heldCodes.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.heldCodes.clear();
      this.justPressedCodes.clear();
    });
  }

  _emptyActions() {
    return {
      left: false,
      right: false,
      up: false,
      down: false,
      shoot: false,
      jump: false,
    };
  }

  _anyHeld(codes) {
    for (const c of codes) {
      if (this.heldCodes.has(c)) return true;
    }
    return false;
  }

  _pollGamepad(index) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads[index];
    if (!gp) return null;
    const ax0 = gp.axes[0] || 0;
    const ax1 = gp.axes[1] || 0;
    return {
      left: ax0 < -0.35 || Boolean(gp.buttons[14]?.pressed),
      right: ax0 > 0.35 || Boolean(gp.buttons[15]?.pressed),
      up: ax1 < -0.35 || Boolean(gp.buttons[12]?.pressed),
      down: ax1 > 0.35 || Boolean(gp.buttons[13]?.pressed),
      shoot: Boolean(gp.buttons[2]?.pressed || gp.buttons[0]?.pressed),
      jump: Boolean(gp.buttons[1]?.pressed || gp.buttons[3]?.pressed),
    };
  }

  update(isCoop) {
    for (const pid of ['p1', 'p2']) {
      this.prevActions[pid] = { ...this.actions[pid] };
      const bind = KEY_BINDINGS[pid];
      const next = this._emptyActions();

      for (const act of Object.keys(next)) {
        next[act] = this._anyHeld(bind[act]);
      }

      // In 1P solo mode, allow Arrow keys + Z/X (or ,/.) to also control P1 seamlessly
      if (!isCoop && pid === 'p1') {
        const alt = KEY_BINDINGS.p2;
        for (const act of Object.keys(next)) {
          if (this._anyHeld(alt[act])) next[act] = true;
        }
      }

      const gpIndex = pid === 'p1' ? 0 : 1;
      const gpState = this._pollGamepad(gpIndex);
      if (gpState) {
        for (const act of Object.keys(next)) {
          if (gpState[act]) next[act] = true;
        }
      }

      this.actions[pid] = next;
    }
  }

  endFrame() {
    this.justPressedCodes.clear();
  }

  isDown(pid, action) {
    return Boolean(this.actions[pid]?.[action]);
  }

  wasPressed(pid, action) {
    return Boolean(this.actions[pid]?.[action] && !this.prevActions[pid]?.[action]);
  }

  keyPressed(code) {
    return this.justPressedCodes.has(code);
  }

  anyKeyPressed() {
    return this.justPressedCodes.size > 0;
  }
}

export const input = new InputManager();
