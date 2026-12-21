"""Offline campus art pipeline. Use --check for byte-for-byte comparison."""
import argparse
import json
from shutil import copy2, rmtree
from uuid import uuid4

from art_cast import character
from art_facilities import facility
from art_memories import memory
from art_scenery import scene
from verify_art_assets import ROOT, load_data, verify


def lettering():
    """Hand-lettered strokes keep the emblem independent of system fonts."""
    glyphs = [
        'M20 4L4 33L23 31M29 20L5 57L29 52M4 79L27 70M39 9H75V41M41 25H75M34 42H84M59 42V84H49M36 52L44 58M35 78L55 66M77 51L68 59M61 57L85 78',
        'M4 14H86M27 4V23M63 4V23M9 84V31H81V84M11 81H79M23 49H67M45 40Q45 61 27 70M45 52L63 70',
        'M12 10H78M16 24H74M45 3V38M4 38H86M20 85V50H70V85H61M20 62H70M20 74H70',
        'M12 11H78M15 25H75M5 39H85M44 3Q36 43 4 59M55 27Q67 50 86 57M24 84V51H66V84M24 66H66M24 82H66',
        'M10 12L5 39M10 26H34M23 4V84M4 62L34 50M49 5Q46 21 35 34M46 19H83L79 78Q77 86 63 82M57 20Q54 47 40 56M71 20Q64 63 40 79',
        'M10 6L23 17M4 35H20V78L33 67M37 9H81M56 10L47 44M38 26H75V44M33 44H85M41 84V57H78V84M42 81H77'
    ]
    strokes = ''.join(f'<path transform="translate({n*98} 0)" d="{d}"/>' for n,d in enumerate(glyphs))
    alphabet = {
        'F':'M0 16V0H11M0 7H9', 'O':'M3 0H9L12 3V13L9 16H3L0 13V3Z',
        'T':'M0 0H12M6 0V16', 'B':'M0 0H9L11 3V6L9 8H0M9 8L12 11V14L9 16H0V0',
        'A':'M0 16L6 0L12 16M2 11H10','L':'M0 0V16H11',
        'C':'M12 1L3 0L0 3V13L3 16L12 15','D':'M0 0H7L12 4V12L7 16H0Z',
        'E':'M12 0H0V16H12M0 8H9','M':'M0 16V0L6 9L12 0V16',
        'Y':'M0 0L6 8L12 0M6 8V16'
    }
    en = ''.join(f'<path transform="translate({n*22} 0)" d="{alphabet[c]}"/>'
                 for n,c in enumerate('FOOTBALL ACADEMY') if c!=' ')
    return f"""<g fill="none" stroke-linecap="square">
      <g transform="translate(21 31)" stroke="white" stroke-width="16">{strokes}</g>
      <g transform="translate(21 31)" stroke="#076e63" stroke-width="9">{strokes}</g>
      <g transform="translate(138 176)" stroke="white" stroke-width="6">{en}</g>
      <g transform="translate(138 176)" stroke="#0a5762" stroke-width="3">{en}</g>
    </g>"""


def badge(key):
    gold = '#f2ac37'
    emerald = '#047761'
    colors = {'R':'#168c83','SR':'#2466b3','SSR':'#9d5c13'}
    w,h = (800,210) if key=='logo' else (200,200)
    body = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">
<defs>
  <linearGradient id="gold" x2="0" y2="1">
    <stop stop-color="#fff8bb"/><stop offset=".52" stop-color="#ffce50"/>
    <stop offset="1" stop-color="{gold}"/>
  </linearGradient>
  <linearGradient id="jade" x2=".3" y2="1">
    <stop stop-color="#35dfad"/><stop offset="1" stop-color="{colors.get(key,emerald)}"/>
  </linearGradient>
</defs>
<g stroke-linejoin="round">
  <path fill="url(#jade)" stroke="#064861" stroke-width="5" d="M100 12Q134 30 179 26L172 111Q166 158 100 190Q34 158 28 111L21 26Q66 30 100 12Z"/>
  <path fill="none" stroke="url(#gold)" stroke-width="5" d="M100 21Q134 38 170 35L163 110Q158 151 100 179Q42 151 37 110L30 35Q66 38 100 21Z"/>
