import { describe, expect, it } from 'vitest';
import { assetManifest, assetSources, characterSources } from '../src/data/assetManifest';
import { endings, heroineEvents, heroineIds } from '../src/data/heroines';
import { createInitialGameState } from '../src/engine/protagonist';
import {
  bondLevel, chooseGraduationPartner, gainAffection, interactWithHeroine, passiveBonuses,
  resolveEndings, resolveHeroineChoice, selectHeroineEvent,
} from '../src/engine/heroineEngine';

const fresh = () => createInitialGameState('normal', '南中', '何小川', 'DF');
const lin = 'lin_qingxia';

describe('校园羁绊', () => {
  it('recognizes exact thresholds and grants permanent memories once', () => {
    expect([0, 19, 20, 44, 45, 74, 75, 99, 100].map(bondLevel)).toEqual([1,1,2,2,3,3,4,4,5]);
    const s = fresh();
    expect(passiveBonuses(s)).toMatchObject({
      training: .05, recovery: 6, reputation: .10, academics: 4, discount: .05, tactics: .04,
      advancedDrink: false, interview: false, scouting: false,
    });
    for (const id of heroineIds) {
      gainAffection(s, id, 100);
      gainAffection(s, id, 50);
      expect(s.heroines[id]).toMatchObject({ affection: 100, bondLevel: 5, unlockedCG: true });
    }
    expect(s.unlockedCGs).toEqual(heroineIds);
    expect(passiveBonuses(s)).toMatchObject({
      training: .20, recovery: 22, reputation: .35, academics: 14, discount: .18, tactics: .12,
      advancedDrink: true, interview: true, scouting: true,
    });
  });

  it('previews freely and commits exactly one branch without replay or overspending', () => {
    const s = fresh();
    const event = selectHeroineEvent(s, lin)!;
    expect(event.trigger).toBe(1);
    expect(() => resolveHeroineChoice(s, lin, event.id, 2)).toThrow();
    expect(s.actionPoints).toBe(10);
    expect(resolveHeroineChoice(s, lin, event.id, 1)).toBe(event.choices[1].reply);
    expect(s.heroines[lin].affection).toBe(event.choices[1].gain);
    expect(() => resolveHeroineChoice(s, lin, event.id, 0)).toThrow();
    expect(s.actionPoints).toBe(9);
    for (let i=0;i<9;i++) interactWithHeroine(s, lin);
    expect(s.actionPoints).toBe(0);
    expect(() => interactWithHeroine(s, lin)).toThrow();
    expect(s.heroines[lin].affection).toBe(event.choices[1].gain + 54);
  });

  it('can reach each of 45 distinct scenes including time-limited interruptions', () => {
    expect(new Set(heroineEvents.map(e => e.title)).size).toBe(45);
    for (const id of heroineIds) {
      const s = fresh();
      gainAffection(s, id, 100);
      s.week = 21;
      const expired = selectHeroineEvent(s, id)!;
      s.week = 25;
      expect(() => resolveHeroineChoice(s, id, expired.id, 0)).toThrow();
      s.year = 3;
      for (const [week, trigger] of [
        [21, 'spring'], [25, 1], [27, 2], [35, 'may'], [36, 3], [37, 4], [38, 5],
        [45, 'summer'], [51, 'graduation'],
      ] as const) {
        s.week = week;
        s.actionPoints = 3;
        const e = selectHeroineEvent(s, id)!;
        expect(e.trigger).toBe(trigger);
        expect(e.choices[0].reply).not.toBe(e.choices[1].reply);
        expect(assetManifest.backgrounds[e.scene]).toBeTruthy();
        resolveHeroineChoice(s, id, e.id, 0);
      }
      expect(selectHeroineEvent(s, id)).toBeUndefined();
      expect(s.heroines[id].completedEvents).toHaveLength(9);
    }
  });

  it('resolves both axes, with graduation choice taking precedence over a group ending', () => {
    const s = fresh();
    expect(resolveEndings(s)).toEqual({ competitive: '绿茵初梦', emotional: '绿茵孤狼' });
    s.leaguePodium = true;
    expect(resolveEndings(s).competitive).toBe('青春无悔');
    for (const tier of ['city_cup', 'national_cup', 'world_cup'] as const) {
      s.trophies.push(tier);
      expect(resolveEndings(s).competitive).toBe(endings.competitive[tier]);
    }
    for (const id of heroineIds) gainAffection(s, id, 75);
    expect(resolveEndings(s).emotional).toBe('青春全家福');
    gainAffection(s, lin, 25);
    expect(resolveEndings(s).emotional).toBe(endings.emotional[lin]);
    expect(() => chooseGraduationPartner(s, lin)).toThrow();
    s.year = 3;
    s.week = 51;
    expect(() => chooseGraduationPartner(s, 'bai_ruoxi')).toThrow();
    for (const id of heroineIds) {
      gainAffection(s, id, 25);
      chooseGraduationPartner(s, id);
      expect(resolveEndings(s)).toEqual({ competitive: '世界之巅', emotional: endings.emotional[id] });
    }
    chooseGraduationPartner(s, null);
    expect(resolveEndings(s).emotional).toBe('青春全家福');
  });
});

it('provides relative asset paths and deterministic inline fallback candidates', () => {
  const { portraits, facilities, cg, backgrounds } = assetManifest;
  expect([portraits, facilities, cg, backgrounds].map(map => Object.keys(map).length)).toEqual([24,24,7,8]);
  const normal = './assets/characters/lin_qingxia/normal.png';
  const fallback = expect.stringMatching(/^data:image\/svg\+xml,/);
  expect(characterSources(lin, 'surprised')).toEqual([normal, fallback]);
  expect(characterSources(lin, 'shy')).toEqual([normal.replace('normal', 'shy'), normal, fallback]);
  expect(assetSources(portraits['01'])).toEqual(['./assets/portraits/players/01.png', fallback]);
  expect(assetSources()).toEqual([fallback]);
});
