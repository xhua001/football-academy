"""Layered cel art. All design coordinates use the 768 x 1024 character sheet."""
from contextlib import contextmanager
from functools import lru_cache
import math
import random
import re

from PIL import Image, ImageColor, ImageDraw, ImageOps


def mix(a, b, f):
    return '#' + ''.join('%02x' % round(x + (y - x)*f)
                         for x, y in zip(ImageColor.getrgb(a), ImageColor.getrgb(b)))


@lru_cache(maxsize=4096)
def curve(s):
    """Single open or closed contour with absolute L, Q, C segments."""
    seq = iter(re.findall(r'[LQC]|-?[0-9.]+', s))
    def point():
        return float(next(seq)), float(next(seq))
    pts = [point()]
    for cmd in seq:
        start = pts[-1]
        if cmd == 'L':
            pts.append(point())
        elif cmd in ('C', 'Q'):
            ctrls = [start] + [point() for _ in range(3 if cmd == 'C' else 2)]
            for n in range(1, 29):
                t = n/28
                q = ctrls
                while len(q) > 1:
                    q = [((1-t)*x+t*u, (1-t)*y+t*v) for (x,y),(u,v) in zip(q,q[1:])]
                pts.append(q[0])
        else:
            pts.append((float(cmd), float(next(seq))))
    return pts


class Ink:
    def __init__(self, w=768, h=1024, aa=2):
        self.aa = aa
        self.size = (w,h)
        self.im = Image.new('RGBA', (w*aa,h*aa))
        self.d = ImageDraw.Draw(self.im)
        self.tr = (aa, 0, 0, aa, 0, 0)

    @contextmanager
    def local(self, x=0, y=0, sx=1, sy=1, tilt=0):
        old = self.tr
        a,b,c,d,e,f = old
        u,v = math.cos(tilt),math.sin(tilt)
        self.tr = ((a*u+c*v)*sx, (b*u+d*v)*sx, (c*u-a*v)*sy, (d*u-b*v)*sy,
                   a*x+c*y+e, b*x+d*y+f)
        try:
            yield
        finally:
            self.tr = old

    def path(self, pts, color=None, edge=None, width=2.6):
        a,b,c,d,e,f = self.tr
        if isinstance(pts,str):
            pts = curve(pts)
        xy = [(round(a*x+c*y+e),round(b*x+d*y+f)) for x,y in pts]
        if isinstance(color,tuple):
            x,y,x2,y2 = (
                min(p[0] for p in xy), min(p[1] for p in xy),
                max(p[0] for p in xy)+1, max(p[1] for p in xy)+1)
            mask = Image.new('L',(x2-x,y2-y))
            ImageDraw.Draw(mask).polygon([(i-x,j-y) for i,j in xy],255)
            grad = Image.new('RGB',(1,len(color)))
            grad.putdata([ImageColor.getrgb(t) for t in color])
            self.im.paste(grad.resize(mask.size, Image.Resampling.BILINEAR),(x,y),mask)
        elif color:
            self.d.polygon(xy,color)
        if edge:
            self.d.line(xy + ([xy[0]] if color else []),edge,round(self.aa*width),joint='curve')

    def line(self, pts, color, w=2):
        self.path(pts,None,color,w)

    def oval(self, x,y,rx,ry,color,edge=None,w=2):
        self.path([(x+rx*math.cos(i*math.pi/32),y+ry*math.sin(i*math.pi/32))
                   for i in range(64)],color,edge,w)

    def light(self, x,y,r,col,opacity,ratio=1):
        a,b,c,d,e,f = self.tr
        w,h = round(abs(a*r)),round(abs(d*r*ratio))
        glow = Image.new('RGBA',(2*w,2*h),col)
        mask = Image.radial_gradient('L').resize(glow.size)
        glow.putalpha(mask.point(lambda i: int(opacity*max(0,1-i/180)**2)))
        self.im.alpha_composite(glow,(round(a*x+c*y+e)-w,round(b*x+d*y+f)-h))

    def finish(self):
        return self.im.resize(self.size,Image.Resampling.LANCZOS)


