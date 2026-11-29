"""Decode Stage 3 strips and check them against independently captured PPU maps.

Input is capture_stage3.cjs's local output. No emulator or ROM is shipped with
the browser. The comparison covers background pixels below the BG3 HUD only.
"""
import argparse
from functools import lru_cache
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageChops
from build_assets import palette, tile, word
from extract import EXPECTED, ROOT, decompress


def sha(data):
    return hashlib.sha256(data).hexdigest()


def load(capture):
    return (json.loads((capture / 'ppu.json').read_text()),
            (capture / 'ram.bin').read_bytes(),
            (capture / 'vram.bin').read_bytes(),
            (capture / 'cgram.bin').read_bytes())


def strips(ram, vram, cgram, pages):
    """$00:CB11: page-major 8x8 grid of 32px descriptors, including flips."""
    colors = palette(cgram)
    pals = [colors[i:i + 16] for i in range(0, 128, 16)]
    result = {}

    @lru_cache(None)
    def graphic(entry):
        image = tile(vram[:0x8000], entry & 1023, pals[(entry >> 10) & 7])
        if entry & 0x4000:
            image = image.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        if entry & 0x8000:
            image = image.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        return image

    for layer, map_base, meta_base in [('foreground', 0x9000, 0x5000), ('background', 0xf000, 0xb000)]:
        images = [Image.new('RGBA', (pages[layer] * 256, 256)) for _ in range(2)]
        for page in range(pages[layer]):
            for row in range(8):
                for col in range(8):
                    entry = word(ram, map_base + page * 128 + row * 16 + col * 2)
                    flip = entry & 0xc000
                    base = meta_base + (entry & 0x3fff)
                    if base + 32 > meta_base + 8192:
                        raise ValueError('Descriptor outside verified pool')
                    for y in range(4):
                        for x in range(4):
                            sx = 3 - x if flip & 0x4000 else x
                            sy = 3 - y if flip & 0x8000 else y
                            t = word(ram, base + sy * 8 + sx * 2) ^ flip
                            images[(t >> 13) & 1].alpha_composite(
                                graphic(t), (page * 256 + col * 32 + x * 8, row * 32 + y * 8))
        for priority, image in enumerate(images):
            result[f'{layer}-{priority}'] = image
    return result


def viewport(images, x, bx, backdrop):
    out = Image.new('RGBA', (256, 224), tuple(backdrop))
    for priority in (0, 1):
        for layer, scroll in [('background', bx), ('foreground', x)]:
            source = images[f'{layer}-{priority}']
            if layer == 'background':
                # BG2 has a 32-column tilemap at this point: its right edge
                # wraps into the same page, not the next decoded map page.
                scroll %= 256
                out.alpha_composite(source.crop((scroll, 0, 256, 224)))
                if scroll:
                    out.alpha_composite(source.crop((0, 0, scroll, 224)), (256 - scroll, 0))
            else:
                out.alpha_composite(source.crop((scroll, 0, scroll + 256, 224)))
    return out


