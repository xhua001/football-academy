"""Layered event illustrations. Grade the characters in the scene's light."""
from math import cos, sin
from random import Random
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

from art_cast import CAST, GOLD, NAVY, WHITE, Ink, character


def trophy():
    g = Ink(540,600)
    p,o,l = g.path,g.oval,g.line
    gold = ('#fffec2','#ffc03e','#c25e20','#ffbb21')
    bronze = '#a55525'
    for s in (-1,1):
        with g.local(270,0,s):
            l('123 135 C293 54 240 271 102 291',bronze,36)
            l('123 132 C293 51 240 268 102 288',GOLD,29)
            l('123 125 C293 45 240 268 102 281',WHITE,5)
    p('242 322 300 322 Q290 441 366 455 L172 455 Q248 434 242 322',gold,bronze,4)
    p('255 352 269 352 235 439 220 443','#fff193')
    p('115 82 425 82 Q396 365 270 366 Q136 366 115 82',gold,bronze,4)
    p('147 106 Q186 331 269 341 Q200 313 181 111',('#fffbdb','#ffc340','#fff6ae'))
    p('379 112 Q368 240 328 314 Q411 202 410 112',bronze)
    o(270,82,155,24,'#e89a29','#fff7a4',9)
    o(270,225,64,64,'#fff6b4',bronze,3)
    o(270,225,58,58,'#177468',GOLD,4)
    p('270 175 285 209 321 209 292 234 301 266 270 246 239 266 248 234 219 209 255 209',gold)
    for y,r in [(362,42),(447,94),(463,115)]:
        o(270,y,r,18,gold,bronze,3)
    p('136 464 404 464 429 558 111 558',('#2a4774','#1e1633'),bronze,4)
    p('191 477 349 477 353 540 187 540',gold,bronze,3)
    l('211 507 329 507',bronze,4)
    return g.finish()