WHITE = '#fffefa'
INK = '#302038'
GOLD = '#ffcf69'
SKY = '#bdf6ff'
NAVY = '#203657'
PAPER = ('#fffcf5','#eef7ff','#c2d2ee')
HAIR = [
    ('#603046','#99473c','#d4774b','#ffcb84','#aa4d24'),
    ('#282146','#423870','#735d9b','#c7aff9','#7455a5'),
    ('#9f4332','#de7631','#ffb940','#fff4a3','#168f87'),
    ('#151833','#273053','#4a5685','#9cadde','#96344a'),
    ('#436380','#72afb9','#c5ede8','#fffffa','#078c9c'),
    ('#121630','#273155','#47517c','#87bcec','#12848c'),
]
SKINS = [
    ('#fff0df','#ffd9c5','#eea294','#944e54'),
    ('#ffdfba','#f9bf91','#cd7963','#773c3d'),
    ('#d79b70','#bc7450','#994835','#522839'),
    ('#ac664b','#8e4837','#73332e','#401f32'),
]


def eyewear(g, style):
    for s in [-1,1]:
        with g.local(384,287,s):
            if style == 1:
                lens = '9 -10 C16 -40 93 -46 118 -26 C130 31 97 53 48 47 Q11 46 9 -10'
            else:
                lens = '11 -18 Q69 -31 120 -24 L113 15 Q102 40 42 32 Q13 33 11 -18'
            g.line(lens,'#553551' if style == 1 else NAVY,4)
            g.line('113 -19 143 -32',INK,6)
            g.line('10 -10 Q4 -15 -1 -15',INK,4)
            g.line('93 -21 109 -19',WHITE,3)
            g.path('92 22 112 -9 105 16',SKY)


def face(g, i, mood, hair, skin, boy, glasses):
    p, l, o = g.path, g.line, g.oval
    hi,mid,shade,rim = skin
    dark,_,_,_,iris = hair
    for s in [-1,1]:
        with g.local(384,0,s):
            p('132 282 C172 248 184 305 145 332 Q135 342 122 325',mid,rim)
            p('139 295 Q174 263 149 309 L139 317 146 298',shade)
    jaw = ('528 330 Q524 368 406 427 Q384 438 362 427 Q244 368 240 330'
           if boy else '525 316 C518 365 406 424 390 426 Q384 429 375 425 C345 412 249 366 243 316')
    p('231 233 C230 42 527 39 537 233 L'+jaw, (mid,hi,hi,mid),rim,3)
    p('236 273 Q254 113 345 150 L478 138 533 236 518 303 485 230 496 252 437 208 456 246 377 193 394 238 338 204 273 256 292 216',mix(shade,mid,.66))
    narrow = boy or i in (1,3,4)
    for s in [-1,1]:
        with g.local(384,0,s):
            if not boy or mood == 'shy':
                g.light(86,333,60,'#ff5063',220 if mood=='shy' else 95,.48)
            if mood == 'shy':
                for x in range(58,115,10):
                    l([(x,325),(x-6,337)],'#e97370',1.5)
            brow = {'serious':'24 258 Q76 223 112 223 Q85 213 35 245',
                    'shy':'27 223 Q54 244 106 239 Q78 250 24 231',
                    'happy':'25 240 Q55 207 106 224 Q54 199 25 233'}.get(
                         mood,'26 237 Q71 212 108 235 Q72 220 28 244')
            if boy and mood=='normal':
                brow = '22 251 Q66 229 110 221 L64 224 25 240'
            p(brow,dark,dark,3 if boy else 1.3)
            sy = (.71 if boy else .84 if narrow else 1) * (.84 if mood=='serious' else 1)
            with g.local(68,289, .94 if boy else 1,sy, -.11 if narrow else -.02):
                if mood == 'happy':
                    p('-39 8 Q4 -52 49 -17 L40 -17 48 -25 30 -20 Q-13 -41 -39 8',INK,INK,2)
                    l('-32 10 Q-2 -28 36 -10',rim,1.5)
                    continue
                p('-40 -3 Q-9 -39 36 -19 C45 15 19 35 -18 26 Q-36 22 -40 -3',('#bcaaba',WHITE,WHITE))
                dx = -4 if mood!='shy' else -2+12*s
                with g.local(dx,2 if mood=='shy' else 0):
                    o(0,0,22.5,28,(INK,iris,mix(iris,GOLD,.55)),INK,2.8)
                    o(0,-4,12,20,mix(INK,iris,.22))
                    p('-19 8 Q-4 31 19 7 Q6 39 -19 8',mix(iris,WHITE,.58))
                    for t in (-1,1):
                        l([(16*t,5),(18*t,10)],mix(iris,SKY,.6),2)
                    o(-10*s,-11,7,7,WHITE)
                    o(11*s,10,3.5,4,WHITE)
                    o(-4,20,3,2,'#fffbb9')
                p('-41 0 C-31 -27 2 -43 32 -28 L50 -33 43 -24 55 -25 36 -10 Q34 8 28 10 L31 -14 C9 -32 -25 -20 -41 0',INK,INK,1.8)
                l('-33 -20 Q-9 -46 24 -34',rim,1.5)
                l('14 24 23 19',INK,2)
                l('-23 24 -13 27',rim,1.5)
                if not boy:
                    p('22 -26 37 -41 32 -26',INK)
                    l('26 18 32 16',INK,1.5)
                    o(34,9,2.5,2,WHITE)
    if glasses:
        eyewear(g,1 if i==1 else 2)
    p('384 319 378 336 388 340 382 335',shade)
    l('381 335 384 337',rim,1.6)
    o(384,326,2.5,3,WHITE)
    if mood=='happy':
        p('350 361 Q384 369 418 361 Q386 422 350 361','#a23d4e',rim,2)
        p('363 376 Q384 369 405 376 Q386 402 363 376','#ff9b93')
        p('353 362 Q382 368 415 362 L409 368 Q381 373 358 368',WHITE)
    elif mood=='serious':
        l('358 377 Q382 367 409 375',rim,3)
    elif mood=='shy':
        l('370 371 Q377 375 384 372 Q390 370 396 374',rim,2.4)
    else:
        l('352 365 Q379 382 415 362' if i not in (1,3,4) else '363 369 Q385 378 404 367',rim,2.4)
    o(384,386 if mood!='happy' else 398,6,1.6,hi)
    if i==1 and not boy:
        o(477,339,2,2,INK)


