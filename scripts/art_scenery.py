"""Layered, deterministic campus environment paintings. All geometry in 1600 x 900 units."""
from math import cos, sin, pi
from random import Random

import numpy as np
from PIL import Image, ImageDraw, ImageColor, ImageFilter


def rgb(c):
    return ImageColor.getrgb('#' + c) if isinstance(c, str) else c


def mix(a, b, t):
    return tuple(int(x + (y - x) * t) for x, y in zip(rgb(a), rgb(b)))


class Canvas:
    def __init__(self, name):
        self.name = name
        self.im = Image.new('RGB', (3200, 1800))
        self.d = ImageDraw.Draw(self.im, 'RGBA')
        self.rng = Random('July:' + name)
        self.r = self.rng.uniform
        self.pick = self.rng.choice
        self.late = name in ('roof', 'sunset', 'library')
        self.dark = name == 'night'
        self.inside = name in ('club', 'clinic', 'library')

    def p(self, c, *points):
        self.d.polygon([v * 2 for v in points], rgb(c))

    def b(self, c, x, y, w, h):
        self.d.rectangle((x * 2, y * 2, (x + w) * 2, (y + h) * 2), rgb(c))

    def e(self, c, x, y, a, b=None):
        if b is None:
            b = a
        self.d.ellipse(((x-a)*2, (y-b)*2, (x+a)*2, (y+b)*2), rgb(c))

    def l(self, c, w, *points):
        self.d.line([v * 2 for v in points], rgb(c), max(1, round(w * 2)), joint='curve')

    def grad(self, top, bottom, *palette):
        n = 2 * (bottom - top)
        stops = [rgb(c) for c in palette]
        for i in range(n):
            u = (len(stops)-1)*i/n
            t = int(u)
            self.d.line((0, top*2+i, 3200, top*2+i), mix(stops[t], stops[t+1], u-t))

    def glow(self, x, y, rad, color, amount=1, squash=1):
        """Feathered screen blend, optionally anamorphic."""
        x, y, rad = int(2*x), int(2*y), int(2*rad)
        h = int(rad*squash)
        box = max(0, x-rad), max(0, y-h), min(3200, x+rad), min(1800, y+h)
        a, b, c, d = box
        yy, xx = np.ogrid[b:d, a:c]
        f = np.exp(-5*((xx-x)**2/rad**2+(yy-y)**2/h**2)).astype('f')
        gain = np.asarray(rgb(color), 'f') * (amount / 255)
        pix = np.asarray(self.im.crop(box), 'f')
        pix += (255-pix)*np.minimum(1, f[:, :, None]*gain)
        self.im.paste(Image.fromarray(pix.astype('uint8')), (a, b))

    def sky(self):
        r, e, l, b, pick = self.r, self.e, self.l, self.b, self.pick
        if self.dark:
            self.grad(0, 900, '0c1036','22276b','345fa1','ed9d9e','4d5a72')
            for _ in range(1200):
                e((207,243,255,int(r(40,230))),r(0,1600),r(0,550),r(.1,1.2))
            self.glow(918,135,190,'8ddcff')
            e('fffeec',918,135,24)
            e('304786',910,129,22)
            cloud = ['292752','393675','544888']
        elif self.late:
            self.grad(0, 780, '2e468e','826cc4','f494aa','ffb371','fffbc4','fffabf')
            cloud = ['745584','dc7293','ffcc93']
        else:
            self.grad(0, 750, '0654b4','3099f2','60ceff','bcf3ff','fffdec')
            cloud = ['7bbef5','d4ecff','fffffa']
        # Tall cumulus towers with scalloped, backlit edges
        for x,y,size in [(80,350,135),(1370,422,128),(1000,392,62),(880,430,39),
                         (250,405,79),(320,450,65),(1200,460,80)]:
            for i in range(8):
                a = size*r(.4,1)
                xx, yy = x+r(-size,size), y-i*size*.24
                balls = [(xx+r(-a,a), yy+r(-a*.38,a*.38), a*r(.1,.65)) for _ in range(14)]
                for u,v,t in balls:
                    for _ in range(6):
                        ang = r(0,pi*2)
                        s = t*r(.17,.53)
                        e(cloud[2],u+t*cos(ang),v+t*sin(ang),s,s*.83)
                for j in (2,1,0):
                    for u,v,t in balls:
                        e((*rgb(cloud[j]), [86,152,233][j]), u+(2-j)*4, v+(2-j)*t*.3, t*1.18,t)
        for _ in range(350):
            x,y=r(-250,1620),r(30,520)
            w=r(20,330)
            self.p((*rgb(pick(cloud)), int(r(14,72))), x,y,x+w,y+(760-x)*.018,x+w*.3,y+r(1,9))
        if not self.dark:
            self.p((255,255,255,181),410,-5,421,-5,950,263)
            for j in range(8):
                x,y=r(660,900), r(130,199)
                l('47517c',1.5,x-6,y-3,x,y,x+4,y-4)
        for i in range(3):
            base=438+i*36
            pts=[]
            for x in range(-10,1630,10):
                pts.extend([x, base-25*cos(x/88+i)-17*sin(x/34+i)+r(-5,5)])
            self.p((['414786','24316c','161c4c'] if self.dark else
                    ['d08497','ad7289','7b6188'] if self.late else
                    ['98c6df','7ab4ca','5aa2b5'])[i], *pts,1620,640,-10,640)
        for x in range(0,1600,19):
            y=r(440,535)
            c = '22285c' if self.dark else 'bb7481' if self.late else '96bccd'
            b(c,x,y,21,129)
            b(c,x+3,y-8,9,10)
            for u in range(3):
                for j in range(5):
                    if r(0,1)<.5:
                        b('ffcd8e' if self.dark else (255,247,215,145),x+3+u*6,y+5+j*8,3,3)

    def tree(self,x,y,size,pink=False):
        p, e, l, r, pick = self.p,self.e,self.l,self.r,self.pick
        colors = ('763865 b05186 f38db5 ffbbbc fff4e1' if pink else
                  '070f34 0a2141 143358 23507d 57a3c7' if self.dark else
                  '30224d 533254 965154 d67b4b ffb954' if self.late else
                  '103c54 11636a 1a9975 75bf56 dde965').split()
        bark = '342341' if pink or self.late else '183852'
        p(bark,x-size*.11,y,x+.04*size,y,x+size*.09,y-size*1.53)
        l(colors[2],size*.019,x-size*.06,y,x+size*.04,y-size*1.16)
        for j in range(15):
            u,v = x+size*r(-.55,.55), y-size*(1.1+.05*j)
            l(bark,size*.042,x,y-size*.49,(x+u)/2,v+size*.48,u,v)
        for i in range(20):
            u,v = x+size*r(-.57,.57), y-size*(1+.05*i)
            a = size*r(.17,.43)
            e(colors[1],u,v,a,a*.75)
            for _ in range(85):
                t=r(0,pi*2)
                dx,dy=cos(t)*r(0,1.3),sin(t)*r(0,1)
                s=a*r(.05,.27)
                k=max(0,min(4, int(1.55-dy*1.8-dx*.68+r(-1,1))))
                e(colors[k],u+dx*a,v+dy*a,s,s*.66)
                l(colors[min(4,k+1)],s*.22,u+dx*a-s*.5,v+dy*a-s*.62,u+dx*a,v+dy*a-s*.8)

    def school(self,x,y,w,h):
        # Receding facade, inset glazing, balcony railings and a rooftop clock.
        p,b,l,e,pick=self.p,self.b,self.l,self.e,self.pick
        main,side,shade,pane,light,brick = (
            'fcb282 a46375 743c60 5b4165 ffe39c d06b61' if self.late else
            'fff8db a6c4da 627a9e 30678e 90d9ea ed8e64').split()
        def wall(c,u,v,a,d):
            def pt(i,j):
                return x+i*w,y-(1-j)*h*(.66+.34*i)
            p(c,*pt(u,v),*pt(u+a,v),*pt(u+a,v+d),*pt(u,v+d))
        wall(main,0,0,1,1)
        p(side,x+w,y-h,x+w+125,y-h*.84,x+w+125,y,x+w,y)
        for j in range(5):
            v=.2*j
            wall(shade,0,v,1,.165)
            wall(brick,0,v+.165,1,.025)
            wall(main,-.01,v-.007,1.02,.017)
            p(shade,x+w,y-h*(1-v),x+w+125,y-h*.84*(1-v),x+w+125,y-h*.84*(.98-v),x+w,y-h*(.98-v))
            for i in range(32):
                u=i/32
                wall(pick([pane,pane,light,side]), u+.003,v+.03,.027,.108)
                wall(shade,u+.003,v+.03,.027,.021)
                wall(main,u,v+.068,.032,.004)
                if i%4==0:
                    wall(main,u,v,.009,.2)
            wall(side,0,v+.138,1,.026)
            wall(main,0,v+.127,1,.006)
        wall(main,.74,-.12,.16,1.12)
        wall(brick,.75,-.1,.134,1.1)
        for i in range(12):
            wall(side,.76+i*.01,.22,.005,.78)
        wall(shade,.73,.844,.18,.156)
        wall(main,.71,.83,.22,.04)
        for i in range(3):
            wall(light,.745+i*.053,.899,.044,.101)
            wall(main,.765+i*.053,.899,.004,.101)
        wall(main,.73,-.14,.18,.03)
        cx,cy=x+w*.818,y-.91*h
        e(shade,cx,cy, h*.083)
        e(main,cx,cy,h*.074)
        l(pane,2,cx-10,cy-6,cx,cy,cx,cy-14)
        l(side,2,x+w*.44,y-h*.8,x+w*.44,y-h*1.08)
        p('ed4249',x+w*.44,y-h*1.08,x+w*.44+51,y-h*1.08+8,x+w*.44+52,y-h*1.08+31,x+w*.44,y-h*1.08+24)
        e('ffdc70',x+w*.44+8,y-h*1.08+8,3)

    def fence(self,y,h):
        for x in range(-220,1800,21):
            for s in (-1,1):
                self.l((28,78,102,120),1,x,y,x+s*h*.58,y-h)
        for x in range(0,1650,171):
            self.b('203754',x,y-h-7,6,h+7)
            self.b('8e9faf',x,y-h-7,2,h+7)
        for t in (y,y-h,y-h+8):
            self.b('34506d',0,t,1600,4)
            self.b('bbbfcb',0,t,1600,1)

    def outdoors(self):
        b,l,p,e,r=self.b,self.l,self.p,self.e,self.r
        roof=self.name=='roof'
        campus=self.name=='campus'
        self.sky()
        if self.dark:
            for y in range(392,552,8):
                b('16285b',0,y,1600,8)
                b('465a8e',0,y,1600,2)
                for _ in range(185):
                    b(self.pick(['a0dcf8','3979ac','21356e','fdd296']),r(0,1600),y,4,3)
            b('141935',0,380,1600,14)
            for x in (206,1394):
                b('131d40',x-10,167,20,234)
                b('5291aa',x-10,167,4,234)
                b('1f2753',x-91,133,182,80)
                p((140,217,255,32),x-60,190,x+54,190,x+360,594,x-318,594)
                for i in range(8):
                    for j in range(3):
                        e('ffffff',x-76+i*22,150+j*22,9)
                self.glow(x,172,384,'68bfff',1.2)
                self.glow(x,172,164,'d2ffff',1.32)
                self.glow(x,176,540,'bbfaff',.74,.016)
            for x in range(0,1600,160):
                b('558cd4',x,518,157,29)
                for i in range(5):
                    l('d9f6ff',6,x+54+i*14,522,x+36+i*14,541)
        elif not roof:
            self.school(250 if campus else 850 if self.late else -92,571,868,336 if campus else 273)
            for x in range(0,1620,53):
                self.tree(x,574,r(27,66))
            if not campus:
                self.fence(570,60)
        if roof:
            self.fence(577,166)
            self.grad(575,900,'edbba0','b17e88','4d446a')
            for i in range(-16,17):
                l('805670',2,780+i*84,575,780+i*290,900)
            for y in (598,627,672,750,873):
                b('705573',0,y,1600,2)
            for x in range(-300,1700,17):
                for sign in (-1,1):
                    l((55,31,72,60),1,x,576,x+sign*113+180,664)
            for x in range(0,1700,171):
                l((55,31,72,105),7,x,576,x+180,664)
            b((55,31,72,87),0,663,1600,5)
            p((47,32,76,122),0,558,453,582,0,899)
            p('5f4566',0,0,235,72,235,655,0,731)
            p('a85b65',235,72,407,155,407,578,235,655)
            p('302746',40,141,190,165,190,664,40,709)
            p('a66874',54,159,178,176,178,663,54,696)
            b('513556',72,228,90,97)
            b('efbb97',143,444,27,10)
            l('ffcc91',6,235,72,407,155,407,578)
            # Stainless steel rooftop tank with copper highlights.
            p((57,35,86,85),1322,594,1542,592,1721,810,1599,773)
            for x in (1342,1524):
                b('503855',x,357,18,237)
                b('c77973',x,357,4,237)
            for y in (404,550):
                b('533852',1342,y,188,10)
            l('533852',11,1343,405,1525,550)
            l('533852',11,1343,550,1525,405)
            e('573e67',1447,348,156,29)
            b('785276',1291,148,312,200)
            b('ef967f',1291,148,51,200)
            b('ffc489',1304,148,14,200)
            b('b36d79',1342,148,69,200)
            b('ffca9d',1387,148,4,200)
            e('ffbc84',1447,147,156,29)
            e('9f616f',1447,147,139,20)
            for y in (151,217,285,339):
                self.d.arc((2582,(y-29)*2,3206,(y+29)*2),0,180,fill='#623e5e',width=11)
                self.d.arc((2582,(y-33)*2,3206,(y+25)*2),0,180,fill='#ffbe95',width=5)
            l('55405c',14,1565,358,1565,623,1631,645)
            l('e9a18f',3,1559,358,1559,623,1631,645)
        elif campus:
            self.grad(552,900,'fff9cf','e0a597','937184')
            for i in range(-14,15):
                l('b18d8b',1.5,800+i*28,552,800+i*212,900)
            for y in (569,591,621,666,728,811):
                b('b68376',0,y,1600,2)
            for x,s in [(0,1),(1600,-1)]:
                p('669a65',800-s*131,552,x,552,x,900,x+s*98,900)
                for i in (1,1.4,2,3,4.3,6):
                    u=800-s*124*i
                    v=521+49*i
                    p((45,38,86,68),u,v-12,u+85*i,v+18,u+65*i,v+32,u,v)
                    for _ in range(96):
                        dx=r(-26,78)
                        e((61,43,86,int(r(8,54))),u+dx*i,v+dx*.29*i+r(-5,10)*i,i*r(2,8),i*r(1,4))
                    self.tree(u,v,67*i,True)
            for u in (96,1437):
                for _ in range(2000):
                    x,y=r(u-301,u+245),r(0,480)
                    if abs(x-u)+y*.71>318:
                        continue
                    a=r(1,6)
                    p(self.pick(['ffd6d5','ed9bbb','ffd5dc','fff3e8']),x-a,y,x+a,y-a,x+a*.6,y,x-a*.8,y+a*.5)
            for _ in range(490):
                x,y=r(0,1600),r(50,920)
                a=r(.8,5)
                p(self.pick(['f698a4','fffaf4','ffc0cd']),x-a,y,x+a,y-a,x+a*.6,y,x-a*.8,y+a*.5)
        else:
            top = 554 if self.dark else 571
            self.grad(top,900,*('569971 187768 103753' if self.dark else
                                  'e0b15c 999143 4e5649' if self.late else
                                  'bde65d 5fbe4e 17825c').split())
            for x in range(-1400,3000,176):
                p((0,63,97,35),x,top,x+88,top,900+(x-812)*4,900,900+(x-900)*4,900)
            for _ in range(15500):
                x,y=r(0,1600),r(top,900)
                w=(y-530)*.025
                l(self.pick([(255,250,141,67),(36,68,72,57)]),w*.25,x,y,x+w,y-r(0,w*.65))
            white='fff9df'
            # Distant goal line and a foreshortened halfway line.
            mid = 426 if self.late else 1060
            l(white,5,0,749,1600,749)
            self.d.ellipse(((mid-302)*2,1404,(mid+302)*2,1616),outline=rgb(white),width=7)
            e(white,mid,749,8,3)
            x = 131 if self.late else 1137
            l(white,3,0,607,1600,607)
            l(white,3,x-70,607,x-112,630,x+365,630,x+319,607)
            l(white,4,x-170,607,x-293,672,x+563,672,x+444,607)
            if self.late:
                l(white,4,986,607,1812,834)
            else:
                l(white,4,554,607,-139,804)
            e(white,x+135,648,5,2)
            self.d.arc((2*(x-31),1254,2*(x+307),1376),30,150,fill=rgb(white),width=6)
            if not self.dark:
                p('cc584e' if not self.late else 'ac4647',0,875,1600,796,1600,900,0,900)
                for dy in (0,23,52,90,142):
                    l('ffdda6',4,0,875+dy,1600,796+dy)
            p((21,33,68,94),x,607,x+270,607,x+311,582,x+41,582)
            for i in range(19):
                l((255,255,255,149),1,x+i*15,490,x+i*15,607)
            for y in range(490,610,11):
                l((255,255,255,128),1,x,y,x+270,y)
            for dx in (0,270):
                l('8fadc1',4,x+dx,490,x+dx+41,582,x+dx,607)
            l('3f5683',8,x,608,x,490,x+270,490,x+270,608)
            l('fffefe',6,x-2,608,x-2,488,x+268,488,x+268,608)
        if self.late:
            x,y=(1018,344) if roof else (533,383)
            for i in range(9):
                dx=r(-700,700)
                p((255,206,96,22),x,y,x+dx,900,x+dx+41,900)
            self.glow(x,y,744,'ff6031')
            self.glow(x,y,429,'ffa74b')
            self.glow(x,y,158,'ffffb2',1.35)
            e('fffefa',x,y,42)
            self.glow(x,y,620,'ffd985',.58,.028)
            for i in range(7):
                e((255,244,184,37),x+i*84,y+i*63,r(3,39))
        elif not self.dark:
            self.glow(1062,176,673,'fff7ad',.62)

    def indoor(self):
        b,l,p,e,r,pick=self.b,self.l,self.p,self.e,self.r,self.pick
        clinic=self.name=='clinic'
        library=self.name=='library'
        wall='ceeced' if clinic else 'ffdb9e' if library else 'ffefc7'
        self.sky()
        # Window jambs converge to the back of the room.
        p('8e98ad',0,0,0,19,612,184,1600,184,1600,0)
        for i in range(5):
            l('575d7a',3,1080+i*248,190,920+i*502,0)
        for y in (74,144):
            b('41546e',740,y,513,24)
            b('f9fdff',748,y+7,497,11)
        for x in range(0,620,72):
            self.tree(x,550,r(52,101),library)
        p('7896ad',0,666,612,506,612,900,0,900)
        for x in (0,286,455,556,611):
            b('476185',x,0,16,680)
            b('fff7dc',x+10,0,6,680)
        for y,y2 in [(0,185),(181,243),(665,507)]:
            l('485775',22,0,y,615,y2)
            l('fffde8',8,0,y+7,615,y2+7)
        p('747c96',0,0,624,0,624,178,0,12)
        l('414963',15,0,13,623,179)
        b(wall,610,176,990,512)
        b('759cab' if clinic else '995947',610,514,990,170)
        b('43495c',610,174,990,12)
        b('454761',610,624,990,22)
        self.grad(646,900,'d3e1d9' if clinic else 'c79675','6999ac' if clinic else '815358')
        p('8d9cae' if clinic else '975f54',0,893,610,646,610,730,0,900)
        for i in range(-8,9):
            l((53,54,87,115),2,927+i*120,647,927+i*295,900)
        for y in (678,721,778,857):
            b((57,59,85,104),0,y,1600,2)
        for y in (663,703,762,842):
            p((255,246,185,146),0,y,1140,y-16,1270,y+14,0,y+63)
        for x in (85,341,529):
            p((255,251,221,159),x-110,0,x+27,0,x-7,470,x+75,762-x*.35,x-48,774-x*.35,x-79,457)
            l((137,178,201,135),8,x-44,0,x-51,439,x-26,750-x*.34)
        if library:
            # Packed shelves with irregular spines and gold titles.
            for x in (642,963,1284):
                b('562f36',x,202,321,437)
                for j in range(6):
                    y=267+j*70
                    u=x+14
                    while u<x+288:
                        h,w=r(32,58),r(8,20)
                        b(pick(['cb5652','ffda85','316571','714159','b97356','779c89','577891','764843']),u,y-h,w-1,h)
                        for dy in (3,8,h-5):
                            b('fdd299',u+2,y-dy,w-5,1.5)
                        u+=w
                    b('c58251',x,y,321,7)
                b('c68248',x,202,12,434)
                b('643831',x+12,202,6,434)
                b('90442f',x-9,190,330,16)
        else:
            # Wall clock and pinboard.
            e('414966',935,236,39)
            e('fbfff7',935,236,34)
            for i in range(12):
                e('314451',935+29*cos(i*pi/6),236+29*sin(i*pi/6),1.7)
            l('374563',3,935,255,935,236,958,224)
            b('a26948',1191,280,357,204)
            b('c99469',1200,288,339,189)
            for i in range(9):
                x,y=r(1200,1450),r(297,375)
                b(pick(['fffce8','eac5b8','b7e0da']),x,y,72,93)
                e('b6394b',x+37,y+4,4)
                for k in range(6):
                    b('86878a',x+10,y+22+k*8,r(24,50),2)
            if clinic:
                b('5884a0',677,240,168,401)
                b('f5ffff',688,249,146,382)
                for y in (265,344,423,502):
                    b('9ac5d4',700,y,122,71)
                    for x in range(705,810,23):
                        h=r(24,55)
                        b(pick(['668994','ecffff','ac7972']),x,y+71-h,17,h)
                        b('f9efe3',x,y+80-h,17,12)
                        b('476282',x+3,y+66-h,11,6)
                b('289d9a',1046,232,30,86)
                b('289d9a',1018,260,86,30)
            else:
                b('354055',662,288,491,277)
                b('fffef2',672,297,470,252)
                for dy in (315,533):
                    l('779999',2,691,dy,1121,dy)
                for x in (691,906,1121):
                    l('779999',2,x,315,x,533)
                self.d.ellipse((1732,768,1892,928),outline='#779999',width=4)
                for i in range(22):
                    x=706+(i%11)*18
                    if i>10:
                        x=1812-x
                    e('d14243' if i<=10 else '2073bd',x,r(330,521),7)
                for x in (685,1120):
                    b('44465b',x,564,8,96)
                    b('393e4c',x-20,651,52,10)

        if clinic:
            for x,y,a in ((973,601,1),(1448,625,1.4)):
                for dx in (-183,183):
                    b('38607e',x+dx*a,y+51*a,11*a,176*a)
                    e('364665',x+(dx+5)*a,y+224*a,13*a)
                p('45798e',x-211*a,y+92*a,x+212*a,y+92*a,x+119*a,y,x-116*a,y)
                b('49798e',x-210*a,y+92*a,422*a,47*a)
                p('ebfffc',x-227*a,y+75*a,x+216*a,y+75*a,x+120*a,y-28*a,x-108*a,y-28*a)
                b('a8ccdf',x-228*a,y+75*a,445*a,42*a)
                p('9abaa9',x-225*a,y+80*a,x+215*a,y+80*a,x+153*a,y+15*a,x-154*a,y+15*a)
                b('759fa8',x-224*a,y+80*a,441*a,52*a)
                for k in range(3):
                    b('e0f9f1',x-224*a,y+(88+k*10)*a,441*a,3*a)
                e('a2ccdc',x,y-23*a,a*111,a*28)
                e('fffef5',x,y-31*a,a*107,a*26)
                for dx in (-195,195):
                    l('4f7692',9*a,x+dx*a,y+136*a,x+dx*a,y+51*a,x,y+51*a)
                    l('ecffff',4*a,x+(dx-3)*a,y+136*a,x+(dx-3)*a,y+48*a,x,y+48*a)
            b('65758d',1257,156,8,581)
            b('65758d',1195,177,129,8)
            b('e1faff',1223,166,7,49)
            b('c4e4e6',1202,213,49,83)
            b('ffffff',1202,239,49,25)
            l('98c9cb',3,1224,295,1224,540,1152,611)
        else:
            for x in (501,966,1411):
                b('34394f',x-122,548,244,230)
                b('be7b50',x-114,552,228,112)
                b('f3b86c',x-114,552,228,7)
                b('6e4346',x-114,614,228,4)
        # Foreground desk, papers, pencil cup and scene-specific still life.
        end=747 if clinic else 1900
        p('794748',-60,831,end,831,end-80,680,288,680)
        b('713f43',0,831,end,69)
        p('f5bd7d',-60,818,end,818,end-80,675,288,675)
        b('f9d492',0,817,end,7)
        for _ in range(140):
            y=r(685,811)
            x=r(300-(y-680)*1.96,end-124)
            l((162,81,62,35),1.4,x,y,x+r(20,139),y)
        for x in ([389,1175] if library else [396]):
            for j in range(4):
                u,v=x+r(-12,12),755-j*31
                b('522d42',u,v,205,30)
                b('fff3c9',u+4,v+4,196,21)
                p(pick(['9e4f44','588681','344d7e']),u,v,u+205,v,u+236,v-44,u+39,v-44)
                l('ad7e55',2,u+5,v+13,u+192,v+13)
        if not clinic:
            for x in ([766,1553] if library else [766,1249]):
                p('c48663',x-191,804,x+212,804,x+138,719,x-134,719)
                for sign in (-1,1):
                    p('fffbde',x,805,x+sign*191,793,x+sign*138,712,x,722)
                    for i in range(10):
                        l('baa18c',1,x+sign*16,731+i*7,x+sign*(130+i*4),721+i*7)
                l('af977b',2,x,722,x,800)
            if library:
                # Banker lamp in front of the shelves.
                e((57,26,69,114),1044,741,163,19)
                e('773f2e',1026,716,84,19)
                e('d28238',1026,709,80,15)
                e('a55b32',1026,708,60,11)
                b('673323',1014,392,22,317)
                b('ffbe56',1018,392,6,317)
                for y in (692,673,428):
                    e('a55b32',1026,y,25,11)
                    e('e58f3a',1026,y-5,23,8)
                p('067568',864,480,932,353,1115,353,1180,480)
                p('299c76',864,480,932,353,987,353,972,480)
                b('a7d480',996,353,14,117)
                e('ffb54e',1022,480,159,28)
                e('fff8bb',1022,481,151,23)
                l('ad7236',3,1141,487,1141,593)
                e('ebb139',1141,598,8)
                p((255,194,106,68),868,482,1171,482,1354,816,629,816)
                self.glow(1025,518,386,'ffce56',.84)
            else:
                e((71,35,64,95),1448,743,147,26)
                e('e6f1fd',1422,611,132)
                points=[]
                for i in range(5):
                    a=pi*.4*i-pi*.5
                    u,v=cos(a),sin(a)
                    points.extend((1422+56*u,611+56*v))
                    l('465c71',3,1422+53*u,611+53*v,1422+118*u,611+118*v)
                    def pt(dist,shift):
                        return 1422+dist*u-shift*v,611+dist*v+shift*u
                    p('203752',*pt(89,0),*pt(106,-42),*pt(124,-34),*pt(131,0),*pt(124,34),*pt(106,42))
                    l('6e92a7',2,*pt(106,42),*pt(91,67),*pt(72,109))
                p('1c2f47',*points)
                self.d.arc((2580,958,3108,1486),5,169,fill=(22,38,77,77),width=48)
        if clinic:
            # Mint on the sill, recalling the third bond story.
            e((44,65,81,88),275,791,131,15)
            p('907457',108,647,304,647,274,787,138,787)
            p('e28f59',108,647,197,647,192,790,138,787)
            e('ad745b',206,787,68,10)
            b('f5b977',99,637,213,30)
            e('774240',206,637,106,22)
            for _ in range(15):
                u,v=r(63,337),r(412,588)
                l('406f60',5,206,638,211,609,u,v)
                for sign in (-1,1):
                    c=pick(['4c984d','7fac53','41885b','248573'])
                    p(c,u,v,u+sign*21,v-43,u+sign*71,v-50,u+sign*61,v-9)
                    l('c1dc74',2,u,v,u+sign*62,v-42)
        else:
            for j in range(10):
                l(pick(['644657','df6158','2b7681','f1c672']),7,288,693,r(216,325),r(540,584))
            b('426c75',235,601,91,112)
            e('426c75',280,712,45,9)
            b('7cbbbe',247,601,19,111)
        for x,k in [(0,1),(272,.32),(403,.18)]:
            p((255,248,185,36),x,0,x+270*k,0,x+1410*k,900,x+765*k,900)
        for _ in range(150):
            e((255,250,219,int(r(45,233))),r(0,950),r(45,823),r(.3,2.1))
        self.glow(202,306,830,'ffcc86' if library else 'fffcd6',.88)

    def finish(self):
        im=self.im.resize((1600,900), Image.Resampling.LANCZOS)
        # Film grain, restrained bloom and cool corners.
        pix=np.asarray(im,'f')
        if self.name=='library':
            pix=pix*np.array([1.10,.83,.74],'f')
            pix=pix[:,::-1]
            im=im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        soft=np.asarray(im.filter(ImageFilter.GaussianBlur(12)),'f')
        pix+=(255-pix)*np.maximum(0,(soft-152)/350)
        yy,xx=np.ogrid[-1:1:900j,-1:1:1600j]
        pix*=(1-.095*(xx*xx+yy*yy))[:,:,None]
        pix+=np.random.default_rng(176).normal(0,1.95,(900,1600,1))
        return Image.fromarray(np.clip(pix,0,255).astype('uint8'))


def scene(id: str) -> Image.Image:
    painting=Canvas(id)
    if painting.inside:
        painting.indoor()
    else:
        painting.outdoors()
    return painting.finish()
