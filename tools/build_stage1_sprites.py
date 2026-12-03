"""Decode observed Stage 1 actors from original metasprites, VRAM and CGRAM."""
import argparse, hashlib, json
from pathlib import Path
from PIL import Image
from extract import EXPECTED, ROOT, offset
from build_assets import palette, tile, signed


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--rom', type=Path, required=True)
    ap.add_argument('--scout', type=Path, required=True)
    ap.add_argument('--object-data', type=Path)
    ap.add_argument('--extra-scout',type=Path,action='append',default=[])
    ap.add_argument('--extra-types',help='Comma-separated actor types admitted from extra surveys')
    a = ap.parse_args()
    rom = a.rom.read_bytes()
    if len(rom) == 0x100200: rom = rom[512:]
    if hashlib.sha256(rom).hexdigest() != EXPECTED: raise ValueError('Wrong ROM')
    survey = json.loads((a.scout / 'scout.json').read_text())
    for f in survey['art']:f['_captureRoot']=a.scout
    observed={(f['type'],f['meta'],f['attr'])for f in survey['art']}
    admitted=set(map(int,a.extra_types.split(',')))if a.extra_types else None
    for source in a.extra_scout:
        for frame in json.loads((source/'scout.json').read_text())['art']:
            if admitted is not None and frame['type']not in admitted:continue
            key=(frame['type'],frame['meta'],frame['attr'])
            if key in observed:continue
            observed.add(key);survey['art'].append({**frame,'_captureRoot':source})
    if a.object_data:
        extra=json.loads(a.object_data.read_text())
        additions=[]
        seen={(f['type'],f['meta'],f['attr']) for f in survey['art']}
        for variant in extra.get('variants',[]):
            key=(variant['type'],variant['meta'],variant['attr'])
            if key in seen:continue
            seen.add(key)
            frame=next(f for f in survey['art']if f['type']==variant['sourceType']and f['meta']>=0x8000)
            additions.append({**frame,**{k:variant[k]for k in ['type','meta','attr']},
                              'captureKey':'-'.join(str(frame[k])for k in ['type','meta','attr'])})
        for kind,metas in extra['metas'].items():
            samples=[f for f in survey['art'] if f['type']==int(kind) and f['meta']>=0x8000]
            if not samples:continue
            for pointer in metas:
                # Each palette and base addressing scheme is from a real
                # observed capture of this type. Only frame pointers expand.
                for attr in sorted(set(f['attr'] for f in samples)):
                    frame=next(f for f in samples if f['attr']==attr)
                    if (int(kind),pointer,attr) in seen:continue
                    additions.append({**frame,'meta':pointer,'captureKey':'-'.join(str(frame[k])for k in ['type','meta','attr'])})
        survey['art'].extend(additions)
    decoded = []
    for frame in survey['art']:
        if frame['meta'] < 0x8000: continue
        p = offset(0x060000 | frame['meta'])
        count = rom[p]
        if not 0 < count < 64: raise ValueError('Unexpected native metasprite length')
        key = '-'.join(str(frame[k]) for k in ['type', 'meta', 'attr'])
        capture_key=frame.get('captureKey',key)
        vram = (frame['_captureRoot'] / f'vram-{capture_key}.bin').read_bytes()
        cgram = (frame['_captureRoot'] / f'cgram-{capture_key}.bin').read_bytes()
        colors = palette(cgram)
        out = Image.new('RGBA', (128, 128))
        parts = []
        for i in reversed(range(count)):
            dx, dy, lo, hi = rom[p+1+i*4:p+5+i*4]
            raw = lo | hi << 8
            entry = raw | frame['attr']  # $00:EADF ORA $02,X
            size = 16 if raw & 0x2000 else 8
            base = 2 * (frame['ppu']['sprAdr1'] + (frame['ppu']['sprAdr2'] if entry & 256 else 0))
            pal = colors[128+((entry >> 9) & 7)*16:144+((entry >> 9) & 7)*16]
            part = Image.new('RGBA', (size, size))
            number = entry & 255
            for y in range(size // 8):
                for x in range(size // 8):
                    index = (number + x) % 16 + ((number // 16 + y) % 16) * 16
                    part.alpha_composite(tile(vram[base:], index, pal), (x * 8, y * 8))
            if entry & 0x4000: part = part.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            if entry & 0x8000: part = part.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
            out.alpha_composite(part, (64+signed(dx), 64+signed(dy)))
            parts.append({'x': signed(dx), 'y': signed(dy), 'entry': entry, 'size': size})
        if not out.getbbox(): continue
        decoded.append((key, frame, out, parts, hashlib.sha256(vram).hexdigest(), hashlib.sha256(cgram).hexdigest()))
    atlas = Image.new('RGBA', (1024, ((len(decoded) + 7) // 8) * 128))
    meta = {'romSha256': EXPECTED, 'frames': {}, 'types': {}}
    for i, (key, frame, image, parts, vsha, csha) in enumerate(decoded):
        x, y = i % 8 * 128, i // 8 * 128
        atlas.alpha_composite(image, (x, y))
        meta['frames'][key] = {'x': x, 'y': y, 'type': frame['type'], 'metasprite': f"06:{frame['meta']:04X}",
                               'attr': frame['attr'], 'parts': parts, 'firstObservedFrame': frame['frame'],
                               'vramSha256': vsha, 'cgramSha256': csha}
        meta['types'].setdefault(str(frame['type']), []).append(key)
    atlas.save(ROOT / 'web/assets/stage1-actors.png')
    (ROOT / 'web/assets/stage1-actors.json').write_text(json.dumps(meta, indent=2) + '\n')
    print('Original actor frames:', len(decoded), 'types:', list(meta['types']))


if __name__ == '__main__': main()
