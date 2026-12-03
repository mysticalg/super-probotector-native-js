"""Extract the original tables used by translated Stage 1 object routines."""
import argparse, hashlib, json
from pathlib import Path
from extract import EXPECTED, ROOT, offset
from build_assets import word


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--rom',type=Path,required=True)
    args=ap.parse_args();rom=args.rom.read_bytes()
    if len(rom)==0x100200:rom=rom[512:]
    if hashlib.sha256(rom).hexdigest()!=EXPECTED:raise ValueError('Wrong ROM')
    def w(a):return word(rom,offset(0x050000|a))
    tables={}
    for address,count in [(0xb18f,8),(0xb19d,8),(0xaff5,3),(0xafe3,3),(0xafe9,3),(0xafef,3),
                          (0xb289,2),(0xb28d,2),(0xb291,2),(0xb1d9,3),(0xb1df,3),(0xb1e5,2),
                          (0xb1e9,32),(0xb239,32),(0xc44f,3),(0xc455,3),(0xc49f,16),(0xc4bf,16),
                          (0xc7ab,2),(0xc7af,2),(0xc7b3,2),(0xc7a3,4),(0xc71f,3),(0xb1ad,6),(0xb1b9,6),(0xb1c5,6),
                          (0xc45f,16),(0xc47f,16),(0xb047,8),(0xb057,10),
                          (0xaf7d,6),(0xaf89,6),(0xaf95,6),(0xafa1,6),(0xc833,3),
                          (0xac72,3),(0xac78,8),(0xac88,16),(0xac98,8),(0xc839,8),(0xc849,8),
                          (0xc82d,3),(0xc7f3,3)]:
        tables[f'{address:04X}']=[w(address+i*2)for i in range(count)]
    sequences={};metas={15:[0xb0b9,0xb0d2],17:[0xb374,0xb3c1],10:[0xb16d,0xb427],18:[],19:[],23:[],24:[0xaf55],27:[],29:[],30:[],43:[0xaea5],45:[],46:[],48:[],49:[],50:[]}
    starts={15:[0xb183],10:[0xafad,0xafc7],17:[],18:[],19:[0xb295],23:[],24:[],27:[],29:[0xc4df,0xc527,0xc569,0xc5ab,0xc5ed,0xc5ff,0xc683,0xc69b,0xc6ad],30:[0xc725,0xc763,0xc789,0xc79d],45:[0xc5c9],46:[0xc7f9],48:[0xc7f9],49:[0xc4df,0xc5ab,0xc7f9],50:[0xc813]}
    for kind,pointers in starts.items():
        for start in pointers:
            address=start
            for _ in range(100):
                if str(address) in sequences:break
                duration=w(address)
                if duration&0x8000:
                    sequences[str(address)]={'jump':duration};address=duration;continue
                right,left=w(address+2),w(address+4)
                sequences[str(address)]={'duration':duration,'right':right,'left':left}
                metas[kind].extend(m for m in ([right] if kind in (29,45) else [right,left])if 0x8000<=m<0xff00)
                if not duration:break
                address+=6
    for kind,key in [(18,'B289'),(18,'B28D'),(18,'B291'),(23,'C49F'),(23,'C4BF'),(27,'C7AB'),(17,'B1AD')]:
        metas[kind].extend(tables[key])
    # $01:9F45 indexes these four tables for ordinary enemy shots.
    enemy_vectors=[]
    for difficulty in range(3):
        base=w(0xabb6+difficulty*2)
        vectors=[]
        for direction in range(0,128,2):
            # The caller uses sixteen-byte direction steps, rather than the
            # finer player-shot angle index; retain every observed table word.
            signed=lambda n:n-65536 if n&32768 else n
            vectors.append([signed(w(base+direction+0x10))+w(base+direction+0x60)/65536,
                            signed(w(base+direction))+w(base+direction+0x50)/65536])
        enemy_vectors.append(vectors)
    # $1D:ABAD uses this DB=$05 byte lookup after the hardware division.
    angles=list(rom[offset(0x05f6ad):offset(0x05f6ad)+256])
    data={'romSha256':EXPECTED,'tables':tables,'sequences':sequences,'metas':{str(k):sorted(set(v))for k,v in metas.items()},'enemyVectors':enemy_vectors,'angleLookup':angles,
          'variants':[{'type':16,'meta':m,'attr':0x3e00,'sourceType':17}for m in sorted(set(tables['B1AD']))]+
                     [{'type':16,'meta':0xb1eb,'attr':0x3400,'sourceType':53}]+
                     [{'type':29,'meta':m,'attr':attr,'sourceType':50}for m in sorted(set(metas[50]))for attr in [0x3200,0x3e00]]}
    (ROOT/'web/assets/stage1-object-data.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
    print('Original sequence records:',len(sequences),'tables:',len(tables))


if __name__=='__main__':main()
