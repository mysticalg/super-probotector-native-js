"""Build original Stage 1 terrain and encounter inventory from the European ROM."""
from pathlib import Path
import argparse, hashlib, json
from extract import decompress, EXPECTED, ROOT, offset
from build_assets import word


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--rom', type=Path, required=True)
    ap.add_argument('--entry-ram', type=Path, required=True)
    ap.add_argument('--dispatch', type=Path, required=True)
    a = ap.parse_args()
    rom = a.rom.read_bytes()
    if len(rom) == 0x100200: rom = rom[512:]
    if hashlib.sha256(rom).hexdigest() != EXPECTED: raise ValueError('Wrong ROM')
    ram = a.entry_ram.read_bytes()
    maps = decompress(rom, 0x0ad871)[0]
    metas = decompress(rom, 0x0ab064)[0] + decompress(rom, 0x0acdbc)[0]
    if metas != ram[0x5000:0x5000+len(metas)]: raise ValueError('Foreground descriptor pool mismatch')
    if maps != ram[0x9000:0x9000+len(maps)]: raise ValueError('Entry map mismatch')
    thresholds = [word(ram, at) for at in range(0xc8, 0xe0, 2)]
    classes = [0, 0x2002, 4, 0x4008, 0x4010, 0x6020, 0x6040, 0x6080, 0x6100, 0x1200, 0x5400, 0x5800, 0xa000]
    width = len(maps) // 128 * 256
    terrain = []
    for y in range(0, 256, 8):
        for x in range(0, width, 8):
            e = word(maps, (x // 256) * 128 + (y // 32) * 16 + ((x % 256) // 32) * 2)
            flip = e & 0xc000
            tx = 3 - x // 8 % 4 if flip & 0x4000 else x // 8 % 4
            ty = 3 - y // 8 % 4 if flip & 0x8000 else y // 8 % 4
            tile = word(metas, (e & 0x3fff) + ty * 8 + tx * 2) ^ flip
            i = next((i for i, threshold in enumerate(thresholds) if tile & 1023 < threshold), 12)
            value = classes[i]
            if i in [3, 4, 5, 6, 7, 8, 10, 11] and tile & 0x4000: value ^= 1
            terrain.append(value)
    compared = 0
    for y in range(0, 224, 8):
        for x in range(0, 264, 8):
            expected = word(ram, 0x4000 + (x // 256) * 2048 + (y // 8) * 64 + (x // 8 % 32) * 2)
            if terrain[(y // 8) * (width // 8) + x // 8] != expected: raise ValueError('Terrain buffer mismatch')
            compared += 1
    dispatch = json.loads(a.dispatch.read_text())
    corrections = {
        '8488': [0, None], '846a': [2, '9204'], '8472': [0x8002, None],
        '8478': [0x10, '9446'], '8480': [8, '932b'], '848b': [8, '9279'],
        '8493': [8, '92d4'], '849b': [0x10, '938e'], '84a3': [0x10, '93e3'],
        '95d1': [0, None], '95d4': [0x8011, '947a'], '95dc': [0x8011, '93bb'],
        '95e4': [2, '9204'], '95ec': [0x8002, '9204'],
        '95f4': [0x8008, '92a9'], '95fc': [0x8008, '9306'], '9604': [0x8008, '935f'],
        '960c': [8, '92a9'], '9614': [8, '9306'], '961c': [0x8010, '93bb'],
        '9624': [0x10, '93bb'], '962c': [0x8010, '941b'], '9634': [0x10, '941b']
    }
    directory = word(rom, offset(0x059495))
    page_count = (word(rom, offset(0x050000 | directory)) - directory) // 2
    events = []
    for page in range(page_count):
        pointer = word(rom, offset(0x050000 | directory + page * 2))
        for n in range(100):
            record = rom[offset(0x050000 | pointer) + n * 10:offset(0x050000 | pointer) + n * 10 + 10]
            if record[0] == 255: break
            events.append({'page': page, 'trigger': page * 256 + record[0], 'type': record[1],
                           'slotEnd': record[2] * 16, 'slotStart': record[3] * 16,
                           'spawnX': int.from_bytes(record[4:6], 'little', signed=True),
                           'spawnY': word(record, 6), 'parameter': word(record, 8), 'rom': f'05:{pointer+n*10:04X}'})
    data = {'romSha256': EXPECTED, 'width': width, 'thresholds': thresholds, 'terrain': terrain,
            'dispatch': dispatch, 'corrections': {key: {'flag': v[0], 'routine': v[1]} for key, v in corrections.items()},
            'events': events}
    (ROOT / 'web/assets/stage1-terrain.json').write_text(json.dumps(data, separators=(',', ':')) + '\n')
    report = {'romSha256': EXPECTED, 'comparedTerrainCells': compared, 'mapWidth': width,
              'eventPageCount': page_count, 'events': events,
              'requiredTypes': sorted(set(e['type'] for e in events)),
              'limitations': 'Event types include controllers; native behavior and identity must be established individually.'}
    (ROOT / 'reverse-engineering/stage1-inventory.json').write_text(json.dumps(report, indent=2) + '\n')
    print('Verified terrain cells:', compared, 'event records:', len(events), 'types:', report['requiredTypes'])


if __name__ == '__main__': main()
