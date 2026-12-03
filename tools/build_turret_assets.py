"""Extract original two-block turret and wall-ambush background updates."""
import argparse, hashlib, json
from pathlib import Path
from PIL import Image
from extract import EXPECTED, ROOT, offset, decompress
from build_assets import word, palette, draw_tile


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--rom',type=Path,required=True)
    args=ap.parse_args();rom=args.rom.read_bytes()
    if len(rom)==0x100200:rom=rom[512:]
    if hashlib.sha256(rom).hexdigest()!=EXPECTED:raise ValueError('Wrong ROM')
    pool=decompress(rom,0x0ab064)[0]+decompress(rom,0x0acdbc)[0]
    tiles=b''.join(decompress(rom,p)[0]for p in [0x098000,0x09998e,0x09b32d,0x09cd49])
    colors=palette(b''.join(rom[o:o+32]for o in [0x400ac,0x400cc,0x40192,0x401b2,0x401d2,0x401f2,0x40212,0x40232]))
    pals=[colors[i:i+16]for i in range(0,128,16)]
    pointers=[*range(0xb057,0xb068,4),0xafdf]
    atlas=Image.new('RGBA',(32*len(pointers),64));frames={}
    for i,pointer in enumerate(pointers):
        ids=[word(rom,offset(0x050000|pointer)+j*2)for j in range(2)]
        words=[]
        for y in range(8):
            row=[]
            descriptor=ids[y//4]
            for x in range(4):
                entry=word(pool,descriptor-0x5000+(y%4)*8+x*2);row.append(entry)
                draw_tile(atlas,tiles,entry,i*32+x*8,y*8,pals)
            words.append(row)
        frames[str(pointer)]={'x':i*32,'y':0,'width':32,'height':64,'descriptors':ids,'tileWords':words}
    atlas.save(ROOT/'web/assets/stage1-turrets.png')
    (ROOT/'web/assets/stage1-turrets.json').write_text(json.dumps({'romSha256':EXPECTED,'frames':frames},indent=2)+'\n')
    print('Original turret background frames:',len(frames))


if __name__=='__main__':main()
