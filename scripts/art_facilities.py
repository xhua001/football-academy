"""Tiny campus dioramas. World units project to (1, .5), (-1, .5), (0, -1)."""
from math import cos, sin, pi
from random import Random

from PIL import Image, ImageDraw, ImageColor

INK, WHITE, GOLD, RED = '#304966', '#fffbea', '#ffc347', '#f05a50'
SEA, BLUE, GLASS, WOOD = '#22b493', '#3981ce', '#75d6ef', '#df9054'
STONE, TURF, GRASS = '#c6dada', '#61c266', '#a0d95c'
AA = 4


def shade(color, factor):
    return tuple(round(c * factor + (1-factor)*s) for c, s in
                 zip(ImageColor.getrgb(color), (29, 52, 93)))


def facility(f: dict) -> Image.Image:
    """Project the footprint with its top surface bounded by (16,120,240,232)."""
    name = f['id']
    rng = Random(name)
    w = 224 * f['width'] / (f['height'] + f['width'])
    d = 224 - w
    img = Image.new('RGBA', (256 * AA, 256 * AA))
    draw = ImageDraw.Draw(img)

    def point(x, y, z=0):
        return round((16+d+x-y)*AA), round((120+(x+y)/2-z)*AA)

    def line(color, width, *coords):
        draw.line([point(*c) for c in coords], color, round(width*AA), joint='curve')

    def face(color, *coords, edge=INK):
        draw.polygon([point(*c) for c in coords], color)
        if edge:
            line(edge, 1.05, *coords, coords[0])

    def block(x, y, z, a, b, h, color, edge=INK):
        X, Y, Z = x+a, y+b, z+h
        face(shade(color, .85), (x,Y,z), (X,Y,z), (X,Y,Z), (x,Y,Z), edge=edge)
        face(shade(color, .56), (X,y,z), (X,Y,z), (X,Y,Z), (X,y,Z), edge=edge)
        face(color, (x,y,Z), (X,y,Z), (X,Y,Z), (x,Y,Z), edge=edge)
        if a>8 and b>4:
            line(shade(color,.75) if not edge else '#fff6bd', .75, (x+.6,Y,Z), (X-.6,Y,Z))

    def oval(x, y, z, a, b, color, edge=None):
        u, v = point(x,y,z)
        draw.ellipse((u-a*AA,v-b*AA,u+a*AA,v+b*AA), color, edge, AA)

    def ball(x,y,z,r=6):
        oval(x,y,z,r,r,WHITE,INK)
        for dx,dy in [(0,0),(-.67,-.4),(.55,-.55),(.3,.72)]:
            oval(x+dx*r,y,z-dy*r+dx*r*.5,.23*r,.23*r,INK)

    def shrub(x,y,r=10):
        oval(x+2,y,1,r*1.15,r*.52,'#518966')
        oval(x,y,r*.8,r,r*.9,'#208069',INK)
        oval(x-1,y,r*.95,r*.88,r*.68,'#62bb50')
        for i in range(11):
            offset = rng.uniform(-.65,.55)
            oval(x+offset*r,y,r*(1.24+offset*.5+rng.uniform(-.16,.16)),
                 r*.18,r*.15,rng.choice([WHITE,GOLD,'#bbeb57','#bbeb57']))

    def tree(x,y,r=20):
        oval(x+7,y,1,r*.98,r*.49,'#528960')
        block(x-2,y-2,0,5,5,r*2,WOOD)
        for dx,z,s in [(0,1.96,1),(-.5,2.1,.65),(.5,2.22,.58),(0,2.79,.78)]:
            x1, z1, size = x+r*dx, r*(z+dx/2), r*s
            oval(x1,y,z1,size,size,'#288471',INK)
            oval(x1-1,y,z1+2,size*.91,size*.87,'#50b949')
            for i in range(16):
                t = rng.uniform(2.3,4.9)
                u = cos(t)*size*rng.uniform(.35,.87)
                oval(x1+u,y,z1+u/2+2-sin(t)*size*.8,size*.22,size*.19,
                     rng.choice(['#b5e859','#85d94a','#d4f16d']))

    def flag(x,y,h):
        line(INK,2.8,(x,y),(x,y,h))
        line(WHITE,1,(x-.4,y),(x-.4,y,h))
        face(RED,(x,y,h),(x+16,y,h+2),(x,y,h-11))
        oval(x,y,h+1,2,2,GOLD,INK)

    def fence(x,y,a,b,h,mesh=False):
        count = round((a+b)/17)
        for i in range(count+1):
            X,Y=x+a*i/count,y+b*i/count
            line(INK,2,(X,Y),(X,Y,h))
            line('#caefef',.7,(X-.5,Y),(X-.5,Y,h))
        for z in range(h,0,-5 if mesh else -10):
            line('#335673',1.9 if z==h else .8,(x,y,z),(x+a,y+b,z))
        if mesh:
            for i in range(count*4):
                X,Y=x+a*i/count/4,y+b*i/count/4
                line('#307385',.6,(X,Y),(X,Y,h))

    def board(x,y,z,a,h,mode):
        block(x,y,z,a,4,h,WOOD if mode=='display' else STONE)
        y += 4
        panel = {'board':WHITE,'video':INK,'display':'#285073','tutor':'#29635e'}[mode]
        face(panel,(x+2,y,z+2),(x+a-2,y,z+2),(x+a-2,y,z+h-2),(x+2,y,z+h-2))
        if mode=='display':
            for k in range(3):
                X=x+15+24*k
                block(X-6,y,z+2,12,3,6,INK)
                line(GOLD,4,(X,y,z+9),(X,y,z+19))
                face([STONE,GOLD,WOOD][k],(X-7,y,z+26),(X+7,y,z+26),(X+4,y,z+16),(X-4,y,z+16))
                line(WHITE,1.2,(X-4,y,z+24),(X-2,y,z+18))
                for sign in (-1,1):
                    line(GOLD,2,(X+5*sign,y,z+23),(X+9*sign,y,z+23),(X+8*sign,y,z+19),(X+3*sign,y,z+17))
            line(GLASS,1,(x+8,y,z+4),(x+19,y,z+h-4))
        elif mode=='video':
            face(RED,(x+32,y,z+13),(x+32,y,z+34),(x+49,y,z+24),edge=WHITE)
            line(WHITE,1,(x+6,y,z+7),(x+a-6,y,z+7))
            line(RED,2,(x+6,y,z+7),(x+29,y,z+7))
            oval(x+29,y,z+7,2,2,WHITE)
        elif mode=='board':
            line(SEA,1,(x+39,y,z+4),(x+39,y,z+h-4))
            line(SEA,1,*[(x+39+8*cos(t*pi/15),y,z+h/2+8*sin(t*pi/15)) for t in range(31)])
            for i,j in [(10,24),(18,34),(19,14),(31,27),(56,18),(53,32),(68,21)]:
                oval(x+i,y,z+j,2.7,2.7,RED if i<40 else BLUE,INK)
            line(INK,1.5,(x+31,y,z+27),(x+46,y,z+37),(x+41,y,z+37))
        else:
            line(WHITE,1,(x+7,y,z+38),(x+7,y,z+12),(x+33,y,z+12))
            line(GOLD,1,*[(x+8+i,y,z+14+(i-10)**2/8) for i in range(24)])
            for k in range(6):
                line(WHITE,1,(x+41,y,z+38-k*5),(x+rng.randint(57,72),y,z+38-k*5))

    # Layered pavement, bevel and planted verge.
    block(0,0,-11,w,d,9,'#a9ab9c')
    block(0,0,-5,w,d,5,GRASS)
    for i in range(110):
        oval(rng.uniform(3,w-3),rng.uniform(3,d-3),0,1.2,.7,rng.choice(['#d2ef74','#81bf54']))
    if name in ('turf','cage','track','ladder','wall','sand'):
        block(5,5,0,w-10,d-10,1,TURF,edge='#237965')
        if name in ('turf','cage'):
            for i in range(0,10,2):
                x=5+(w-10)*i/10
                face('#78cf64',(x,5),(x+(w-10)/10,5),(x+(w-10)/10,d-5),(x,d-5),edge=None)
            line(WHITE,1.7,(14,12),(w-14,12),(w-14,d-12),(14,d-12),(14,12))
            line(WHITE,1.5,(w/2,12),(w/2,d-12))
            line(WHITE,1.3,*[(w/2+11*cos(t*pi/20),d/2+11*sin(t*pi/20)) for t in range(41)])
            if name=='cage':
                fence(5,5,w-10,0,36,True)
                fence(5,5,0,d-10,36,True)
            else:
                for x in (9,w-9):
                    flag(x,9,27)
            for side in (1,-1):
                x = 14 if side==1 else w-14
                y = d/2
                line(WHITE,1.4,(x,y-19),(x+side*17,y-19),(x+side*17,y+19),(x,y+19))
                fence(x-7*side,y-10,0,20,14,True)
                for j in (-10,10):
                    line(INK,3,(x,y+j),(x,y+j,14),(x-7*side,y+j,14))
                    line(WHITE,2,(x,y+j),(x,y+j,14),(x-7*side,y+j,14))
                line(WHITE,2,(x,y-10,14),(x,y+10,14))
            ball(w/2,d/2,4,4)
            if name=='cage':
                fence(w-5,5,0,d-10,22,True)
                fence(5,d-5,w-10,0,22,True)
        elif name=='track':
            def lane(r):
                return [(w/2+s*32+r*cos(i*pi/32),d/2+r*sin(i*pi/32))
                        for s in [1,-1] for i in range(16-32*(s==1),49-32*(s==1))]
            face(RED,*lane(37))
            face(TURF,*lane(17))
            for r in range(17,38,5):
                line(WHITE,1,*lane(r),lane(r)[0])
            for i in range(4):
                line(WHITE,1,(90+i*3,d/2+17+5*i),(90+i*3,d/2+22+5*i))
            line(WHITE,1.8,(81,d/2+17),(81,d/2+37))
            flag(14,9,44)
            flag(28,9,44)
        else:
            fence(5,6,100,0,26,True)
            shrub(12,19)
            if name=='wall':
                face('#379860',(13,38),(90,38),(107,30),(28,30),edge=None)
                block(13,38,1,81,8,4,INK)
                for i in range(5):
                    x=21+i*16
                    for j in [-3,3]:
                        line(INK,3,(x+j,42,5),(x+j,42,28))
                    block(x-6,40,24,12,4,19,RED)
                    line(GOLD,2,(x-5,44,37),(x+5,44,37))
                    oval(x,42,49,5,6,GOLD,INK)
                ball(60,86,8,7)
            elif name=='ladder':
                for y in [40,64]:
                    line(INK,3,(10,y),(100,y))
                for x in range(11,100,11):
                    line(GOLD,3,(x,40),(x,64))
            else:
                block(12,23,0,87,68,4,WOOD)
                block(15,26,4,81,62,1,'#ffde91')
                for _ in range(110):
                    oval(rng.uniform(19,92),rng.uniform(29,85),6,1.6,.8,rng.choice([WHITE,'#e7ad63']))
                ball(69,49,14,9)
            for x,y in [(19,90),(90,90),(90,19)]:
                block(x-4,y-4,1,8,8,2,RED)
                face(RED,(x-5,y,3),(x+5,y,3),(x,y,16))
                line(WHITE,2,(x-2,y,8),(x+2,y,8))
    else:
        block(7,7,0,w-14,d-14,1,STONE)
        for axis in (0,1):
            for k in range(19,int((d,w)[axis])-7,13):
                ends = ((k,7),(k,d-7)) if axis else ((7,k),(w-7,k))
                line('#97b6be',.65,*ends)
        def shadow(x,y,a,b,dx=9):
            face('#89adaf',(x,y),(x+dx,y-4),(x+a+dx,y-4),(x+a+dx,y+b-4),
                 (x+a,y+b),(x,y+b),edge=None)
        if name in ('indoor','study','scout','canteen','kiosk','soup'):
            shop = name in ('canteen','kiosk','soup')
            color = dict(indoor=BLUE,study='#5789a2',scout=SEA,canteen=RED,kiosk='#f69231',soup='#35c785')[name]
            h = dict(indoor=65,study=82,scout=78,canteen=52,kiosk=47,soup=41)[name]
            end = d-34 if shop else d-22
            shadow(12,12,w-28,end-12)
            block(12,12,1,w-28,end-12,h,WHITE)
            block(11,11,2,w-26,end-10,7,color)
            floors = 2 if name in ('study','scout') else 1
            for k in range(floors):
                z=11+k*37
                if k:
                    block(10,10,z-12,w-24,end-8,4,color)
                    block(12,12,z-8,w-28,end-12,h-z+9,WHITE)
                for x in range(17,int(w)-30,18):
                    block(x,end,z,14,1,23 if h>49 else 18,GLASS if name!='study' else '#ffdd7a')
                    line(WHITE,1,(x+3,end+1,z+2),(x+10,end+1,z+17))
                    line(INK,1,(x+7,end+1,z),(x+7,end+1,z+20))
                for y in range(16,int(end)-12,15):
                    block(w-16,y,z,1,11,19,BLUE)
                    line(WHITE,1,(w-15,y+1,z+13),(w-15,y+10,z+13))
            if shop:
                block(19,end,2,65,12,17,WOOD)
                block(17,end,19,69,14,3,WHITE)
                for i in range(7):
                    x=23+9*i
                    if name=='soup':
                        oval(x,end+8,25,4.6,4,WHITE,INK)
                        oval(x,end+8,28,4.6,2,GRASS,INK)
                    else:
                        block(x,end+6,22,6,5,rng.randint(5,10),[RED,GOLD,SEA][i%3])
                for i in range(10):
                    x=9+i*9
                    c = color if i%2 else WHITE
                    face(c,(x,end,h),(x+9,end,h),(x+9,end+18,h-5),(x,end+18,h-5))
                    block(x,end+17,h-10,9,2,5,c)
            else:
                block(20,end,1,27,3,32,INK)
                for i in (22,34):
                    block(i,end+3,2,11,1,28,GLASS)
                block(16,end,33,35,10,4,color)
                block(16,end+4,1,35,8,3,WHITE)
            block(8,8,h,w-20,end-4,5,INK)
            if name in ('study','scout'):
                block(8,8,h+5,w-20,end-4,3,color)
                block(13,13,h+8,w-30,end-14,1,STONE)
                for x in (21,38):
                    block(x,18,h+9,14,13,9,WHITE)
                    oval(x+7,24,h+18,6,3,INK)
                if name=='scout':
                    line(INK,4,(68,48,h+9),(68,48,h+41))
                    oval(68,48,h+40,16,14,WHITE,INK)
                    oval(71,48,h+42,13,12,'#a2cada',INK)
                    line(INK,2,(71,48,h+42),(87,48,h+59))
                    oval(87,48,h+59,3,3,RED)
                else:
                    flag(93,26,h+40)
            else:
                mid = end/2+6
                for y in (7,end+5):
                    face(color,(7,y,h+5),(w-11,y,h+5),(w-11,mid,h+25),(7,mid,h+25))
                    for x in range(10,int(w-11),7):
                        line(shade(color,.68),1.3,(x,y,h+5),(x,mid,h+25))
                face(shade(color,.7),(w-11,7,h+5),(w-11,end+5,h+5),(w-11,mid,h+25))
                block(6,mid-2,h+24,w-16,4,3,color)
                if name=='indoor':
                    for x in (21,62):
                        for j in range(4):
                            l=x+j*8
                            face(GLASS,(l,mid+5,h+23),(l+8,mid+5,h+23),(l+8,end-5,h+12),(l,end-5,h+12))
                    ball(w-51,end+4,49,11)
                if shop:
                    # A rooftop pictogram readable even at half-size.
                    x,y,z=52,46,h+31
                    block(x-2,y-2,h+21,4,4,12,INK)
                    oval(x,y,z,17,17,WHITE,INK)
                    oval(x,y,z,15,15,color,WHITE)
                    if name=='canteen':
                        for i in (-3,4):
                            line(WHITE,2,(x+i,y,z-10),(x+i,y,z+7))
                        oval(x-3,y,z+5,3,5,WHITE)
                        for i in (2,6):
                            line(WHITE,1.5,(x+i,y,z+3),(x+i,y,z+12))
                    elif name=='kiosk':
                        block(x-5,y-4,z-7,10,8,14,RED)
                        block(x-5,y-4,z-3,10,8,7,WHITE)
                        block(x-3,y-2,z+7,6,4,4,BLUE)
                    else:
                        oval(x,y,z-3,10,7,WHITE)
                        oval(x,y,z,10,4,'#a5e84e',INK)
                        line(WHITE,2,(x+2,y,z+1),(x+8,y,z+13))
            shrub(w-18,d-15)
            shrub(w-34,d-14,8)
            if shop:
                block(9,92,1,16,6,19,WOOD)
                block(10,98,5,14,1,13,INK)
                for i in (8,12,15):
                    line(WHITE,1,(12,99,i),(21,99,i))
        elif name in ('board','video','tutor','display'):
            shadow(18,18,66,12,16)
            tree(89,18,16)
            for x in (21,81):
                block(x,19,0,5,7,35,INK)
            board(14,21,18,78,48,name)
            block(11,17,66,84,13,4,RED if name=='display' else SEA)
            if name=='video':
                for y in (52,79):
                    for x in (22,47,72):
                        shadow(x,y,20,19)
                        block(x,y,1,20,19,12,'#be4260')
                        block(x,y+16,10,20,5,18,RED)
                for x in (8,95):
                    block(x,24,0,10,8,30,INK)
                    for z in (10,22):
                        oval(x+5,32,z,4,4,STONE,INK)
            elif name=='display':
                for x in (20,45,70,94):
                    line(INK,3,(x,72),(x,72,24))
                    oval(x,72,25,4,4,GOLD,INK)
                    if x>20:
                        line(RED,2,(x-24,72,21),(x-12,72,14),(x,72,21))
            else:
                for x in (19,57):
                    shadow(x,53,34,24)
                    for i in (x,x+30):
                        block(i,56,1,3,16,21,INK)
                    block(x-2,53,22,37,22,4,WOOD)
                    for j,c in enumerate((RED,WHITE,BLUE)):
                        block(x+2,56,26+j*2,15,11,2,c)
                    block(x+7,80,1,18,14,12,WOOD)
                    block(x+7,92,11,18,3,14,WOOD)
            shrub(12,87)
        elif name=='bench':
            shadow(21,50,65,20,14)
            tree(26,27,26)
            tree(75,17,22)
            for x in (27,78):
                block(x,48,1,4,19,14,INK)
                block(x,48,13,4,4,21,INK)
            for i in range(3):
                block(19,51+i*6,15,69,5,3,WOOD)
                block(19,49,19+i*6,69,3,5,WOOD)
            shrub(12,68)
            shrub(95,62)
            shrub(98,79,9)
        elif name=='radio':
            shadow(35,34,36,34)
            tree(21,34,19)
            block(36,34,1,36,33,11,STONE)
            for x in (39,64):
                line(INK,4,(x,56,11),(54,56,108))
            for i in range(6):
                a = 14-i*2
                z = 12+i*14
                line('#547c91',2,(54-a,56,z),(52+a,56,z+14),(56-a,56,z+14))
            line(INK,4,(54,56,86),(54,56,127))
            oval(54,56,126,4,4,RED,INK)
            for z in (92,112):
                for sign in (-1,1):
                    x = 54+sign*28
                    face(WHITE,(54,56,z-3),(54,56,z+3),(x,56,z+13*sign+12),(x,56,z+13*sign-12))
                    oval(x,56,z+sign*13,7,12,WHITE,INK)
                    oval(x,56,z+sign*13,5,9,INK)
                    oval(x,56,z+sign*13,2,3,STONE)
            block(65,68,1,23,17,28,SEA)
            block(68,85,7,17,1,10,INK)
            for x in range(70,85,5):
                oval(x,86,22,2,2,GOLD,INK)
            shrub(23,72)
        elif name=='tent':
            shadow(19,19,72,62,15)
            for x in (19,91):
                for y in (19,81):
                    line(INK,4,(x,y),(x,y,60))
                    line(WHITE,2,(x,y),(x,y,60))
            face(GLASS,(19,19),(91,19),(91,19,60),(19,19,60))
            block(29,54,1,52,19,22,SEA)
            block(27,52,23,56,23,4,WHITE)
            ball(42,66,34,7)
            for z in range(27,35,2):
                block(57,59,z,15,10,2,GOLD if z==33 else WHITE)
            face(BLUE,(11,12,60),(99,12,60),(99,50,86),(11,50,86))
            face(WHITE,(99,12,60),(99,88,60),(99,50,86))
            for i in range(8):
                x=11+i*11
                c=BLUE if i%2 else WHITE
                face(c,(x,50,86),(x+11,50,86),(x+11,88,60),(x,88,60))
                block(x,87,54,11,2,6,c)
            flag(55,50,111)
            shrub(96,86)
        elif name=='gym':
            fence(6,7,136,0,23)
            for x in (30,94):
                block(x-15,16,1,54,45,2,BLUE if x==30 else SEA)
                for j in (0,20):
                    block(x+j,30,3,3,5,35,STONE)
                block(x+5,23,3,11,32,11,INK)
                block(x+5,23,14,11,32,4,RED)
                line(INK,5,(x-16,32,40),(x+38,32,40))
                line(WHITE,2,(x-16,32,41),(x+38,32,41))
                for i in (-10,-6,27,31):
                    oval(x+i,32,40,6,12,INK,'#668999')
                    oval(x+i,32,40,2,4,STONE)
        elif name=='bus':
            shadow(15,12,117,46)
            block(15,10,1,48,46,59,WHITE)
            block(11,7,60,56,53,7,SEA)
            block(62,14,1,3,38,52,INK)
            for x in (67,116):
                oval(x,57,12,10,12,INK)
                oval(x,57,12,6,7,STONE)
            block(41,21,13,92,34,32,GOLD)
            block(42,21,22,91,34,4,RED)
            block(40,20,43,94,36,4,WHITE)
            for x in range(46,130,14):
                block(x,55,27,11,1,14,INK)
                line(GLASS,2,(x+2,56,29),(x+8,56,39))
            block(133,23,25,1,30,16,INK)
            for y in (24,47):
                block(133,y,17,2,6,4,WHITE)
            block(134,22,12,3,32,4,STONE)
            block(65,26,47,30,21,5,STONE)
        elif name in ('ice','massage','oxygen'):
            shadow(15,34,78,42,12)
            block(12,11,1,87,5,54,WHITE)
            block(12,12,1,87,6,18,SEA)
            block(10,9,55,91,9,4,SEA)
            for x in range(21,66,15):
                block(x,16,24,12,2,24,GLASS)
                line(WHITE,1.5,(x+2,18,26),(x+10,18,46))
            block(79,16,26,6,2,20,SEA)
            block(72,16,33,20,2,6,SEA)
            if name=='ice':
                block(14,32,1,81,56,19,BLUE)
                block(13,31,20,83,58,4,WHITE)
                block(17,35,24,75,50,1,GLASS)
                for _ in range(28):
                    x,y=rng.randint(20,83),rng.randint(38,76)
                    block(x,y,25,6,5,3,'#e6ffff','#54adc9')
                for x in (57,72):
                    line(INK,3,(x,81,25),(x,81,37),(x,93,37),(x,93,1))
                for z in (7,15,23):
                    line(WHITE,3,(57,93,z),(72,93,z))
            elif name=='oxygen':
                block(18,34,1,73,41,13,SEA)
                for i in range(68):
                    c=WHITE if i<10 or i>55 else GLASS
                    oval(20+i,54,33,22,24,c,INK if i in (0,10,55,67) else None)
                oval(87,54,33,17,19,SEA,INK)
                oval(87,54,33,13,15,GLASS,INK)
                line(WHITE,3,(30,58,55),(69,58,55))
                block(19,80,1,22,9,28,WHITE)
                block(22,89,14,16,1,12,INK)
                line(GRASS,1,(24,90,19),(27,90,19),(29,90,23),(31,90,16),(35,90,19))
            else:
                for x in (21,79):
                    for y in (38,65):
                        block(x,y,1,5,5,19,WOOD)
                block(14,34,19,78,41,8,SEA)
                block(14,34,27,78,41,4,WHITE)
                block(18,38,31,14,30,6,STONE)
                block(57,33,30,32,43,4,GLASS)
                block(57,74,15,32,2,16,GLASS)
                block(24,84,1,17,13,12,WOOD)
                for x in (26,32):
                    block(x,87,13,4,4,10,BLUE if x==26 else WHITE)
            shrub(94,93)
        else:
            raise ValueError(f'No campus sprite defined for {name}')
    return img.resize((256,256), Image.Resampling.LANCZOS)
