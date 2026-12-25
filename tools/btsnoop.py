import struct, sys, datetime
f=open(sys.argv[1],'rb'); d=f.read(); p=16
t0=datetime.datetime(2000,1,1)  # btsnoop epoch: 0 AD; offset 0x00dcddb30f2f8000 us to 1970
EPOCH=0x00dcddb30f2f8000
lo,hi=sys.argv[2],sys.argv[3]
ATT={1:'ErrRsp',2:'MtuReq',3:'MtuRsp',4:'FindInfoReq',5:'FindInfoRsp',8:'ReadByTypeReq',9:'ReadByTypeRsp',0xa:'ReadReq',0xb:'ReadRsp',0xc:'ReadBlobReq',0xd:'ReadBlobRsp',0x10:'ReadByGrpReq',0x11:'ReadByGrpRsp',0x12:'WriteReq',0x13:'WriteRsp',0x52:'WriteCmd',0x1b:'Notify',0x1d:'Indicate',0x1e:'Confirm'}
while p+24<=len(d):
    ol,il,fl,dr,ts=struct.unpack('>IIIIq',d[p:p+24]); pk=d[p+24:p+24+il]; p+=24+il
    t=datetime.datetime.utcfromtimestamp((ts-EPOCH)/1e6).strftime('%H:%M:%S.%f')[:-3]
    if not(lo<=t<=hi): continue
    dirn='<-' if fl&1 else '->'
    typ=pk[0]
    if typ==2:
        h,l=struct.unpack('<HH',pk[1:5]); h&=0xfff
        if len(pk)<9: print(t,dirn,'ACL frag',pk[5:].hex()); continue
        ll,cid=struct.unpack('<HH',pk[5:9]); pl=pk[9:]
        if cid==4: s='ATT '+ATT.get(pl[0],hex(pl[0]))+' '+pl[1:].hex()
        elif cid==5: s='L2SIG '+pl.hex()
        elif cid==6: s='SMP '+pl[:1].hex()
        else: s='cid%x '%cid+pl.hex()
        print(t,dirn,'h%x'%h,s[:150])
    elif typ==4:
        ev=pk[1]; pl=pk[3:]
        if ev==0x3e: print(t,dirn,'LE-Meta sub%02x'%pl[0],pl[1:].hex()[:80])
        elif ev in (0x0e,0x0f,0x13): continue
        else: print(t,dirn,'EVT %02x'%ev,pl.hex()[:80])
    elif typ==1:
        op=struct.unpack('<H',pk[1:3])[0]
        if op in (0x200b,0x200c,0x2042,0x2041): continue
        print(t,dirn,'CMD %04x'%op,pk[4:].hex()[:80])
