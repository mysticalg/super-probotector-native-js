"""Extract both original player metasprite directions from $05:B2AF."""
import argparse,json
from pathlib import Path
from PIL import Image
from build_assets import word,signed,tile,palette
from extract import ROOT,offset,EXPECTED
import hashlib

def build(rom,capture,assets):
    assert hashlib.sha256(rom).hexdigest()==EXPECTED
    pool=(capture/'ram.bin').read_bytes()[0x10000:0x20000]
    colors=palette(rom[0x40296:0x402b6]);atlas=Image.new('RGBA',(2048,4096));frames={}
    for fid in range(256):
        table=offset(0x05b2af)+fid*16;sources=[word(rom,table+i*2)for i in range(6)]
        for left in [False,True]:
            meta=word(rom,table+(14 if left else 12))
            if not 0x8000<=meta<=0xff00:continue
            pos=offset(0x060000|meta);n=rom[pos]
            if not 0<n<=20:continue
            image=Image.new('RGBA',(128,128));records=[];valid=True
            for j in range(n):
                dx,dy,lo,hi=rom[pos+1+j*4:pos+5+j*4];entry=lo|hi<<8;tnum=entry&511;size=16 if entry&0x2000 else 8
                if(tnum&15)>11 or tnum>=32:valid=False;break
                part=Image.new('RGBA',(size,size))
                for sy in range(size//8):
                    for sx in range(size//8):
                        t=tnum+sy*16+sx;off=sources[(t&15)//2]+(t//16)*512+(t&1)*32
                        if off+32>len(pool):valid=False;break
                        part.alpha_composite(tile(pool[off:off+32],0,colors),(sx*8,sy*8))
                if entry&0x4000:part=part.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
                if entry&0x8000:part=part.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
                image.alpha_composite(part,(64+signed(dx),64+signed(dy)));records.append({'x':signed(dx),'y':signed(dy),'tile':tnum,'size':size})
            if not valid:continue
            aid=fid+(256 if left else 0);atlas.alpha_composite(image,((aid%16)*128,(aid//16)*128))
            frames.setdefault(str(fid),{})['left'if left else 'right']={'metasprite':f'06:{meta:04X}','sources':sources,'parts':records}
    for frame in frames.values():frame.update(frame.get('right',{}))
    atlas.save(assets/'player-frames.png');(assets/'player-frames.json').write_text(json.dumps(frames))
    print('Extracted',len(frames),'player IDs with independent left/right metasprites')
    return frames

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--rom',required=True,type=Path);ap.add_argument('--capture',required=True,type=Path);a=ap.parse_args()
    build(a.rom.read_bytes(),a.capture,ROOT/'web/assets')
if __name__=='__main__':main()
