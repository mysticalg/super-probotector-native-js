"""Extract the European weapon vectors, sprite tables and original shot art."""
import argparse, hashlib, json
from pathlib import Path
from PIL import Image
from extract import EXPECTED, ROOT, offset
from build_assets import palette, tile, word, signed


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--rom', required=True, type=Path)
    ap.add_argument('--captures', required=True, type=Path)
    args = ap.parse_args()
    rom = args.rom.read_bytes()
    if len(rom) == 0x100200: rom = rom[512:]
    if hashlib.sha256(rom).hexdigest() != EXPECTED: raise ValueError('Wrong ROM')
    trace = json.loads((args.captures / 'trace.json').read_text())
    if trace['romSha256'] != EXPECTED: raise ValueError('Wrong capture')
    def words(address, count): return [word(rom, offset(address)+i*2) for i in range(count)]
    def signed_words(address, count): return [n-65536 if n & 32768 else n for n in words(address, count)]
    first = trace['sprites'][0]
    vram = (args.captures / f"vram-{first['key']}.bin").read_bytes()
    cgram = (args.captures / f"cgram-{first['key']}.bin").read_bytes()
    colors = palette(cgram)
    data = {'romSha256': EXPECTED, 'names': ['Machine gun', 'Spread', 'Crusher', 'Homing', 'Flame', 'Laser'],
            'cadence': words(0x05a021, 6), 'velocity': [], 'tables': {}, 'sprites': {}, 'pickups': {}}
    data['muzzles'] = {name: values[0] for name, values in trace.get('muzzles', {}).items() if values}
    for i in range(64):
        x = signed_words(0x058d93+i*2, 1)[0] + words(0x058e33+i*2, 1)[0]/65536
        y = signed_words(0x058d73+i*2, 1)[0] + words(0x058e13+i*2, 1)[0]/65536
        data['velocity'].append([x, y])
    for address in [0xa02d, 0xa03d, 0xa04d, 0xa05d, 0xa06d, 0xa07d, 0xa08d, 0xa09d, 0xa09f, 0xa0a7, 0xa0b7, 0xa0c7]:
        data['tables'][f'{address:04X}'] = words(0x050000 | address, 8)
    data['flameX'] = signed_words(0x058f33, 256)
    data['flameY'] = signed_words(0x058eb3, 256)
    entries = {p['words'][1] for weapon in trace['weapons'] for frame in weapon['frames'] for p in frame['projectiles'] if p['words'][1]}
    for address in ['A02D', 'A07D', 'A08D', 'A09D', 'A09F', 'A0A7', 'A0B7', 'A0C7']:
        entries.update(data['tables'][address])
    entries.update([0x3348,0x3e0c, 0x3e1c, 0x3f0e, 0x3f82, 0x3f84, *range(0x3f62, 0x3f6c, 2)])
    entries = {e ^ flip for e in entries if e >= 0x2000 for flip in (0, 0x4000)}
    images = []
    for entry in sorted(entries):
        size = 16 if entry & 256 else 8
        # Projectile render $00:E23D consumes bit 8 as its size flag and
        # removes it before the OAM write; it is not the sprite tile bank.
        image = Image.new('RGBA', (size, size))
        pal = colors[128+((entry >> 9) & 7)*16:144+((entry >> 9) & 7)*16]
        base = first['ppu']['sprAdr1'] * 2
        for y in range(size//8):
            for x in range(size//8):
                number = ((entry & 255) + y * 16 + x) & 255
                image.alpha_composite(tile(vram[base:], number, pal), (x*8, y*8))
        if entry & 0x4000: image = image.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        if entry & 0x8000: image = image.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        index = len(images)
        data['sprites'][str(entry)] = {'x': index % 16 * 32, 'y': index // 16 * 32, 'size': size}
        images.append(image)
    atlas = Image.new('RGBA', (512, (len(images)+15)//16*32))
    for index, image in enumerate(images): atlas.alpha_composite(image, (index%16*32, index//16*32))
    atlas.save(ROOT/'web/assets/weapon-sprites.png')
    # Original capsule letters/icons at the carrier's pickup table $05:B18F.
    pickup_atlas = Image.new('RGBA', (8*64, 64))
    for kind in range(1, 8):
        pointer = words(0x05b18f+kind*2, 1)[0]
        pos = offset(0x060000 | pointer)
        image = Image.new('RGBA', (64, 64))
        attr = 0x3000 if kind == 6 else 0x3e00
        # Earlier OAM entries cover later entries. Draw back to front so the
        # letter tiles remain above the overlapping wing emblem.
        for n in reversed(range(rom[pos])):
            dx, dy, lo, hi = rom[pos+1+n*4:pos+5+n*4]
            raw = lo | hi << 8
            entry = raw | attr
            size = 16 if raw & 0x2000 else 8
            part = Image.new('RGBA', (size, size))
            base = 2 * (first['ppu']['sprAdr1'] + (first['ppu']['sprAdr2'] if entry & 256 else 0))
            pal = colors[128+((entry >> 9) & 7)*16:144+((entry >> 9) & 7)*16]
            for y in range(size//8):
                for x in range(size//8): part.alpha_composite(tile(vram[base:], ((entry & 255)+y*16+x)&255, pal), (x*8,y*8))
            if entry & 0x4000: part = part.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            if entry & 0x8000: part = part.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
            image.alpha_composite(part, (32+signed(dx),32+signed(dy)))
        pickup_atlas.alpha_composite(image, (kind*64,0))
        data['pickups'][str(kind)] = {'metasprite': f'06:{pointer:04X}', 'x': kind*64, 'y': 0, 'attr': attr}
    pickup_atlas.save(ROOT/'web/assets/weapon-pickups.png')
    (ROOT/'web/assets/weapon-native.json').write_text(json.dumps(data, separators=(',', ':'))+'\n')
    print('Original weapon sprite variants:', len(images), 'pickup icons:', len(data['pickups']))


if __name__ == '__main__': main()