"""
    if key=='logo':
        body += """
  <circle cx="99" cy="95" r="51" fill="white"/>
  <path fill="#163955" d="M99 74L120 88L112 112H86L78 88Z M81 48L99 43L117 48L99 58Z M48 82L62 73L57 101L48 95Z M150 82L136 73L141 101L150 95Z M62 131L76 121L87 144Z M136 131L122 121L111 144Z"/>
  <path stroke="#163955" stroke-width="3" fill="none" d="M99 48V78M55 81L82 90M143 81L116 90M70 130L87 110M128 130L111 110"/>
  <path fill="url(#gold)" d="M5 161Q98 151 199 76Q152 144 5 161Z"/>
  <g transform="translate(190 0) skewX(-9)">
    <path d="M8 153Q324 124 595 154L530 165Q340 140 8 171Z" fill="#eab040"/>
    """ + lettering() + """
  </g>"""
    elif key=='trophy':
        body += """
  <path d="M75 61H47Q48 105 87 105M125 61H153Q152 105 113 105" fill="none" stroke="url(#gold)" stroke-width="8"/>
  <path fill="url(#gold)" d="M64 49H136Q134 105 106 115V133L126 139V149H74V139L94 133V115Q66 105 64 49Z"/>
  <path fill="#fffdeb" d="M100 57L106 73H122L109 83L114 98L100 89L86 98L91 83L78 73H94Z"/>"""
    else:
        for n in range(len(key)):
            x = 100+(n-(len(key)-1)/2)*28
            body += f'<path transform="translate({x} 54)" fill="url(#gold)" d="M0 -12L4 -4L12 0L4 4L0 12L-4 4L-12 0L-4 -4Z"/>'
        body += '<path fill="url(#gold)" d="M5 74H195L178 100L191 129H9L22 100Z"/>'
        body += '<path fill="#073e52" d="M14 79H186L171 100L182 124H18L29 100Z"/>'
        for n,letter in enumerate(key):
            x = 100+(n-(len(key)-1)/2)*39
            d = ('M-13 17V-16H3Q16 -16 13 -6Q12 3 2 3H-11M3 3L14 17' if letter=='R'
                 else 'M12 -13Q-9 -22 -12 -10Q-14 -3 2 0Q18 4 11 13Q5 20 -13 14')
            body += f'<path transform="translate({x} 101) skewX(-9)" stroke="#fff4ce" stroke-width="7" fill="none" d="{d}"/>'
    return body+'\n</g></svg>\n'


def render(public):
    manifest, facilities = load_data()

    def path(rel):
        dst = public / rel
        if not dst.resolve().is_relative_to(public / 'assets'):
            raise ValueError(rel)
        dst.parent.mkdir(parents=True, exist_ok=True)
        return dst

    cast, backgrounds, anchors = {}, {}, {}
    for name, expressions in manifest['characters'].items():
        for mood, dest in expressions.items():
            img = character(name,mood)
            cast[name,mood] = img
            img.save(path(dest))
    for slot,dest in manifest['portraits'].items():
        mood = ['serious','normal','normal','happy','serious'][int(slot)%5]
        character('protagonist',mood,player=int(slot)).save(path(dest))
    print('Characters and squad rendered.',flush=True)
    for f in facilities:
        key = f['id']
        anchors[key] = dict(anchorX=128,anchorY=232,footprintW=f['width'],footprintH=f['height'],scale=1)
        facility(f).save(path(manifest['facilities'][key]))
    path(manifest['anchors']).write_text(json.dumps(anchors,indent=2)+'\n',encoding='utf-8',newline='\n')
    for key,dest in manifest['ui'].items():
        path(dest).write_text(badge(key),encoding='utf-8',newline='\n')
    print('Campus and badges rendered.',flush=True)
    for key,dest in manifest['backgrounds'].items():
        backgrounds[key] = scene(key)
        backgrounds[key].save(path(dest),quality=94,method=5)
    for key,dest in manifest['cg'].items():
        memory(key,backgrounds,cast).save(path(dest),quality=94,method=5)
    verify(public)


def install(stage, check):
    public = ROOT/'public'
    backup = ROOT/'.local'/('before-art-'+stage.name)
    changed = []
    for source in sorted(stage.rglob('*')):
        if source.is_file():
            rel = source.relative_to(stage)
            target = public/rel
            if not target.resolve().is_relative_to(ROOT/'public'/'assets'):
                raise ValueError(target)
            if not target.exists() or source.read_bytes()!=target.read_bytes():
                changed.append(rel)
    if check:
        if changed:
            raise ValueError(f'Different or missing: {changed}')
        print('All generated files match on disk byte for byte.')
        return
    for rel in changed:
        if (public/rel).exists():
            (backup/rel).parent.mkdir(parents=True,exist_ok=True)
            copy2(public/rel,backup/rel)
            if (public/rel).read_bytes()!=(backup/rel).read_bytes():
                raise IOError(backup/rel)
    if backup.exists():
        print('Backup:',backup,flush=True)
    written = []
    try:
        for rel in changed:
            target = public/rel
            target.parent.mkdir(parents=True,exist_ok=True)
            (stage/rel).replace(target)
            written.append(rel)
        verify(public)
    except BaseException:
        for rel in reversed(written):
            if (backup/rel).exists():
                copy2(backup/rel,public/rel)
            else:
                (public/rel).unlink()
        raise
    print(f'Installed {len(changed)} files.')


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true',help='regenerate privately, then compare without installing')
    args = parser.parse_args()
    stage = ROOT/'.local'/('art-'+uuid4().hex)
    stage.mkdir(parents=True)
    try:
        render(stage)
        install(stage,args.check)
    finally:
        if stage.resolve().parent == ROOT/'.local' and stage.name.startswith('art-'):
            rmtree(stage)

