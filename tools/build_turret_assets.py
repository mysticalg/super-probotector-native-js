"""Extract original Stage 1 turret, wall and barricade background updates."""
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
    specs=[(p,1,2,False)for p in [*range(0xb057,0xb068,4),0xafdf]]
    specs.extend((p,1,1,True)for p in [0x7480,0x7560,0x7600,0x74a0,0x75e0,0x7620])
    specs.extend((0xb0b1+n*30+part,3,1 if part==24 else 2,False)for n in range(7)for part in [0,12,24])
    atlas=Image.new('RGBA',(1024,((len(specs)+7)//8)*160));high=Image.new('RGBA',atlas.size);frames={}
    for i,(pointer,cols,rows,direct)in enumerate(specs):
        ids=[pointer]if direct else [word(rom,offset(0x050000|pointer)+j*2)for j in range(cols*rows)]
        origin_x,origin_y=(i%8)*128,(i//8)*160
        words=[]
        for y in range(rows*4):
            row=[]
            for x in range(cols*4):
                descriptor=ids[(y//4)*cols+x//4]
                entry=word(pool,descriptor-0x5000+(y%4)*8+(x%4)*2);row.append(entry)
                draw_tile(atlas,tiles,entry,origin_x+x*8,origin_y+y*8,pals)
                if entry&0x2000:draw_tile(high,tiles,entry,origin_x+x*8,origin_y+y*8,pals)
            words.append(row)
        frames[str(pointer)]={'x':origin_x,'y':origin_y,'width':cols*32,'height':rows*32,'descriptors':ids,'tileWords':words}
    atlas.save(ROOT/'web/assets/stage1-turrets.png')
    high.save(ROOT/'web/assets/stage1-turrets-high.png')
    (ROOT/'web/assets/stage1-turrets.json').write_text(json.dumps({'romSha256':EXPECTED,'frames':frames},indent=2)+'\n')
    print('Original background object frames:',len(frames))


if __name__=='__main__':main()
