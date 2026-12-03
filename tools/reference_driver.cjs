// Offline ROM research helper. Never imported by web/.
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const crypto = require('node:crypto');
function createReference({ rom: romPath, snesjs }) {
  let rom = fs.readFileSync(romPath);
  if (rom.length === 0x100200) rom = rom.subarray(512);
  const sha256 = crypto.createHash('sha256').update(rom).digest('hex');
  if (sha256 !== '2b1ca521975c3010650fd2055be8c6b964ea4eff765ad03198ac71995285fee7') throw Error('Wrong ROM');
  global.clearArray = a => a.fill(0); global.log = () => {};
  for (const [name, width] of [['Byte', 2], ['Word', 4], ['Long', 6]]) global[`get${name}Rep`] = n => n.toString(16).padStart(width, '0');
  let instruction = () => {};
  global.onInstruction = cpu => instruction(cpu);
  for (const name of ['cart', 'dsp', 'spc', 'apu', 'pipu', 'cpu', 'snes']) {
    let source = fs.readFileSync(path.join(snesjs, 'snes', name + '.js'), 'utf8');
    if (name === 'cpu') {
      const needle = 'let instr = this.mem.read((this.r[K] << 16) | this.br[PC]++);';
      if (!source.includes(needle)) throw Error('Unsupported CPU hook');
      source = source.replace(needle, 'globalThis.onInstruction(this);\n' + needle);
    }
    vm.runInThisContext(source, { filename: name + '.js' });
  }
  vm.runInThisContext(fs.readFileSync(path.join(snesjs, 'js/trace.js'), 'utf8'));
  const snes = new Snes(); snes.loadRom(new Uint8Array(rom), false); snes.reset(true);
  let frame = 0;
  const objects = { snes, cpu: snes.cpu, ppu: snes.ppu, apu: snes.apu, spc: snes.apu.spc, dsp: snes.apu.dsp, cart: snes.cart };
  function save() {
    const state = { frame, objects: {} };
    for (const [name, object] of Object.entries(objects)) {
      state.objects[name] = {};
      for (const [key, value] of Object.entries(object)) {
        if (ArrayBuffer.isView(value)) state.objects[name][key] = value.slice();
        else if (Array.isArray(value) && value.every(v => ['number', 'boolean', 'string'].includes(typeof v))) state.objects[name][key] = value.slice();
        else if (['number', 'boolean', 'string'].includes(typeof value)) state.objects[name][key] = value;
      }
    }
    return state;
  }
  function restore(state) {
    frame = state.frame;
    for (const [name, fields] of Object.entries(state.objects)) for (const [key, value] of Object.entries(fields)) {
      if (ArrayBuffer.isView(objects[name][key])) objects[name][key].set(value);
      else objects[name][key] = structuredClone(value);
    }
  }
  const word = address => snes.ram[address] | snes.ram[address + 1] << 8;
  return { snes, rom, sha256, word, save, restore,
    get frame() { return frame; }, get pc() { return snes.cpu.r[1] << 16 | snes.cpu.br[4]; },
    hook(callback) { instruction = callback; },
    disassembly() { return getDisassembly(snes.cpu).trim(); },
    run(count, pad = 0, callback = null) {
      snes.joypad1State = pad;
      for (let i = 0; i < count; i++) { frame++; snes.runFrame(true); callback?.(); }
    },
    renderFrame(pad=0) { snes.joypad1State=pad;frame++;snes.runFrame(false); },
    enter(stage = 1) {
      this.run(1850); this.run(3, 8); this.run(180); this.run(3, 8);
      snes.ram[0x86] = stage; snes.ram[0x87] = 0; this.run(1101);
    }
  };
}
module.exports = { createReference };
