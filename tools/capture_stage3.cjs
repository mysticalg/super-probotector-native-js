// Offline research only: this harness is never loaded by the browser game.
// Supply the separately obtained snesjs source tree and the user's European ROM.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { parseArgs } = require('node:util');
const { values } = parseArgs({ options: {
  rom: { type: 'string' }, snesjs: { type: 'string' }, output: { type: 'string' }
}});
if (!values.rom || !values.snesjs || !values.output) {
  throw new Error('Usage: node tools/capture_stage3.cjs --rom ROM --snesjs SOURCE --output DIRECTORY');
}
let rom = fs.readFileSync(values.rom);
if (rom.length === 0x100200) rom = rom.subarray(512);
const romSha256 = crypto.createHash('sha256').update(rom).digest('hex');
if (romSha256 !== '2b1ca521975c3010650fd2055be8c6b964ea4eff765ad03198ac71995285fee7') {
  throw new Error('Wrong European ROM revision');
}
global.clearArray = a => a.fill(0);
global.log = () => {};
global.getByteRep = v => v.toString(16).padStart(2, '0');
global.getWordRep = v => v.toString(16).padStart(4, '0');
global.getLongRep = v => v.toString(16).padStart(6, '0');
for (const name of ['cart', 'dsp', 'spc', 'apu', 'pipu', 'cpu', 'snes']) {
  let source = fs.readFileSync(path.join(values.snesjs, 'snes', name + '.js'), 'utf8');
  if (name === 'cpu') {
    const needle = 'let instr = this.mem.read((this.r[K] << 16) | this.br[PC]++);';
    if (!source.includes(needle)) throw new Error('Unsupported snesjs instruction hook');
    source = source.replace(needle, 'globalThis.onInstruction(this);\n' + needle);
  }
  vm.runInThisContext(source, { filename: name + '.js' });
}
const snes = new Snes();
snes.loadRom(new Uint8Array(rom), false);
snes.reset(true);
const output = path.resolve(values.output);
fs.mkdirSync(output, { recursive: true });
let frame = 0, pc = 0, activeStream = null;
const word = a => snes.ram[a] | snes.ram[a + 1] << 8;
const consumers = [], mapWriters = new Map(), mapLoads = [], cameraSamples = [];
global.onInstruction = cpu => {
  pc = cpu.r[1] << 16 | cpu.br[4];
  if (pc === 0x94bf) {
    const d = cpu.br[5];
    activeStream = word(d) | snes.ram[d + 2] << 16;
  }
  if (word(0x86) === 3 && pc === 0xcb11) {
    consumers.push({ frame, mapAddress: word(2), entry: word(word(2)),
      layerOffset: word(0xfe), dest: word(4), rowOffset: word(0x0a) });
  }
};
const write = snes.write;
snes.write = function(address, value, dma) {
  if (word(0x86) === 3 && address >= 0x7e9000 && address < 0x7ea000) {
    mapWriters.set(pc, (mapWriters.get(pc) || 0) + 1);
    if (address === 0x7e9000) mapLoads.push({ frame, pc: pc.toString(16),
      activeStream: activeStream?.toString(16), directPage: snes.cpu.br[5] });
  }
  return write.call(this, address, value, dma);
};
function serial(object) {
  return Object.fromEntries(Object.entries(object).filter(([, v]) =>
    ['number', 'boolean', 'string'].includes(typeof v) || Array.isArray(v)));
}
function run(count, pad = 0) {
  snes.joypad1State = pad;
  for (let i = 0; i < count; i++) {
    frame++; snes.runFrame(true);
    if (frame >= 3137) cameraSamples.push({ frame, foreground: snes.ppu.bgHoff[0], background: snes.ppu.bgHoff[1] });
  }
}
const snapshots = [];
function snap(name) {
  const dir = path.join(output, name);
  fs.mkdirSync(dir, { recursive: true });
  for (const [key, a] of Object.entries({ ram: snes.ram, vram: snes.ppu.vram, cgram: snes.ppu.cgram })) {
    fs.writeFileSync(path.join(dir, key + '.bin'), Buffer.from(a.buffer, a.byteOffset, a.byteLength));
  }
  fs.writeFileSync(path.join(dir, 'ppu.json'), JSON.stringify(serial(snes.ppu), null, 2) + '\n');
  const record = { name, frame, player: [word(0x20a), word(0x20e)],
    layerState: [0x1380, 0x13c0].map(base => Object.fromEntries(
      [0, 0x32, 0x3c].map(offset => [offset.toString(16), word(base + offset)]))),
    bgHoff: snes.ppu.bgHoff.slice(0, 2), bgVoff: snes.ppu.bgVoff.slice(0, 2) };
  snapshots.push(record);
  console.log(JSON.stringify(record));
}
// Same stage-entry intervention used by the previous checkpoint. Thereafter
// only controller input is changed; no player/camera/invulnerability writes.
run(1850); run(3, 8); run(180); run(3, 8);
snes.ram[0x86] = 3; snes.ram[0x87] = 0;
run(1101); snap('entry');
for (let i = 0; i < 5; i++) { run(60, 128 | 2); snap('right-' + (i + 1) * 60); }
fs.writeFileSync(path.join(output, 'trace.json'), JSON.stringify({
  romSha256, intervention: 'Stage ID $0086=3 during entry; then Right+Y controller input only.',
  snapshots, mapWriters: [...mapWriters].map(([pc, count]) => ({ pc: pc.toString(16), count })),
  mapLoads, cameraSamples, consumers
}, null, 2) + '\n');