def hair_back(g,i,hair,boy):
    p,l,o = g.path,g.line,g.oval
    deep,base,light,shine,_ = hair
    edge = mix(deep,INK,.5)
    if not boy:
        if i in (0,4):
            with g.local(0 if i==0 else 768,0,1 if i==0 else -1):
                p('411 122 C562 -75 706 76 655 290 C626 404 585 528 752 557 Q712 579 652 555 Q682 598 741 605 C517 681 526 394 545 368 C521 502 527 581 621 647 C469 590 480 474 508 304', (light,base,deep,base),edge,3)
                p('494 84 C615 116 489 317 568 544 C518 356 697 188 548 89',deep)
                l('510 68 C742 5 604 417 675 467',light,2)
                l('609 117 C654 225 500 455 672 583',light,3)
                l('540 49 C797 6 544 448 740 520',base,1.6)
                p('499 111 C653 28 653 171 644 198 Q617 82 545 148',light)
                p('523 60 Q566 28 602 64 L573 54 589 69',shine)
                if i==0:
                    for s in (1,-1):
                        with g.local(506,112,s,1,.34):
                            p('0 5 Q45 -60 90 -56 L84 6 Q46 -3 0 22',('#ff8283','#ca274d'),edge)
                            p('6 15 Q72 47 78 166 L52 139 32 157 Q60 82 6 15','#d7344a',edge)
                            p('15 8 75 -30 66 -10','#9e1e42')
                    o(506,112,19,18,'#ea355b',edge)
                else:
                    p('454 53 525 35 581 149 500 133',NAVY,edge)
                    l('530 56 566 134',GOLD,5)
        if i in (1,2,3):
            end = [
                '', 'C608 385 472 635 727 779 Q642 778 602 720 Q635 795 710 833 Q499 809 407 743 L244 796 Q186 791 85 843 Q179 764 190 642 Q146 739 42 744 C219 629 178 414 210 250',
                'Q550 395 624 391 Q584 427 546 408 Q533 447 469 451 L316 448 Q225 467 192 415 Q226 408 223 376 Q186 416 149 388 Q191 377 205 237',
                'L570 704 524 755 518 671 504 762 221 712 215 618 206 697 191 686 209 236'
            ][i]
            p('209 241 C170 -10 558 -10 559 236 '+end,(base,deep,deep,base),edge,3)
            if i==1:
                l('545 204 C592 377 506 599 690 702',light,3)
                l('213 265 C178 471 249 676 49 713',base)
                p('237 283 Q270 630 113 778 Q224 694 237 283',light)
    p('243 334 C136 98 301 42 359 53 Q525 24 561 185 Q576 296 518 350 L441 277 302 260',deep,edge)


