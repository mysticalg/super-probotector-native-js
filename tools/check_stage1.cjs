const assert = require('node:assert/strict');
const Physics = require('../web/stage1-physics.js');
const terrain = require('../web/assets/stage1-terrain.json');
const reference = require('../reverse-engineering/stage1-movement-reference.json');
let comparedFrames = 0;
for (const [scenario, frames] of Object.entries(reference.scenarios)) {
  const physics = new Physics(terrain);
  for (const [i, [pad, x, xf, y, yf]] of frames.entries()) {
    physics.step({ horizontal: pad & 128 ? 1 : pad & 64 ? -1 : 0, jump: !!(pad & 1), down: !!(pad & 32) });
    assert.equal(physics.x, x + xf / 65536, `${scenario} frame ${i}: world X`);
    assert.equal(physics.y, y + yf / 65536, `${scenario} frame ${i}: Y`);
    comparedFrames++;
  }
}
console.log(`${comparedFrames} original-ROM movement frames passed, including exact position fractions.`);
assert.equal(terrain.events.length, 75);
assert.equal(terrain.width, 8192);
assert.equal(terrain.events.at(-1).type, 8);
assert.equal(terrain.dispatch.ground.length, terrain.dispatch.flags.length ** 2);
assert.equal(terrain.dispatch.fall.length, terrain.dispatch.flags.length ** 2);
