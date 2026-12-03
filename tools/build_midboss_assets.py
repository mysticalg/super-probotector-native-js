"""Decode native machine/entrance tile commands and validate captured tilemaps."""
import argparse,hashlib,json
from pathlib import Path
from PIL import Image
from extract import ROOT,EXPECTED,offset,decompress
from build_assets import word,palette,draw_tile


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--rom',type=Path,required=True);ap.add_argument('--captures',type=Path,required=True)
    ap.add_argument('--reference',type=Path,required=True);ap.add_argument('--extra-reference',type=Path,action='append',default=[]);args=ap.parse_args()
    rom=args.rom.read_bytes()
    if len(rom)==0x100200:rom=rom[512:]
    if hashlib.sha256(rom).hexdigest()!=EXPECTED:raise ValueError('Wrong ROM')
    ref=json.loads(args.reference.read_text());cap=args.captures
    base=(cap/'midboss-cycle-1-vram.bin').read_bytes();cg=(cap/'midboss-cycle-1-cgram.bin').read_bytes()
    colors=palette(cg);pals=[colors[i:i+16]for i in range(0,128,16)]
    tiles=b''.join(decompress(rom,p)[0]for p in [0x098000,0x09998e,0x09b32d,0x09cd49])
    pools={1:decompress(rom,0x0ab064)[0]+decompress(rom,0x0acdbc)[0],2:decompress(rom,0x0ac13b)[0]}
    def key(c):return f"{1 if c['address']<0x4800 else 2}-{c.get('pointer',c.get('direct'))}-{c.get('columns',1)}-{c.get('count',8)}"
    refs=[ref]+[json.loads(p.read_text())for p in args.extra_reference]
    specs={key(c):c for document in refs for s in document['scenes']for c in s['patches']}
    atlas=Image.new('RGBA',(1024,((len(specs)+7)//8)*128));high=Image.new('RGBA',atlas.size);frames={}
    for i,(k,c)in enumerate(specs.items()):
        bg=1 if c['address']<0x4800 else 2;cols=c.get('columns',1);count=min(8,c.get('count',8)//8)
        ids=[c['direct']]if 'direct'in c else [word(rom,offset(0x050000|c['pointer'])+j*2)for j in range(count)]
        rows=(len(ids)+cols-1)//cols;x0=i%8*128;y0=i//8*128;words=[]
        for y in range(rows*4):
            row=[]
            for x in range(cols*4):
                desc=ids[y//4*cols+x//4];entry=word(pools[bg],desc-(0x5000 if bg==1 else 0xb000)+(y%4)*8+x%4*2)
                row.append(entry);draw_tile(atlas,tiles,entry,x0+x*8,y0+y*8,pals)
                if entry&0x2000:draw_tile(high,tiles,entry,x0+x*8,y0+y*8,pals)
                tile=entry&1023
                if tiles[tile*32:tile*32+32]!=base[tile*32:tile*32+32]:raise ValueError('Native background pattern differs')
            words.append(row)
        frames[k]={'x':x0,'y':y0,'width':cols*32,'height':rows*32,'tileWords':words,'descriptors':ids}
    atlas.save(ROOT/'web/assets/stage1-machine.png')
    high.save(ROOT/'web/assets/stage1-machine-high.png')
    bg=Image.new('RGBA',(512,256));bg_high=Image.new('RGBA',bg.size)
    initial=[word(base,0x4800*2+i*2)for i in range(2048)]
    for i,entry in enumerate(initial):
        x=(i%32+(32 if i>=1024 else 0))*8;y=(i%1024//32)*8
        draw_tile(bg,tiles,entry,x,y,pals)
        if entry&0x2000:draw_tile(bg_high,tiles,entry,x,y,pals)
    bg.save(ROOT/'web/assets/stage1-machine-background.png')
    bg_high.save(ROOT/'web/assets/stage1-machine-background-high.png')
    # At the first rolling state all prior commands have reached VRAM.
    scene=ref['scenes'][0];frame=next(f for f in scene['updates']if any(a[0]==0x900 and a[10]==3 for a in f['actors']))
    expected=[word(base,0x4000*2+i*2)for i in range(4096)]
    for c in scene['patches']:
        if c['phase']>=frame['phase']:break
        words=frames[key(c)]['tileWords']
        for y,row in enumerate(words):
            for x,v in enumerate(row):expected[c['address']-0x4000+y*32+x]=v
    actual=(cap/'midboss-cycle-3-vram.bin').read_bytes()
    checked=[word(actual,0x4000*2+i*2)for i in range(4096)]
    if expected!=checked:raise ValueError(f'Native entrance map mismatch: {sum(a!=b for a,b in zip(expected,checked))} words')
    maps=decompress(rom,0x0ade6d)[0];screens={}
    for source in [0,256,512,1280]:
        screen=[0]*2048
        for col in range(64):
            for row in range(32):
                mp=source+(col//32)*128+(row//4)*16+(col%32//4)*2
                desc=word(maps,mp);flip=desc&0xc000;tx=3-col%4 if flip&0x4000 else col%4;ty=3-row%4 if flip&0x8000 else row%4
                screen[(col//32)*1024+row*32+col%32]=word(pools[2],(desc&0x3fff)+ty*8+tx*2)^flip
        screens[str(source)]=screen
    if screens['512']!=initial:raise ValueError('ROM arena source differs from captured BG2')
    for name,mp,bg in [('background',0x0ade6d,2),('foreground',0x0ad871,1)]:
        page_data=decompress(rom,mp)[0];image=Image.new('RGBA',(len(page_data)//128*256,256))
        for page in range(len(page_data)//128):
            for row in range(32):
                for col in range(32):
                    desc=word(page_data,page*128+(row//4)*16+(col//4)*2);flip=desc&0xc000
                    tx=3-col%4 if flip&0x4000 else col%4;ty=3-row%4 if flip&0x8000 else row%4
                    at=(desc&0x3fff)+ty*8+tx*2
                    if at+1>=len(pools[bg]):continue
                    entry=word(pools[bg],at)^flip
                    if entry&0x2000:draw_tile(image,tiles,entry,page*256+col*8,row*8,pals)
        image.save(ROOT/f'web/assets/stage1-{name}-high.png')
    (ROOT/'web/assets/stage1-machine.json').write_text(json.dumps({'romSha256':EXPECTED,
        'vramSha256':hashlib.sha256(base).hexdigest(),'cgramSha256':hashlib.sha256(cg).hexdigest(),
        'nativeTileWordsChecked':4096,'frames':frames,'initialBg2Words':initial,'backgroundScreens':screens},separators=(',',':'))+'\n')
    print('Original machine/entrance frames:',len(frames),'native tile words checked:',4096)
    # Independent expected layer images stay with the local native captures.
    for filename in cap.glob('midboss-*-vram.bin'):
        vram=filename.read_bytes();colors=palette(filename.with_name(filename.name.replace('vram','cgram')).read_bytes())
        palettes=[colors[i:i+16]for i in range(0,128,16)];image=Image.new('RGBA',(512,256))
        for i in range(2048):draw_tile(image,vram,word(vram,0x4800*2+i*2),(i%32+(32 if i>=1024 else 0))*8,(i%1024//32)*8,palettes)
        image.save(filename.with_name(filename.name.replace('-vram.bin','-bg2.png')))


if __name__=='__main__':main()
