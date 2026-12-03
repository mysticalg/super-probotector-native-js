"""Decode the original title's raster Mode 7 logo and 2bpp menu layer."""
import argparse,hashlib,json,struct
from pathlib import Path
from PIL import Image
from build_assets import word,tile
from extract import ROOT


def build(capture,output):
    output.parent.mkdir(parents=True,exist_ok=True)
    p=json.loads((capture/'ppu.json').read_text());v=(capture/'vram.bin').read_bytes();c=(capture/'cgram.bin').read_bytes()
    scale=p['brightnessMults'][p['brightness']]
    colors=[(int((w&31)*scale),int(((w>>5)&31)*scale),int(((w>>10)&31)*scale),255)for w in struct.unpack('<256H',c)]
    out=Image.new('RGBA',(256,224),colors[0]);cached={};logo_mask=set()
    # The ready title uses an identity Mode 7 logo above the menu's raster split.
    assert p['mode']!=7 or p['mode7A']==256 and p['mode7D']==256 and p['mode7B']==0 and p['mode7C']==0
    for y in range(128 if p['mode']==7 else 0):
        for x in range(256):
            number=v[(y//8*128+x//8)*2];index=v[(number*64+(y%8)*8+x%8)*2+1]
            if index:out.putpixel((x,y),colors[index]);logo_mask.add((x,y))
    for y in range(128 if p['mode']==7 else 0,224):
        for x in range(256):
            yy=(y+1+p['bgVoff'][2])&255;xx=(x+p['bgHoff'][2])&255
            entry=word(v,p['tilemapAdr'][2]*2+(yy//8*32+xx//8)*2);pal=(entry>>10)&7;key=(entry&1023,pal)
            if key not in cached:cached[key]=tile(v[p['tileAdr'][2]*2:],entry&1023,colors[pal*4:pal*4+4],2)
            px=7-xx%8 if entry&0x4000 else xx%8;py=7-yy%8 if entry&0x8000 else yy%8;color=cached[key].getpixel((px,py))
            if color[3]:out.putpixel((x,y),color)
    oam=(capture/'oam.bin').read_bytes();high=(capture/'highOam.bin').read_bytes()
    for i in reversed(range(128)):
        x,y,lo,hi=oam[i*4:i*4+4];flags=(high[i//4]>>((i%4)*2))&3;x+=256 if flags&1 else 0
        if x>=256:x-=512
        size=p['spriteSizes'][p['objSize']+(8 if flags&2 else 0)]*8
        if x>=256 or x+size<=0 or y>=224:continue
        entry=lo|(hi<<8);base=(p['sprAdr1']+(p['sprAdr2']if entry&256 else 0))*2
        pal=colors[128+((entry>>9)&7)*16:144+((entry>>9)&7)*16];part=Image.new('RGBA',(size,size))
        for ty in range(size//8):
            for tx in range(size//8):
                number=((lo&15)+tx)%16+((((lo>>4)+ty)%16)*16)
                part.alpha_composite(tile(v[base:],number,pal),(tx*8,ty*8))
        if entry&0x4000:part=part.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        if entry&0x8000:part=part.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        if not(entry&0x3000):
            for py in range(size):
                for px in range(size):
                    if(x+px,y+py)in logo_mask:part.putpixel((px,py),(0,0,0,0))
        out.alpha_composite(part,(x,y))
    if p['mode']!=7:
        font=Image.new('RGBA',(128,128))
        for pal in range(2):
            for number in range(128):font.alpha_composite(tile(v[p['tileAdr'][2]*2:],number,colors[pal*4:pal*4+4],2),((number%16)*8,(number//16)*8+pal*64))
        font.save(output.with_name('title-font.png'))
    output.parent.mkdir(parents=True,exist_ok=True);out.save(output)
    if (capture/'screen.rgba').exists():
        expected=Image.frombytes('RGBA',(512,480),(capture/'screen.rgba').read_bytes()).crop((0,16,512,464)).resize((256,224),Image.Resampling.NEAREST)
        different=sum(a!=b for a,b in zip(out.getdata(),expected.getdata()));print('Native title pixel differences:',different)
        if different:expected.save(output.with_name('title-expected.png'))
        assert different==0, f'Native title decoding differs at {different} pixels'
    print('Title source VRAM:',hashlib.sha256(v).hexdigest(),'CGRAM:',hashlib.sha256(c).hexdigest())


def main():
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--capture',type=Path,required=True);ap.add_argument('--output',type=Path,required=True)
    a=ap.parse_args();build(a.capture,a.output)
if __name__=='__main__':main()