def fringe(g,i,hair,boy,v):
    p,l,o = g.path,g.line,g.oval
    deep,base,light,shine,_ = hair
    edge = mix(deep,INK,.5)
    grad = (light,base,base,deep)
    if boy:
        rng = random.Random(39+v)
        style = v%6
        # Swept, tousled, undercut, coiled, parted, and high spiked silhouettes.
        pts = [(242,317),(200,232)]
        for k in range(15):
            t = (k-7)*.205
            x,y = 384+171*math.sin(t),217-147*math.cos(t)
            if style==3:
                o(x,y,38+rng.randrange(8),37,base,deep,3)
            else:
                length = rng.uniform(10,41) * [1,.85,.47,0,.4,1.13][style]
                pts.extend([(x,y),(x+math.sin(t)*length-34+9*style+7*math.cos(k),y-math.cos(t)*length-14)])
        pts += [(565,247),(526,315),(483,179),(372,161),(273,182)]
        p(pts,grad,edge,3)
        for s in [-1,1]:
            with g.local(384,0,s):
                p('114 142 Q197 165 177 269 L162 248 139 319 127 257 105 189',deep,edge)
                p('109 153 Q151 184 153 244 L125 205 133 253 90 187',base)
        if v in (1,7,12,18,22):
            p('227 181 Q379 140 543 170 L529 214 Q384 184 236 223',('#fffdeb','#99b9db'),edge)
            l('233 208 Q381 170 535 201',hair[4],7)
        else:
            p('224 189 Q345 57 523 175 L489 212 448 195 369 176 307 216 280 194 233 246',base)
        for n in range(7):
            x = 257+41*n
            dx = [-55,rng.randint(-32,30),30,-12,(-36 if n<3 else 35),-29][style]
            y = [236,253,207,217,241,198][style]-rng.randrange(36)
            if v in (1,7,12,18,22):
                y-=30
            if n==3 and style in (0,1,2,4):
                y+=41
            with g.local(x,0):
                p(f'-21 122 Q-44 187 {dx} {y} Q21 176 36 98',grad)
                l(f'-28 144 Q-35 179 {dx} {y} Q{dx+20} {y-24} 24 141',edge,1.8)
                p(f'-10 121 Q-9 171 {dx} {y-8} L0 155',light)
                if style==3:
                    o(1,145+rng.randint(-15,10),27,25,(light,base))
    else:
        # Face framing locks and individually cut bangs.
        p('211 239 C184 145 245 28 374 54 C490 24 602 138 549 260 L514 230 Q460 120 369 153 Q275 136 211 239',grad,edge)
        for s in (-1,1):
            with g.local(384,0,s):
                end = [444,629,378,380,352][i]
                if i==3:
                    lock = '110 158 Q153 292 113 381 L160 363 Q186 204 150 136'
                else:
                    lock = f'95 122 Q153 188 132 292 Q118 {end-45} {92 if i!=1 else 157} {end} Q185 {end-73} 169 234 Q181 169 134 119'
                p(lock,(base,deep,base),edge,2)
                l(f'128 162 Q169 222 137 {end-36}',light,2)
                if i!=3:
                    l('106 173 Q145 229 120 321',deep,1.5)
        if i==3:
            p('229 222 Q245 64 382 74 Q503 63 537 211 L480 217 468 175 469 218 393 220 381 186 383 220 323 217 316 202 314 218',grad)
            l('229 222 314 218 316 202 323 217 383 220 381 186 393 220 469 218 468 175 480 217 537 211',edge)
            for x in range(264,530,39):
                l(f'{x} 207 Q{x} 132 378 78',mix(light,base,.6),1.3)
        elif i in (1,4):
            with g.local(768 if i==4 else 0,0,-1 if i==4 else 1):
                p('341 91 C302 125 222 170 245 281 Q258 213 309 172 L274 239 Q332 209 352 133',grad)
                p('327 97 C336 205 419 226 472 241 Q428 208 410 180 Q458 234 539 252 Q505 211 485 147 L510 200 Q511 95 422 78',grad)
                l('329 111 Q344 214 472 241 Q423 205 410 180 Q478 245 539 252',edge)
                l('342 110 Q329 209 274 239 L309 172 Q254 222 245 281',edge)
                p('355 92 Q411 161 469 188 Q376 171 355 92',light)
                l('353 114 Q379 204 462 224',light)
                l('312 117 Q219 197 230 269',light)
                l('352 93 Q343 186 405 245',base,2)
        else:
            with g.local(768 if i==2 else 0,0,-1 if i==2 else 1):
                p('231 267 Q218 97 352 80 C432 55 546 105 542 264 Q497 241 452 162 Q449 216 495 251 Q436 241 401 180 Q407 209 429 227 Q392 225 377 197 Q364 254 345 272 L347 205 Q323 238 289 248 Q320 206 314 172 Q297 220 231 267',grad)
                l('236 263 Q297 220 314 172 Q320 206 289 248 Q323 238 347 205 L345 272 Q364 254 377 197 Q392 225 429 227 Q407 209 401 180 Q436 241 495 251 Q449 216 452 162 Q497 241 542 264',edge)
                p('363 104 Q344 153 356 227 Q382 160 363 104',mix(light,base,.58))
                l('378 128 Q375 195 406 232',base)
                l('306 120 Q277 217 243 249',light)
                l('416 96 Q420 190 461 214',light,3)
                l('363 86 Q386 13 439 33 Q389 29 377 93',base,2)
    # A broken band of reflected sky follows the curvature of the crown.
    for s in (-1,1):
        with g.local(384,0,s):
            p('20 72 Q126 71 158 183 Q115 112 20 72',mix(shine,light,.28))
            for x,w in [(45,8),(57,25),(86,17),(108,6),(123,11)]:
                y = 128+x*x*.0019
                p([(x,y),(x+w,y+.3*w),(x+w-11,y+12),(x+w-10,y+6),(x-6,y+7)],shine if x==57 else light)
            l('16 66 Q142 69 168 195',shine,1.3)
            l('34 52 Q151 43 178 200',base,1.5)
    if i==2:
        for y in (182,201):
            l([(476,y),(532,y-14)],edge,12)
            l([(476,y),(532,y-14)],'#fff8af',7)
        o(489,183,10,10,'#ff6b54',WHITE)
    if i==3:
        for x in (249,269):
            p([(x,128),(x+7,143),(x,159),(x-7,143)],GOLD,edge,1)


