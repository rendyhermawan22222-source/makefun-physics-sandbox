// Mouse + keyboard input for Jembatan Nusantara: pointer position in
// world pixels, drag state for beam placement, and hotkeys. This file only
// normalises events — the build rules live in main.js.

/** Snap a world point to the 10 px grid. */
export function snapToGrid(x, y, step = 10) {
  return { x: Math.round(x / step) * step, y: Math.round(y / step) * step };
}

export class InputHandler {
  constructor(canvas, handlers) {
    this.canvas = canvas;
    this.h = handlers; // {onDown, onMove, onUp, onKey, onWheel}
    this.dragging = false;
    this.downPos = null;
    this.pos = { x: 0, y: 0 };
    this.bind();
  }

  worldPos(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  bind() {
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      c.setPointerCapture(e.pointerId);
      this.pos = this.worldPos(e);
      this.dragging = true;
      this.downPos = { ...this.pos };
      this.h.onDown?.(this.pos, e.button);
    });
    c.addEventListener('pointermove', (e) => {
      this.pos = this.worldPos(e);
      this.h.onMove?.(this.pos, this.dragging);
    });
    c.addEventListener('pointerup', (e) => {
      this.pos = this.worldPos(e);
      this.dragging = false;
      this.h.onUp?.(this.pos, this.downPos);
      this.downPos = null;
    });
    c.addEventListener('pointerleave', () => {
      this.dragging = false;
      this.downPos = null;
    });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.h.onKey?.(e.key, e);
    });
  }
}