def memory(name, backgrounds, cast):
    i = (CAST[:5]+['champion','graduation']).index(name)
    env = ['club','pitch','roof','library','night','night','campus'][i]
    rng = Random('film:'+name)
    im = backgrounds[env].filter(ImageFilter.GaussianBlur([3,2,2,3,2,3,2][i])).convert('RGBA')
    tint = ['#ffdb9e','#ffeec8','#ff995c','#ffcf83','#579dff','#ffd459','#ffd4bf'][i]

    def place(sprite,x,top,k=1,angle=0):
        w,h = sprite.size
        obj = sprite.resize((round(w*k),round(h*k)),Image.Resampling.LANCZOS)
        if angle:
            obj = obj.rotate(angle,resample=Image.Resampling.BICUBIC)
        pos = x-obj.width//2,top
        layer = Image.new('RGBA',im.size)
        layer.alpha_composite(obj,pos)
        mask = layer.getchannel('A')
        rgb = layer.convert('RGB')
        rgb = Image.blend(rgb,Image.new('RGB',im.size,tint),.12 if i in (2,4) else .04)
        layer = rgb.convert('RGBA')
        layer.putalpha(mask)
        halo = Image.new('RGBA',im.size,tint)
        halo.putalpha(mask.filter(ImageFilter.GaussianBlur(19)).point(lambda v: v*.85))
        im.alpha_composite(halo)
        im.alpha_composite(layer)
        # Inner edge light along the left side.
        shade = Image.new('L',im.size)
        shade.paste(mask,(9,4))
        halo.putalpha(ImageChops.subtract(mask,shade.filter(ImageFilter.GaussianBlur(6))))
        im.alpha_composite(halo)

    if i==0:
        place(cast[name,'shy'],1025,22,1.03,-4)
    elif i==1:
        place(character(name,'happy',running=True),531,46,1.15,6)
    elif i==2:
        place(cast['protagonist','normal'],632,3,1.18,-8)
        place(cast[name,'happy'],1030,108,1.05,9)
    elif i==3:
        place(cast[name,'shy'],1052,27,1.11,3)
    elif i==4:
        place(cast[name,'normal'],593,25,1.08,-5)
    elif i==5:
        for n,x in enumerate([215,1385,499,1101,800]):
            place(character('protagonist','happy',player=[8,14,5,12,0][n],team=True),x,
                  [171,143,94,96,13][n],[.82,.83,.87,.87,.99][n],(n%2*2-1)*5 if n!=4 else 0)
        place(trophy(),800,420,.87)
        grip = Ink(1600,900)
        for s in (1,-1):
            with grip.local(800,837,s,1):
                grip.path('161 113 138 30 235 -4 Q273 21 258 78 L236 115',('#ffe8cb','#ffbd92'),'#985361',3)
                grip.path('229 88 186 -10 Q175 -43 143 -58 L104 -62 Q90 -55 101 -46 L130 -29 87 -34 Q70 -31 80 -17 L119 -7 80 -10 Q66 -5 78 7 L120 16 88 16 Q74 25 86 33 L125 39 102 41 Q94 51 110 57 L160 66 167 93',('#fff5db','#ffca9f','#f29477'),'#8e4753',3)
                grip.line('160 66 172 55 197 79','#de886d',2)
        im.alpha_composite(grip.finish())
    else:
        for n,x in enumerate([135,396,674,940,1214,1475]):
            place(character('protagonist','happy' if n%2 else 'normal',player=n+2,team=True),
                  x,38+(n%2)*28,.68,4-n)
        for n,key in enumerate([4,1,0,5,2,3]):
            place(cast[CAST[key],'happy' if key in (0,2,4) else 'normal'],
                  124+269*n,356+(n%2)*33,.69,(-1)**n*4)
    if i in (0,3,4):
        prop = Ink(1600,900)
        p,l,o = prop.path,prop.line,prop.oval
        if i==0:
            # New logbook and the two matching bear stickers.
            with prop.local(489,744,1,1,-.28):
                p('-166 -184 147 -184 147 243 -166 243',('#428de0','#203768'),NAVY,5)
                l('-141 -182 -141 212',WHITE,3)
                for x in (-60,58):
                    for s in (-1,1):
                        o(x+s*34,-71,16,17,'#e89758',WHITE,6)
                    o(x,-37,46,44,'#f2b775',WHITE,6)
                    o(x,-22,23,17,WHITE)
                    for s in (-1,1):
                        o(x+s*18,-41,4,6,NAVY)
                    o(x,-28,7,5,NAVY)
                l('-82 61 93 61',WHITE,5)
                l('-43 79 58 79',WHITE,3)
        if i==3:
            with prop.local(459,771,1,1,.14):
                p('-356 -124 344 -124 342 178 -356 178',NAVY)
                for s in (-1,1):
                    with prop.local(0,0,s):
                        p('0 -126 Q139 -176 327 -127 L324 161 0 161',('#fff9d9','#eacbad'),'#b56a50')
                        for n in range(8):
                            l([(19,n*28-87),(303,n*28-87)],'#cc9b77')
                            if s<0 or n<3:
                                for k in range(19):
                                    x,y = 22+13*k,n*28-96
                                    l([(x,y),(x+4,y-rng.randrange(10)),(x+9,y)],NAVY)
                l('77 119 215 -124',NAVY,18)
                l('86 107 217 -118',GOLD,4)
        if i==4:
            with prop.local(1285,780):
                o(0,0,130,130,('#ebfdff','#94b0da','#37457b'),NAVY,5)
                for t in range(5):
                    a = 1.25664*t-1.57
                    with prop.local(0,0,1,1,a):
                        l('18 0 110 0',NAVY,3)
                        p('82 0 101 -33 125 -29 130 0 125 27 103 34',NAVY)
                p([(45*cos(1.25664*t-1.57),45*sin(1.25664*t-1.57)) for t in range(5)],NAVY)
        im.alpha_composite(prop.finish().filter(ImageFilter.GaussianBlur(1.5)))
    bloom = Image.new('RGBA',im.size)
    d = ImageDraw.Draw(bloom)
    for _ in range(61):
        x,y,r = rng.randint(0,1600),rng.randint(0,900),rng.randint(3,57)
        if abs(x-800)<470 and y<570:
            continue
        d.ellipse((x-r,y-r,x+r,y+r),(255,237,192,rng.randint(21,88)))
    im.alpha_composite(bloom.filter(ImageFilter.GaussianBlur(7)))
    motes = Ink(1600,900)
    for _ in range([62,104,35,43,67,247,123][i]):
        x,y = rng.randrange(1600),rng.randrange(900)
        if i==5 and 185<y<490 and min(abs(x-c) for c in [215,1385,499,1101,800])<125:
            continue
        if i==6 and any(a<y<b for a,b in [(177,295),(490,647)]):
            continue
        if 260<x<1340 and 160<y<460 and rng.random()<.91:
            continue
        r = rng.uniform(.25,1.6)
        with motes.local(x,y,r,r,rng.uniform(0,6.28)):
            if i==5:
                motes.path('-4 -9 5 -12 4 10 -4 8',rng.choice([GOLD,'#1ae2dc',WHITE,'#ff7f51']))
            elif i in (1,6):
                motes.path('-12 0 Q-6 -12 13 -3 L9 -1 14 1 Q-6 10 -12 0',('#fffbf8','#ffa9b4'))
            else:
                motes.oval(0,0,1.6,1.6,WHITE)
    im.alpha_composite(motes.finish())
    if i==2:
        d = ImageDraw.Draw(im)
        for x,s in [(54,1),(1546,-1)]:
            for y,t in [(56,1),(844,-1)]:
                d.line((x+93*s,y,x,y,x,y+t*72),WHITE,width=5)
        d.ellipse((91,92,113,114),'#ff5354')
    # Low sun, lens falloff and film grain.
    y,x = np.ogrid[:900,:1600]
    sun = [254,1264,338,222,1357,710,313][i]
    wash = np.exp(-((x-sun)**2+(y-191)**2)/195000)
    vignette = 1-.21*((x-800)**2/800**2+(y-460)**2/480**2)**1.65/2
    rgb = np.asarray(im)[:,:,:3].astype('float32')
    rgb *= vignette[:,:,None]
    rgb += (255-rgb)*wash[:,:,None]*([.26,.42,.61] if i==4 else [.55,.36,.14])
    rgb += np.random.default_rng(2026+i).normal(0,1.35,(900,1600,1))
    return Image.fromarray(np.clip(rgb,0,255).astype('uint8'))

