import type { Bonuses, FacilityId } from './facilities'

export interface Combo {
  id: string
  name: string
  requires: [FacilityId, FacilityId, FacilityId]
  bonus: Partial<Bonuses>
}

function combo(id: string, name: string, requires: Combo['requires'], bonus: Combo['bonus']): Combo {
  return { id, name, requires, bonus }
}

export const combos = [
  combo('possession', '现代传控体系', ['turf', 'board', 'video'], { passing: .2, tactics: .05 }),
  combo('food', '校园美食三角', ['canteen', 'soup', 'kiosk'], { recovery: 15, monthlyBonus: .15 }),
  combo('honors', '文体两开花', ['study', 'tutor', 'display'], { academics: 10, reputation: .1 }),
  combo('medical', '职业级保障中心', ['gym', 'ice', 'massage'], { injuryReduction: 1, stamina: .25 }),
  combo('deadball', '定位球工坊', ['wall', 'board', 'sand'], { shooting: .2, gk: .1 }),
  combo('reflex', '门线闪电', ['ladder', 'sand', 'cage'], { gk: .25 }),
  combo('wings', '双翼齐飞', ['ladder', 'track', 'turf'], { speed: .2 }),
  combo('press', '高位逼抢', ['cage', 'gym', 'board'], { defense: .2 }),
  combo('lights', '雨夜不熄灯', ['indoor', 'oxygen', 'ice'], { trainingPoints: 12 }),
  combo('oxygen_run', '高原模拟训练', ['track', 'gym', 'oxygen'], { stamina: .15, recovery: 5 }),
  combo('fans', '十二人看台', ['radio', 'bench', 'display'], { morale: 5, popularity: 2 }),
  combo('market', '社团义卖日', ['tent', 'radio', 'kiosk'], { income: 600 }),
  combo('away', '客场远征队', ['bus', 'scout', 'canteen'], { practiceDiscount: .3 }),
  combo('analysis', '对手研究所', ['video', 'scout', 'tutor'], { tactics: .05 }),
  combo('study_trip', '移动自习室', ['bus', 'study', 'video'], { study: 2 }),
  combo('mentors', '学长带新生', ['tent', 'bench', 'tutor'], { morale: 3, study: 1 }),
]
