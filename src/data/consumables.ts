type Effect =
  | { kind: 'stat'; stat: 'shooting' | 'passing' | 'speed' | 'defense' | 'stamina' | 'gk' }
  | { kind: 'status'; stat: 'fatigue' | 'morale' | 'academics'; amount: number }
  | { kind: 'trait'; trait: string }
  | { kind: 'feast'; from: 'R' | 'SR'; to: 'SR' | 'SSR' }

function item(id: string, name: string, price: number, effect: Effect) {
  return { id, name, price, effect }
}

export const consumables = [
  item('noodles', '牛肉拉面', 1200, { kind: 'stat', stat: 'shooting' }),
  item('dumpling', '三鲜蒸饺', 1200, { kind: 'stat', stat: 'passing' }),
  item('bun', '流沙奶黄包', 1200, { kind: 'stat', stat: 'speed' }),
  item('rice', '排骨盖饭', 1200, { kind: 'stat', stat: 'defense' }),
  item('electrolyte', '电解质水', 1200, { kind: 'stat', stat: 'stamina' }),
  item('egg', '双黄荷包蛋', 1200, { kind: 'stat', stat: 'gk' }),
  item('recovery', '青柠复能饮', 700, { kind: 'status', stat: 'fatigue', amount: -45 }),
  item('tea', '桂花乌龙茶', 500, { kind: 'status', stat: 'morale', amount: 20 }),
  item('milk', '核桃牛奶', 650, { kind: 'status', stat: 'academics', amount: 8 }),
  item('fire', '烈焰山楂汁', 7500, { kind: 'trait', trait: 'finisher' }),
  item('wind', '追风气泡水', 7500, { kind: 'trait', trait: 'sprinter' }),
  item('endurance', '校医特调耐力饮', 7500, { kind: 'trait', trait: 'iron_lung' }),
  item('feast_sr', '金秋丰收宴', 20000, { kind: 'feast', from: 'R', to: 'SR' }),
  item('feast_ssr', '冠军庆功宴', 60000, { kind: 'feast', from: 'SR', to: 'SSR' }),
]

// Per-item weights within each group. Better tournaments also drop breakthrough feasts.
export const dropTable = {
  practice: [10, 4, 1, 0, 0],
  school_league: [10, 5, 2, 1, 0],
  city_cup: [8, 5, 3, 3, 1],
  national_cup: [6, 4, 4, 6, 3],
  world_cup: [4, 3, 5, 9, 8],
}

export function rollDrop(tier: keyof typeof dropTable, rng: () => number = Math.random) {
  const [stat, status, trait, sr, ssr] = dropTable[tier]
  const weights = consumables.map(({ effect }) => {
    switch (effect.kind) {
      case 'stat': return stat
      case 'status': return status
      case 'trait': return trait
      case 'feast': return effect.from === 'R' ? sr : ssr
    }
  })
  const total = weights.reduce((sum, w) => sum + w, 0)
  let draw = Math.min(total - 1, Math.floor(rng() * total))
  return consumables[weights.findIndex(weight => (draw -= weight) < 0)].id
}