def crest(g,x,y,scale=1):
    with g.local(x,y,scale,scale):
        g.path('-27 -27 Q0 -18 27 -27 L23 10 Q19 22 0 31 Q-20 22 -23 10',NAVY,GOLD,3)
        g.path('-18 -15 17 -15 12 8 0 21 -14 10','#18b398')
        g.path('-22 6 12 -11 3 1 18 0 -10 16 0 5',WHITE)
        g.oval(0,-33,4,4,GOLD)


def whistle(g,x,y):
    with g.local(x,y,1,1,-.2):
        g.oval(0,0,8,11,None,INK,4)
        g.path('-7 7 10 7 12 44 -10 44',('#fffcda','#68a5b7'),INK)
        g.oval(1,43,17,16,'#b2d0d6',INK)
        g.oval(5,43,11,11,NAVY,WHITE)
        g.line('-7 17 9 17',INK,5)


def costume(g,i,skin,jersey,boy,captain,awake,kit_has_whistle):
    p,l,o = g.path,g.line,g.oval
    hi,mid,shade,rim = skin
    jacket = i in (1,2,3)
    sports = i in (4,5)
    base,accent = jersey
    shadow = mix(base,NAVY,.45) if i not in (3,4) else '#151f3d'
    lit = mix(base,WHITE,.36)
    pale = mix(base,'#6a82ae',.39)
    mat = (lit,base,base,pale)
    # Neck and cast shadow under the chin.
    p('332 375 Q343 465 300 471 L247 509 384 650 531 515 464 466 Q429 453 436 368', (shade,mid,hi),rim)
    p('335 391 435 380 435 444 342 477',shade)
    l('306 487 368 502',shade)
    l('460 487 400 502',shade)
    # Sleeves, separate short-sleeve undersides, and gathered folds.
    for s in [-1,1]:
        with g.local(384,0,s*(1.23 if boy else 1)):
            if not jacket and i!=4:
                p('147 679 245 663 265 823 286 1036 167 1040 165 873 Q152 788 147 679',(shade,mid,hi),rim)
                p('157 684 248 690 253 749 188 763 172 929',shade)
            shape = ('93 480 Q216 514 221 559 L259 676 267 697 247 712 145 735 115 634'
                     if not jacket and i!=4 else
                     '83 479 Q209 513 223 563 L236 641 250 800 268 841 258 866 276 927 263 957 270 1040 145 1040 128 846 111 638')
            p(shape,mat,NAVY,3)
            p('117 600 172 661 164 624 212 684 226 692 158 721',shadow)
            if jacket or i==4:
                p('147 682 212 798 185 780 242 838 182 808 209 852 152 926',shadow)
                p('176 937 253 871 218 918 252 910 166 984',pale)
                l('217 837 250 852 237 864',shadow,3)
                l('196 553 Q211 584 223 704',lit,6)
            else:
                p('139 678 260 658 267 700 149 734',accent,NAVY,2)
                l('155 714 262 687',WHITE,4)
            if sports or i==0:
                p('52 464 Q201 488 220 551 L236 643 211 648 192 569 Q176 540 69 526',accent,NAVY,2)
                l('97 494 Q190 518 206 560 L225 634',WHITE,6)
                l('135 517 Q192 538 196 568 L215 630',WHITE,3)
            if s==1 and (i==3 or captain):
                with g.local(199,650,1,1,-.19):
                    p('-55 -42 Q0 -34 56 -42 L63 33 Q0 47 -60 33',('#ffe376','#ed8623') if awake else ('#ff696a','#bc133b'),INK)
                    for y in [-34,26]:
                        l([(-54,y),(0,y+6),(56,y)],WHITE,3)
                    if captain:
                        l('14 -15 Q-13 -27 -15 0 Q-12 24 15 14',WHITE,8)
                    else:
                        p('0 -26 6 -7 26 -7 10 5 16 24 0 13 -16 24 -10 5 -26 -7 -6 -7',GOLD)
    # Pleats at the lower crop.
    p('237 859 535 859 611 1040 156 1040',(NAVY,'#425886'),INK)
    for n in range(-3,4):
        x = 384+n*42
        p([(x,900),(x+n*13,1035),(x+n*20+18,1035)],INK)
        l([(x-1,900),(x+n*13-3,1035)],'#7286ac')
    uniform = '323 449 194 524 C228 623 178 633 220 727 L240 816 217 898 Q378 945 551 898 L528 816 548 727 C590 633 540 623 574 524 L445 449 Q384 590 323 449'
    if sports:
        uniform = '314 450 190 509 164 567 197 788 172 862 194 865 166 1040 602 1040 577 865 597 862 570 788 604 567 578 509 454 450 Q390 591 314 450'
    p(uniform,PAPER if jacket else mat,NAVY,3)
    for s in [-1,1]:
        with g.local(384,0,s):
            fold = '#b8c9e7' if jacket else pale
            p('162 574 Q120 663 149 686 L116 675 159 717 63 781 131 751 147 798 152 730 Q178 664 162 574',fold)
            p('130 773 41 850 141 806 127 843 149 837',fold)
            p('129 855 94 902 154 876',shadow if sports else fold)
            if sports:
                p('176 604 188 755 171 791 198 831 174 853 199 1034 140 1034 140 791',shadow)
                p('172 658 175 755 157 813 158 1024 147 1024 145 796',accent)
            if jacket:
                p('71 452 192 512 Q158 614 180 702 L162 794 209 1034 16 1034 12 838 53 655',mat,NAVY)
                p('167 642 152 761 66 836 139 810 87 859 167 818',shadow)
                p('63 453 136 487 115 546 151 554 28 826',shadow)
                if i!=2:
                    p('59 449 123 478 97 528 137 546 22 808', (lit,base),NAVY)
                    l('121 549 38 765',accent,2)
                else:
                    l('58 477 12 815 23 1034',shadow,16)
                    l('58 477 12 815 23 1034',lit,8)
                l('83 912 156 895',shadow,14)
                l('83 908 155 891',lit,6)
    if not sports:
        l('384 541 384 911','#a0afcb',3)
        for y in range(638,900,59):
            o(396,y,5,5,WHITE,'#91a2bb',1.5)
        collar = '#1862ac' if i==0 else WHITE
        for s in [-1,1]:
            with g.local(384,0,s):
                p('0 516 53 439 89 470 53 572',('#dae4ff','#7087a0'),NAVY)
                p('0 514 53 435 90 467 54 557',collar,NAVY)
                l('12 513 52 544 81 468',WHITE if i==0 else '#abc2d3',3)
        if i in (2,3):
            for s in (-1,1):
                with g.local(384,530,s):
                    p('0 16 35 125 64 97 22 11','#a32149',INK)
                    p('5 -13 Q54 -51 74 -36 L66 29 Q42 37 5 10',('#ff8071','#b6214d'),INK)
                    p('6 0 53 -20 32 1 52 11','#972045')
            p('368 514 401 514 398 547 370 547','#ec4860',INK)
            o(384,531,9,11,GOLD,INK)
    else:
        if i==4:
            p('294 494 302 410 331 426 386 536 437 424 473 410 475 493 384 580',NAVY,INK)
            l('301 421 384 556 466 421',accent,7)
            l('384 553 384 1024',WHITE,5)
            l('390 559 390 1024',INK,3)
            p('389 556 402 599 382 601',GOLD,INK)
        else:
            l('307 465 Q380 613 461 465',shadow,35)
            l('307 465 Q380 613 461 465',accent,24)
            l('307 465 Q380 613 461 465',WHITE,5)
            if captain:
                for x in (332,407):
                    p([(x-16,737),(x+14,706),(x+34,706),(x+34,856),(x+5,856),(x+5,744),(x-16,760)],WHITE,NAVY)
            for s in [-1,1]:
                with g.local(384,0,s):
                    l('32 581 130 545 160 548',lit,4)
                    p('52 700 153 666 114 676 143 644',pale)
                    l('87 943 154 891',lit,4)
    crest(g,492,607,.9)
    if i in (0,4) and kit_has_whistle:
        l('309 469 383 715 459 469',INK,7)
        l('310 470 383 715 459 470','#64d8de',2)
        whistle(g,383,715)
    if i==1:
        l('323 448 C224 426 221 683 258 706 Q312 787 347 666 Q351 640 330 579',NAVY,11)
        l('256 690 Q313 782 346 658 L331 583','#80bcc6',6)
        l('447 450 Q552 474 525 715',NAVY,12)
        for x,y,r in [(331,585,10),(526,717,29),(526,717,19),(526,717,8)]:
            o(x,y,r,r,(WHITE,'#50accf'),NAVY,3)
        p('432 768 527 755 532 815 437 827',WHITE,NAVY)
        l('458 780 463 811','#159a99',10)
        l('445 797 476 793','#159a99',10)
        for y in (779,789,799):
            l([(488,y),(517,y-4)],NAVY,2)
    if i==2:
        for s in (-1,1):
            with g.local(384,0,s):
                l('97 480 Q133 552 90 748',INK,23)
                l('97 480 Q133 552 90 748','#ea6051',11)
                l('97 480 Q133 552 90 748',INK,7)
        with g.local(384,797,1,1,-.09):
            p('-118 -55 -39 -55 -28 -81 29 -81 42 -54 112 -54 112 60 -118 60',(NAVY,'#171729'),INK,5)
            l('-110 -48 -33 -48 -25 -72 20 -72','#8199ae',4)
            p('-111 -42 -67 -42 -67 54 -111 54','#34435a',INK)
            p('-99 -66 -71 -66 -71 -55 -99 -55',NAVY,INK)
            o(-92,-25,7,7,'#ff6951')
            for r,c in [(65,NAVY),(56,'#475b72'),(48,'#152238'),(36,'#3382a8'),(30,'#202340')]:
                o(7,7,r,r,c,INK,4)
            o(-6,-5,11,9,SKY)
            o(23,21,5,4,'#64d7c5')
    if i in (0,3):
        with g.local(234 if i==0 else 517,833,1 if i==0 else -1,1,-.17 if i==0 else .19):
            p('-107 -130 102 -130 102 174 -107 174',('#387ac0','#234581') if i==0 else ('#376768','#153653'),INK,4)
            if i==0:
                p('-94 -112 90 -112 90 153 -94 153',('#fff8e8','#dee6ef'),INK)
                for y in range(-74,131,22):
                    l([(-74,y),(67,y)],'#99b3cb')
                p('-41 -95 -41 -141 42 -141 42 -95',('#effaff','#6790ad'),INK)
                for x,y in [(-49,39),(-5,-13),(49,10),(19,60)]:
                    o(x,y,7,7,'#d85058')
                l('-49 39 -5 -13 49 10 19 60','#276caa',3)
            else:
                l('-81 -128 -81 174',GOLD,4)
                p('-58 -85 77 -85 77 -28 -58 -28',GOLD,INK)
                l('-41 -57 58 -57',NAVY,5)
            # Bent forearm and fingers gripping the spine.
            p('-104 106 Q-149 69 -121 25 L-98 -19 Q-92 -26 -84 -17 L-91 8 -44 -4 Q-31 -4 -34 9 L-66 25 -29 16 Q-17 19 -24 31 L-58 46 -29 39 Q-18 43 -27 54 L-60 68 -39 65 Q-29 69 -39 80 L-85 109', (hi,mid,shade),rim)
            p('-148 232 -137 70 -74 101 -47 241',mat,NAVY)
            l('-137 84 -78 116',accent,6)


