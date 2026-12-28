/**
 * Microverse — Desktop keyboard input manager.
 * Tracks held keys for smooth movement and one-shot pressed keys for actions.
 */
(function () {
  "use strict";

  const PREVENT_KEYS = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
  ]);

  class InputManager {
    constructor() {
      this.held = new Set();
      this.pressed = new Set();
      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onKeyUp = this._handleKeyUp.bind(this);
      this._onBlur = this._handleBlur.bind(this);
    }

    attach() {
      window.addEventListener("keydown", this._onKeyDown, { passive: false });
      window.addEventListener("keyup", this._onKeyUp);
      window.addEventListener("blur", this._onBlur);
    }

    detach() {
      window.removeEventListener("keydown", this._onKeyDown);
      window.removeEventListener("keyup", this._onKeyUp);
      window.removeEventListener("blur", this._onBlur);
    }

    _handleKeyDown(e) {
      const code = e.code;
      if (PREVENT_KEYS.has(code)) {
        e.preventDefault();
      }
      if (!e.repeat && !this.held.has(code)) {
        this.pressed.add(code);
      }
      this.held.add(code);
    }

    _handleKeyUp(e) {
      this.held.delete(e.code);
    }

    _handleBlur() {
      this.held.clear();
      this.pressed.clear();
    }

    isDown(...codes) {
      for (const c of codes) {
        if (this.held.has(c)) return true;
      }
      return false;
    }

    consume(...codes) {
      for (const c of codes) {
        if (this.pressed.has(c)) {
          this.pressed.delete(c);
          return true;
        }
      }
      return false;
    }

    getMoveVector() {
      let x = 0;
      let y = 0;
      if (this.isDown("KeyA", "ArrowLeft")) x -= 1;
      if (this.isDown("KeyD", "ArrowRight")) x += 1;
      if (this.isDown("KeyW", "ArrowUp")) y -= 1;
      if (this.isDown("KeyS", "ArrowDown")) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = 1 / Math.SQRT2;
        x *= inv;
        y *= inv;
      }
      return { x, y };
    }

    endFrame() {
      this.pressed.clear();
    }
  }

  window.MV.InputManager = InputManager;
})();
