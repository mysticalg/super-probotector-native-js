// Standard Gamepad API mapping. This module returns keyboard-equivalent actions
// so keyboard and one selected controller share a single set of held actions.
(function(root) {
  'use strict';
  class GamepadInput {
    constructor() { this.index = null; this.id = ''; this.startKey = null; this.startHeld = false; this.acceptKey = null; this.acceptHeld = false; }
    reset() { this.index = null; this.id = ''; this.startKey = null; this.startHeld = false; this.acceptKey = null; this.acceptHeld = false; }
    sample(gamepads, mode) {
      const pads = Array.from(gamepads || []).filter(p => p && p.connected !== false);
      const pad = pads.find(p => p.index === this.index) || pads[0];
      if (!pad) { this.reset(); return { keys: new Set(), connected: false, id: '' }; }
      if (pad.index !== this.index) { this.reset(); this.index = pad.index; }
      this.id = pad.id || 'Controller';
      const held = i => !!pad.buttons?.[i]?.pressed || (pad.buttons?.[i]?.value || 0) > 0.5;
      const axis = i => Number.isFinite(pad.axes?.[i]) ? pad.axes[i] : 0;
      const keys = new Set();
      const horizontal = held(14) || held(15) ? +held(15) - +held(14) : axis(0) > 0.25 ? 1 : axis(0) < -0.25 ? -1 : 0;
      const vertical = held(12) || held(13) ? +held(13) - +held(12) : axis(1) > 0.25 ? 1 : axis(1) < -0.25 ? -1 : 0;
      if (horizontal < 0) keys.add('arrowleft');
      if (horizontal > 0) keys.add('arrowright');
      if (vertical < 0) keys.add('arrowup');
      if (vertical > 0) keys.add('arrowdown');
      if (held(2) || held(1)) keys.add('z');
      const menu = ['title', 'pause', 'stage-clear', 'stage2-select', 'ending', 'game-over'].includes(mode);
      if (held(0)) {
        if (!this.acceptHeld) this.acceptKey = menu ? 'enter' : 'x';
        keys.add(this.acceptKey);
      } else this.acceptKey = null;
      this.acceptHeld = held(0);
      if (held(3) || held(4) || held(5)) keys.add('shift');
      if (held(6) || held(7)) keys.add('c');
      if (held(8)) keys.add('r');
      if (held(9)) {
        if (!this.startHeld) this.startKey = menu ? 'enter' : 'escape';
        keys.add(this.startKey);
      } else this.startKey = null;
      this.startHeld = held(9);
      return { keys, connected: true, id: this.id, index: this.index };
    }
  }
  root.GamepadInput = GamepadInput;
  if (typeof module !== 'undefined') module.exports = GamepadInput;
})(typeof globalThis !== 'undefined' ? globalThis : window);
