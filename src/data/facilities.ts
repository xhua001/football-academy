export const campusSize = 12

export const baseBonuses = {
  shooting: 0, passing: 0, speed: 0, defense: 0, stamina: 0, gk: 0,
  tactics: 0, injuryReduction: 0, practiceDiscount: 0, reputation: 0,
  academics: 0, study: 0, recovery: 0, morale: 0, popularity: 0,
  income: 0, monthlyBonus: 0, trainingPoints: 0, satisfaction: 0,
}
export type Bonuses = typeof baseBonuses
export type Category = 'football' | 'fitness' | 'life' | 'support'

function building<T extends string>(id: T, name: string, category: Category, cost: number,
  bonus: Partial<Bonuses>, width = 1, height = 1) {
  return { id, name, category, cost, upkeep: Math.round(cost / 100), width, height, bonus }
}

export const facilities = [
  building('turf', '标准草皮球场', 'football', 24000, { trainingPoints: 8, shooting: .05 }, 3, 2),
  building('cage', '五人制笼式球场', 'football', 12000, { passing: .1, speed: .05 }, 2, 2),
  building('wall', '任意球人墙架', 'football', 4600, { shooting: .1 }),
  building('sand', '门将扑救沙坑', 'football', 5200, { gk: .15 }),
  building('board', '战术白板室', 'football', 6800, { defense: .1, passing: .05 }),
  building('indoor', '室内灯光球场', 'football', 30000, { trainingPoints: 12 }, 3, 2),

  building('gym', '力量体能房', 'fitness', 9600, { stamina: .15 }, 2, 1),
  building('track', '400米塑胶跑道', 'fitness', 18000, { speed: .12, stamina: .08 }, 3, 2),
  building('ice', '冰浴恢复池', 'fitness', 7500, { recovery: 5 }),
  building('massage', '理疗按摩室', 'fitness', 9500, { injuryReduction: .12 }),
  building('ladder', '敏捷梯训练区', 'fitness', 3500, { speed: .1 }),
  building('oxygen', '氧气恢复舱', 'fitness', 16000, { recovery: 8 }),

  building('canteen', '食堂营养窗口', 'life', 8000, { income: 400, recovery: 2 }),
  building('kiosk', '门卫大爷小卖部', 'life', 4500, { income: 300 }),
  building('soup', '冰镇绿豆汤亭', 'life', 3600, { recovery: 3 }),
  building('bench', '林荫长椅区', 'life', 2600, { morale: 2 }),
  building('radio', '广播站喇叭', 'life', 3800, { popularity: 1 }),
  building('display', '荣誉陈列橱窗', 'life', 8400, { satisfaction: 1 }),

  building('study', '晚自习教室', 'support', 9000, { study: 1 }, 2, 1),
  building('tutor', '学霸辅导角', 'support', 4800, { academics: 2 }),
  building('video', '多媒体录像厅', 'support', 10000, { tactics: .02 }),
  building('scout', '球探情报室', 'support', 14000, { tactics: .03 }),
  building('bus', '大巴车库', 'support', 8500, { practiceDiscount: .15 }, 2, 1),
  building('tent', '社团招新帐篷', 'support', 3900, { popularity: 1 }),
]

export type Facility = typeof facilities[number]
export type FacilityId = Facility['id']

// 剧本附带的旧校舍可搬迁或拆除，不占建造目录中的 24 个名额。
export const starterFacilities = [
  building('locker', '简易更衣室', 'life', 0, { morale: 1 }),
  building('dirt', '坑洼土地球场', 'football', 0, { trainingPoints: 2 }, 3, 2),
  building('storage', '破旧器材室', 'support', 0, { trainingPoints: 1 }),
]
