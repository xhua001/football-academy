import {
  bondThresholds, endings, heroineEvents, heroineIds, heroines,
  type BondLevel, type Festival, type HeroineId,
} from '../data/heroines';
import { recordAlbumMemory } from './cheerAndAlbumEngine';
import type { GameState, HeroineState } from './types';

export function createHeroines(): Record<HeroineId, HeroineState> {
  const initial = (id: HeroineId): HeroineState => ({
    id, affection: 0, bondLevel: 1, completedEvents: [], unlockedCG: false,
  });
  return Object.fromEntries(heroineIds.map(id => [id, initial(id)])) as Record<HeroineId, HeroineState>;
}

export function bondLevel(affection: number): BondLevel {
  return Math.max(1, bondThresholds.filter(min => affection >= min).length) as BondLevel;
}

export function gainAffection(state: GameState, id: HeroineId, amount: number) {
  if (state.completed || !Number.isFinite(amount) || amount < 0) throw new Error('无法增加好感');
  const h = state.heroines[id];
  h.affection = Math.min(100, h.affection + amount);
  h.bondLevel = bondLevel(h.affection);
  if (h.bondLevel === 5) {
    h.unlockedCG = true;
    if (!state.unlockedCGs.includes(id)) {
      state.unlockedCGs.push(id);
      recordAlbumMemory(state, {
        id: `bond-${id}`,
        year: state.year,
        week: state.week,
        title: `${heroines[id].name} · 羁绊约定`,
        detail: `第 ${state.year} 学年第 ${state.week} 周，与${heroines[id].name}达成最高羁绊约定。`,
        category: 'bond',
      });
    }
  }
  return h.bondLevel;
}

function festival({ week, year }: GameState): Festival | undefined {
  if (week >= 21 && week <= 24) return 'spring';
  if (week === 35) return 'may';
  if (week >= 45 && week <= 50) return 'summer';
  if (year === 3 && week >= 51) return 'graduation';
}

export function selectHeroineEvent(state: GameState, id: HeroineId) {
  if (state.completed) return;
  const h = state.heroines[id];
  const available = heroineEvents.filter(e => e.heroineId === id && !h.completedEvents.includes(e.id));
  // Limited scenes take priority. Catch up on skipped bond levels in order.
  return available.find(e => e.trigger === festival(state))
    ?? available.find(e => typeof e.trigger === 'number' && e.trigger <= h.bondLevel);
}

// A regular visit is a separate action. Previewing a story uses selectHeroineEvent
// directly and only charges the player when the chosen branch is committed.
export function interactWithHeroine(state: GameState, id: HeroineId) {
  if (state.actionPoints < 1) throw new Error('行动点不足');
  const level = gainAffection(state, id, 6);
  state.actionPoints--;
  return level;
}

export function resolveHeroineChoice(state: GameState, id: HeroineId, eventId: string, index: number) {
  const event = selectHeroineEvent(state, id);
  if (!event || event.id !== eventId || !Number.isInteger(index) || !event.choices[index])
    throw new Error('无效剧情或选项');
  if (state.actionPoints < 1) throw new Error('行动点不足');
  const branch = event.choices[index];
  gainAffection(state, id, branch.gain);
  state.actionPoints--;
  state.heroines[id].completedEvents.push(event.id);
  return branch.reply;
}

export function passiveBonuses({ heroines: bonds }: GameState) {
  const lin = bonds.lin_qingxia.bondLevel - 1;
  const su = bonds.su_wanqing.bondLevel - 1;
  const chen = bonds.chen_zhiyao.bondLevel - 1;
  const gu = bonds.gu_mingyue.bondLevel - 1;
  const bai = bonds.bai_ruoxi.bondLevel - 1;
  return {
    training: heroines.lin_qingxia.passive.training[lin],
    spirit: heroines.lin_qingxia.passive.spirit[lin],
    recovery: heroines.su_wanqing.passive.recovery[su],
    injuryReduction: heroines.su_wanqing.passive.injuryReduction[su],
    reputation: heroines.chen_zhiyao.passive.reputation[chen],
    satisfaction: heroines.chen_zhiyao.passive.satisfaction[chen],
    academics: heroines.gu_mingyue.passive.academics[gu],
    discount: heroines.gu_mingyue.passive.discount[gu],
    tactics: heroines.bai_ruoxi.passive.tactics[bai],
    advancedDrink: su >= 3, interview: chen >= 3, scouting: bai >= 3, advancedFormation: bai >= 3,
  };
}

export function chooseGraduationPartner(state: GameState, id: HeroineId | null) {
  if (state.completed || state.year !== 3 || state.week !== 51)
    throw new Error('请在毕业前一周赠送纪念球');
  if (id !== null && state.heroines[id].bondLevel !== 5) throw new Error('尚未达成羁绊约定');
  state.graduationChoice = id;
}

export function resolveEndings(state: GameState) {
  const { competitive, emotional } = endings;
  const best = (['world_cup', 'national_cup', 'city_cup'] as const).find(t => state.trophies.includes(t));
  const podium = state.leaguePodium || state.trophies.includes('school_league');
  const candidates = heroineIds.filter(id => state.heroines[id].bondLevel === 5);
  const group = heroineIds.every(id => state.heroines[id].bondLevel >= 4);
  // A sole maximum takes the individual ending. For an unresolved tie favor
  // the group ending when eligible, otherwise use the first maximum.
  const chosen = candidates.find(id => id === state.graduationChoice)
    ?? (candidates.length === 1 || !group ? candidates[0] : undefined);
  return {
    competitive: competitive[best ?? (podium ? 'school_league' : 'completion')],
    emotional: emotional[chosen ?? (group ? 'group' : 'solo')],
  };
}