def ppu_background(ppu, vram, cgram):
    """Separate path: render live VRAM tilemaps, never the metatile strips."""
    colors = palette(cgram)
    pals = [colors[i:i + 16] for i in range(0, 128, 16)]
    out = Image.new('RGBA', (256, 224), colors[0])

    @lru_cache(None)
    def graphic(layer, entry):
        return tile(vram[ppu['tileAdr'][layer] * 2:], entry & 1023, pals[(entry >> 10) & 7])

    for priority in (0, 1):
        for layer in (1, 0):
            if not ppu['mainScreenEnabled'][layer]:
                continue
            for y in range(224):
                yy = (y + 1 + ppu['bgVoff'][layer]) & 255
                for x in range(256):
                    xx = (x + ppu['bgHoff'][layer]) & 511
                    at = ppu['tilemapAdr'][layer] * 2 + ((yy // 8) * 32 + (xx // 8) % 32) * 2
                    if ppu['tilemapWider'][layer]:
                        at += (xx // 256) * 2048
                    entry = word(vram, at & 65535)
                    if ((entry >> 13) & 1) != priority:
                        continue
                    px = 7 - xx % 8 if entry & 0x4000 else xx % 8
                    py = 7 - yy % 8 if entry & 0x8000 else yy % 8
                    color = graphic(layer, entry).getpixel((px, py))
                    if color[3]:
                        out.putpixel((x, y), color)
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--captures', required=True, type=Path)
    parser.add_argument('--rom', required=True, type=Path)
    parser.add_argument('--output', type=Path, default=ROOT / 'web/assets')
    parser.add_argument('--report', type=Path, default=ROOT / 'reverse-engineering/stage3-scroll-checks.json')
    args = parser.parse_args()
    trace = json.loads((args.captures / 'trace.json').read_text())
    if trace['romSha256'] != EXPECTED:
        raise ValueError('Wrong capture ROM revision')
    # Repeated post-death captures from exploratory runs do not extend coverage.
    snapshots = trace['snapshots'][:6]
    max_x = max(s['bgHoff'][0] for s in snapshots)
    max_bx = max(s['bgHoff'][1] for s in snapshots)
    pages = {'foreground': (max_x + 511) // 256, 'background': 1}
    ppu, ram, vram, cgram = load(args.captures / snapshots[0]['name'])
    rom = args.rom.read_bytes()
    if len(rom) == 0x100200:
        rom = rom[512:]
    if sha(rom) != EXPECTED:
        raise ValueError('Wrong ROM revision')
    stream_checks = []
    for address, destination, memory in [
        (0x0ef59e, 0x9000, ram), (0x0da5e5, 0xf000, ram),
        (0x0d8cc4, 0x5000, ram), (0x0d8000, 0xb000, ram),
        (0x0c8000, 0, vram), (0x0c98a2, 0x2000, vram),
        (0x0cafbf, 0x4000, vram), (0x0cc65e, 0x6000, vram)
    ]:
        decoded, compressed_size = decompress(rom, address)
        if decoded != memory[destination:destination + len(decoded)]:
            raise ValueError(f'ROM stream {address:06X} differs from entry capture')
        stream_checks.append({'rom': f'{address:06X}', 'destination': f'{destination:04X}',
                              'memory': 'WRAM' if memory is ram else 'VRAM',
                              'compressedBytes': compressed_size, 'verifiedBytes': len(decoded),
                              'sha256': sha(decoded)})
    images = strips(ram, vram, cgram, pages)
    atlases = {name: Image.new('RGBA', (image.width, 256 * len(snapshots))) for name, image in images.items()}
    checks = []
    for index, sample in enumerate(snapshots):
        state, current_ram, current_vram, current_cgram = load(args.captures / sample['name'])
        x, bx = state['bgHoff'][:2]
        if state['bgVoff'][:2] != [65535, 65535]:
            raise ValueError('Vertical progression is not covered')
        if state['tilemapWider'][1]:
            raise ValueError('BG2 wrapping changed beyond the covered segment')
        # Geometry comes only from entry WRAM. Animated tile pixels come from
        # each sample's VRAM: this verifies layout, not animation timing.
        sample_images = strips(ram, current_vram, current_cgram, pages)
        for name, image in sample_images.items():
            atlases[name].alpha_composite(image, (0, index * 256))
        native = viewport(sample_images, x, bx, palette(current_cgram)[0])
        reference = ppu_background(state, current_vram, current_cgram)
        diff = ImageChops.difference(native, reference).convert('RGB')
        mismatches = sum(pixel != (0, 0, 0) for pixel in diff.crop((0, 24, 256, 224)).get_flattened_data())
        checks.append({'capture': sample['name'], 'frame': sample['frame'],
                       'foregroundX': x, 'backgroundX': bx, 'stripY': index * 256, 'comparedPixels': 256 * 200,
                       'mismatchedPixels': mismatches,
                       'vramSha256': sha(current_vram), 'cgramSha256': sha(current_cgram)})
        native.save(args.captures / sample['name'] / 'decoded.png')
        reference.save(args.captures / sample['name'] / 'background.png')
        diff.save(args.captures / sample['name'] / 'difference.png')
        print(sample['name'], x, bx, 'mismatched pixels:', mismatches, flush=True)
    consumers = trace['consumers']
    for read in consumers:
        if word(ram, read['mapAddress']) != read['entry']:
            raise ValueError('Map changed during captured traversal')
    cameras = trace['cameraSamples']
    parallax_errors = [c for c in cameras if c['background'] != c['foreground'] // 8]
    report = {
        'romSha256': EXPECTED, 'intervention': trace['intervention'],
        'reference': 'Live PPU BG1/BG2 VRAM tilemaps; per-snapshot animated tile graphics. No sprites, BG3 HUD, color math or hardware capture.',
        'comparisonArea': [0, 24, 256, 224], 'checks': checks,
        'cameraSampleCount': len(cameras), 'parallaxFormula': 'backgroundX = floor(foregroundX / 8)',
        'parallaxExceptions': parallax_errors, 'consumerReadCount': len(consumers),
        'mapLoads': trace['mapLoads'], 'streamChecks': stream_checks,
        'entryInputs': {name: sha(data) for name, data in [('ram', ram), ('vram', vram), ('cgram', cgram)]},
        'verifiedScrollRange': [0, max_x], 'pageCounts': pages, 'backgroundWrapPixels': 256,
        'limitations': 'Six sampled viewports in the opening segment. Animation phases are captured, not sequenced. No collision, actors, camera admission, later page order, or gameplay parity.'
    }
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, indent=2) + '\n')
    if any(c['mismatchedPixels'] for c in checks) or parallax_errors:
        raise SystemExit('Comparison failed; assets were not replaced. See report and local differences.')
    args.output.mkdir(parents=True, exist_ok=True)
    for name, image in atlases.items():
        image.save(args.output / f'stage3-{name}.png')
    config = {'backdrop': palette(cgram)[0], 'maxScroll': max_x,
              'backgroundDivisor': 8, 'checks': checks, 'comparisonArea': report['comparisonArea']}
    (args.output / 'stage3-scroll.json').write_text(json.dumps(config, indent=2) + '\n')


if __name__ == '__main__':
    main()