CAST = ['lin_qingxia','su_wanqing','chen_zhiyao','gu_mingyue','bai_ruoxi','protagonist','awakened']
KITS = [('#f5fcff','#1766c6'),('#f7ffff','#38c0cf'),('#ffc888','#d47342'),
        ('#30446e',GOLD),('#233956','#3acfc1'),('#088f86',WHITE)]
PLAYER_COLORS = ['#2e2841','#693539','#be5c34','#344464','#86654c','#233333',
                 '#9b303c','#363558','#d49943','#241d36','#574132','#456e7d',
                 '#535473','#a64932','#313347','#6e342d','#b5bcc3','#633655',
                 '#796149','#186278','#442842','#aa7642','#4b4f78','#283a4d']


def character(name,mood='normal',player=0,running=False,team=False):
    g = Ink()
    i = min(5,CAST.index(name))
    boy = i==5
    awake = name=='awakened'
    hair = HAIR[i]
    kit = KITS[i]
    skin = SKINS[0]
    variant = 6
    glasses = i in (1,3)
    if player:
        variant = player-1
        shade = PLAYER_COLORS[variant]
        kit = [('#1e65a5',WHITE),('#c82e47',GOLD),('#ffe274','#1e5178'),
               ('#2d365f','#3adccf'),('#f1fcff','#2172a2'),('#138981',GOLD),
               ('#853e6a',WHITE)][variant%7]
        skin = SKINS[[0,1,0,3,1,0,0,2,0,2,1,0,1,0,0,3,1,0,1,0,2,0,0,1][variant]]
        hair = (mix(shade,INK,.54),shade,mix(shade,'#ffcf95',.28),
                mix(shade,WHITE,.55),['#5586cd','#ae6e3d','#28827e','#894842'][variant%4])
        glasses = player in (3,9,18,23)
    if team:
        kit = KITS[5]
    if awake:
        kit = ('#09576a',GOLD)
        hair = ('#813b26','#d37c20','#ffcb3b','#fffcd6','#ea8a16')
        g.light(384,472,390,'#ffc113',250,1.32)
        for s in [-1,1]:
            with g.local(384,0,s):
                g.path('197 947 Q390 815 363 496 L323 580 Q374 351 258 168 Q299 318 230 411 L183 103 111 607',('#fffbd4','#ffbd27','#fff8a7'))
                g.path('263 789 Q374 663 306 360 Q305 499 241 595 L239 456 126 710',('#ffec6d',WHITE,GOLD))
    hair_back(g,i,hair,boy)
    costume(g,4 if running else i,skin,('#eefafa','#53a5c3') if running else kit,boy,boy and not player,awake,not running)
    face(g,i,mood,hair,skin,boy,glasses)
    fringe(g,i,hair,boy,variant)
    if not team and player in (1,12,17,24):
        with g.local(176,462,1.15,1.15,-.18):
            g.path('-55 85 -59 10 -42 -32 35 -38 78 15 66 62 43 88 50 147 -45 147',PAPER,NAVY,4)
            for n in range(4):
                with g.local(-44+n*28,0):
                    g.path('-14 15 -14 -43 Q-12 -64 11 -54 L14 -2 9 7',PAPER,NAVY,3)
                    g.line('-12 -27 11 -27',kit[0],8)
            g.path('-52 70 43 78 48 120 -44 114',kit[0],NAVY)
            g.path('32 2 Q52 -37 68 -20 L84 20 44 60 10 51',PAPER,NAVY)
    if awake:
        rng = random.Random(488)
        for _ in range(56):
            x = 384+rng.choice([-1,1])*rng.randrange(164,352)
            y,r = rng.randint(102,980),rng.randrange(4,15)
            g.light(x,y,30,'#ffed62',174)
            g.path([(x-r*.52,y),(x,y-r*1.8),(x+r*.52,y),(x,y+r*1.8)],'#fffac0',GOLD,1)
    if player and not team:
        tile = g.im.crop((128,0,1408,1280))
        if variant%4 in (0,3):
            tile = ImageOps.mirror(tile)
        return tile.resize((512,512),Image.Resampling.LANCZOS)
    return g.finish()

