// Offline European ROM weapon/muzzle evidence; never loaded by web/.
const fs = require('node:fs'), path = require('node:path');
const { parseArgs } = require('node:util');
const { createReference } = require('./reference_driver.cjs');
const { values } = parseArgs({ options: { rom: { type: 'string' }, snesjs: { type: 'string' }, output: { type: 'string' } } });
if (!values.rom || !values.snesjs || !values.output) throw Error('Required: --rom --snesjs --output');
const r = createReference(values); r.enter();
const initial = r.save(), m = r.snes.ram, w = r.word;
const set = (a, v) => { m[a] = v & 255; m[a + 1] = v >> 8; };
const signed = n => n & 32768 ? n - 65536 : n;
const output = path.resolve(values.output); fs.mkdirSync(output, { recursive: true });
const trace = { romSha256: r.sha256, weapons: [], muzzles: {}, sprites: [] };
const seen = new Set();
for (let weapon = 0; weapon < 6; weapon++) {
  r.restore(initial); set(0x1f84, weapon); set(0x1f86, weapon);
  const frames = [];
  for (let n = 0; n < 100; n++) {
    r.run(1, 2);
    const projectiles = [];
    for (let slot = 0xac0; slot < 0xd40; slot += 0x20) {
      if (w(slot + 16)) projectiles.push({ slot, type: w(slot + 16), words: Array.from({ length: 16 }, (_, i) => w(slot + i * 2)) });
    }
    frames.push({ frame: r.frame, phase: w(0x78), bc: w(0xbc), projectiles });
    const p = r.snes.ppu;
    for (let i = 0; i < 128; i++) {
      const xy = p.oam[i * 2], entry = p.oam[i * 2 + 1], flags = p.highOam[i >> 3] >> ((i & 7) * 2) & 3;
      if ((xy & 255) + (flags & 1 ? 256 : 0) >= 256 || xy >> 8 >= 224 || (entry >> 9 & 7) === 5) continue;
      const size = flags & 2 ? 16 : 8, key = entry + '-' + size;
      if (seen.has(key)) continue;
      seen.add(key); trace.sprites.push({ key, entry, size, weapon, frame: r.frame, ppu: { sprAdr1: p.sprAdr1, sprAdr2: p.sprAdr2 } });
      fs.writeFileSync(path.join(output, `vram-${key}.bin`), Buffer.from(p.vram.buffer));
      fs.writeFileSync(path.join(output, `cgram-${key}.bin`), Buffer.from(p.cgram.buffer));
    }
  }
  trace.weapons.push({ id: weapon, frames });
}
for (const [name, pad] of Object.entries({ right: 2, left: 66, up: 18, upRight: 146, upLeft: 82, down: 34, downRight: 162, downLeft: 98 })) {
  r.restore(initial); const samples = [];
  r.hook(c => { if (r.pc === 0xd6d1) samples.push({ frame: r.frame, direction: w(0x12), offset: [signed(w(0x14)), signed(w(0x16))], pose: w(0x220), player: [w(0x20a), w(0x20e)] }); });
  r.run(15, pad); trace.muzzles[name] = samples;
}
r.hook(() => {});
fs.writeFileSync(path.join(output, 'trace.json'), JSON.stringify(trace, null, 2) + '\n');
console.log('Captured six weapon IDs and eight ground aim states.');
