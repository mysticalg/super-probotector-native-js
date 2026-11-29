// Native translations of terrain classification ($00:CB9D), foot dispatch
// ($01:83A3/$94C2), and the common standing/jumping movement path.
// ROM-derived geometry/decision tables are data; no ROM is executed here.
(function(root) {
  'use strict';
  class Stage1Physics {
    constructor(data) { this.data = data; this.reset(); }
    reset() { this.x = 56; this.y = 200; this.vy = 0; this.grounded = true; this.face = 1; this.camera = 0; this.renderCamera = 0; this.lastJump = false; this.pendingJump = false; }
    terrain(x, y) {
      x = Math.floor(x); y = Math.floor(y);
      if (x < 0 || x >= this.data.width || y < 0 || y >= 224) return 0;
      return this.data.terrain[(y >> 3) * (this.data.width >> 3) + (x >> 3)];
    }
    adjust(routine, probe = 6) {
      const x = Math.floor(this.x), y = Math.floor(this.y), base = y & ~7;
      const half = (x & 15) >> 1, near = ((x + probe) & 15) >> 1;
      const reset = () => { this.vy = 0; };
      switch (routine) {
        case '9204': this.y = base; reset(); break;
        case '9279': this.y = base + 7 - half - 1; reset(); break;
        case '92a9': this.y = base + 7 - half; break;
        case '92d4': this.y = base + 14 - half - 1; reset(); break;
        case '9306': this.y = base - half; break;
        case '932b': this.y = ((y + 8) & ~7) + 7 - half - 1; reset(); break;
        case '935f': this.y = ((y + 8) & ~7) + 7 - half; break;
        case '938e': this.y = base + near - 1; reset(); break;
        case '93bb': this.y = base + near; break;
        case '93e3': this.y = base + 14 - (7 - near) - 1; reset(); break;
        case '941b': this.y = base - (7 - near); break;
        case '9446': this.y = ((y + 8) & ~7) + near - 1; reset(); break;
        case '947a': this.y = ((y + 8) & ~7) + near; break;
      }
    }
    support(falling) {
      const flags = this.data.dispatch.flags;
      const left = flags.indexOf(this.terrain(this.x, this.y));
      const right = flags.indexOf(this.terrain(this.x + 6, this.y));
      if (left < 0 || right < 0) throw Error('Untranslated terrain class');
      const result = this.data.dispatch[falling ? 'fall' : 'ground'][left * flags.length + right];
      const correction = this.data.corrections[result];
      if (!correction.flag) return false;
      this.adjust(correction.routine);
      if (falling && correction.flag & 0x8000) this.adjust('9204');
      return true;
    }
    step({ horizontal = 0, jump = false, down = false } = {}) {
      const oldX = this.x;
      const jumpEdge = this.pendingJump;
      this.pendingJump = jump && !this.lastJump; this.lastJump = jump;
      if (horizontal) this.face = horizontal;
      // $01:A78F/$A7B3: asymmetric signed fixed-point words from the ROM.
      this.x += horizontal > 0 ? 1 + 0x6800 / 65536 : horizontal < 0 ? -2 + 0x97ff / 65536 : 0;
      this.x = Math.max(this.camera + 10, Math.min(this.data.width - 16, this.x));
      if (this.grounded) {
        this.grounded = this.support(false);
        if (this.grounded && jumpEdge) { this.grounded = false; this.vy = -6; }
        else if (!this.grounded) this.vy = 0;
      }
      if (!this.grounded) {
        // $01:8254: add $4000 to the velocity fraction, cap at +6.
        this.vy = Math.min(6, this.vy + 0.25);
        this.y += this.vy;
        if (this.vy >= 0 && this.support(true)) { this.grounded = true; this.vy = 0; }
      }
      this.renderCamera = this.camera;
      this.camera = Math.max(this.camera, Math.floor(oldX) - 127);
      return { worldX: this.x, x: Math.floor(this.x) - this.camera, y: Math.floor(this.y),
        vx: this.x - oldX, vy: this.vy, ground: this.grounded, face: this.face,
        camera: this.camera, renderCamera: this.renderCamera, fallen: this.y >= 288, crouched: down && this.grounded };
    }
  }
  root.Stage1Physics = Stage1Physics;
  if (typeof module !== 'undefined') module.exports = Stage1Physics;
})(typeof globalThis !== 'undefined' ? globalThis : window);
