"""Decode the original BG2 tank hull/track states and check its captured map."""
import argparse,hashlib,json
from pathlib import Path
from PIL import Image
from extract import EXPECTED,ROOT,decompress
from build_assets import word,palette,draw_tile


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--rom',type=Path,required=True);ap.add_argument('--capture',type=Path,required=True)
    args=ap.parse_args();rom=args.rom.read_bytes()
    if len(rom)==0x100200:rom=rom[512:]
    if hashlib.sha256(rom).hexdigest()!=EXPECTED:raise ValueError('Wrong ROM')
    vram=(args.capture/'vram-9-0-0.bin').read_bytes();cgram=(args.capture/'cgram-9-0-0.bin').read_bytes()
    pool=decompress(rom,0x0ac13b)[0]
    tiles=b''.join(decompress(rom,p)[0]for p in [0x098000,0x09998e,0x09b32d,0x09cd49])
    colors=palette(cgram);pals=[colors[i:i+16]for i in range(0,128,16)]
    states={
      'healthy-0':[0xc880,0xc8a0,0xc8c0,0xc900,0xc920,0xc940],
      'healthy-1':[0xc880,0xc8a0,0xc8c0,0xc980,0xc9a0,0xc9c0],
      'damaged-0':[0xc860,0xc8e0,0xca80,0xc960,0xc9e0,0xca00],
      'damaged-1':[0xc860,0xc8e0,0xca80,0xca20,0xca40,0xca60]}
    atlas=Image.new('RGBA',(384,64));frames={}
    for n,(name,ids)in enumerate(states.items()):
        words=[]
        for y in range(8):
            row=[]
            for x in range(12):
                entry=word(pool,ids[(y//4)*3+x//4]-0xb000+(y%4)*8+(x%4)*2);row.append(entry)
                draw_tile(atlas,tiles,entry,n*96+x*8,y*8,pals)
                tile=entry&1023
                if tiles[tile*32:tile*32+32]!=vram[tile*32:tile*32+32]:raise ValueError('Captured tank pattern differs')
            words.append(row)
        if name=='healthy-0':
            captured=[[word(vram,(0x4e8c+y*32+x)*2)for x in range(12)]for y in range(8)]
            if captured!=words:raise ValueError('Captured tank BG2 map differs')
        frames[name]={'x':n*96,'y':0,'width':96,'height':64,'descriptors':ids,'tileWords':words}
    atlas.save(ROOT/'web/assets/stage1-vehicle.png')
    (ROOT/'web/assets/stage1-vehicle.json').write_text(json.dumps({'romSha256':EXPECTED,'vramSha256':hashlib.sha256(vram).hexdigest(),
      'cgramSha256':hashlib.sha256(cgram).hexdigest(),'source':'BG2 $4E8C, native capture type 9 at frame 5079; ROM descriptor pool $B000',
      'offset':[-8,-40],'frames':frames},indent=2)+'\n')
    print('Original tank states:',len(frames),'initial BG2 tile words checked:',96)


if __name__=='__main__':main()
