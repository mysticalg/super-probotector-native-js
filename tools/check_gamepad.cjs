const assert = require('node:assert/strict');
const GamepadInput = require('../web/gamepad-input.js');
const pad = (buttons = [], axes = [0, 0], index = 0) => ({
  index, connected: true, id: 'Simulated standard controller', mapping: 'standard', axes,
  buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: buttons.includes(i), value: buttons.includes(i) ? 1 : 0 }))
});
const mapper = new GamepadInput();
const sample = (p, mode = 'play') => [...mapper.sample(p, mode).keys].sort();
assert.deepEqual(sample([pad([], [0.2, -0.2])]), []);
assert.deepEqual(sample([pad([], [0.8, -0.8])]), ['arrowright', 'arrowup']);
assert.deepEqual(sample([pad([14, 13], [1, -1])]), ['arrowdown', 'arrowleft']);
assert.deepEqual(sample([pad([14, 15, 12, 13])]), []);
assert.deepEqual(sample([pad([0, 1, 2, 3, 4, 5])]), ['shift', 'x', 'z']);
assert.deepEqual(sample([pad([8])]), ['r']);
assert.deepEqual(sample([pad([9])], 'title'), ['enter']);
assert.deepEqual(sample([pad([9])], 'play'), ['enter'], 'Held Start must not become Pause after starting');
sample([pad()]);
assert.deepEqual(sample([pad([9])], 'play'), ['escape']);
assert.deepEqual(sample([pad([9])], 'pause'), ['escape']);
sample([pad()]);
assert.deepEqual(sample([pad([9])], 'pause'), ['enter']);
assert.deepEqual(sample([pad([2]), pad([0], [0, 0], 1)]), ['z'], 'Only one controller contributes input');
assert.deepEqual(sample([null, pad([0], [0, 0], 1)]), ['x'], 'Select another connected pad after unplug');
assert.deepEqual(sample([]), []);
assert.equal(mapper.index, null);
const analogButton = pad(); analogButton.buttons[2] = { value: 1, pressed: false };
assert.deepEqual(sample([analogButton]), ['z']);
sample([pad()]);
assert.deepEqual(sample([pad([9])], 'stage2-select'), ['enter']);
sample([pad()]);
assert.deepEqual(sample([pad([0])], 'title'), ['enter']);
assert.deepEqual(sample([pad([0])], 'play'), ['enter'], 'Held menu accept must not become a gameplay jump');
sample([pad()]);
assert.deepEqual(sample([pad([0])], 'play'), ['x']);
sample([pad()]);
assert.deepEqual(sample([pad([9])], 'game-over'), ['enter']);
sample([pad()]);assert.deepEqual(sample([pad([6])]),['c']);sample([pad()]);assert.deepEqual(sample([pad([7])]),['c']);
console.log('Simulated gamepad mapping, deadzone, duplicate input, Start latch and hot-plug checks passed.');
