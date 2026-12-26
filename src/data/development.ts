import type { AwakeningId, Position, Stat } from './players'

export type { AwakeningId }

export type CampWindowId = 'national' | 'winter' | 'mayday' | 'summer'

export interface CampWindow {
  id: CampWindowId
  name: string
  startWeek: number
  endWeek: number
}

export const campWindows: CampWindow[] = [
  { id: 'national', name: '国庆集训营', startWeek: 4, endWeek: 5 },
  { id: 'winter', name: '寒假冬训营', startWeek: 21, endWeek: 24 },
  { id: 'mayday', name: '五一拉练营', startWeek: 35, endWeek: 35 },
  { id: 'summer', name: '暑假集训营', startWeek: 45, endWeek: 51 },
]

export type CampProgramId = 'stamina_hell' | 'finishing_lab' | 'tactics_clinic' | 'mental_retreat'

export interface CampProgram {
  id: CampProgramId
  name: string
  summary: string
  apCost: number
  fundsCost: number
  tpCost: number
  statGains: Partial<Record<Stat, number>>
  expGain: number
  fatigueDelta: number
  moraleDelta: number
  academicsDelta: number
  injurySafe?: boolean
}

export const campPrograms: CampProgram[] = [
  {
    id: 'stamina_hell',
    name: '地狱体能拉练营',
    summary: '全员体力 +3、速度 +2、经验 +55，士气 +4（疲劳 +26）',
    apCost: 2,
    fundsCost: 4000,
    tpCost: 12,
    statGains: { stamina: 3, speed: 2 },
    expGain: 55,
    fatigueDelta: 26,
    moraleDelta: 4,
    academicsDelta: 0,
  },
  {
    id: 'finishing_lab',
    name: '锋线射术特训营',
    summary: '全员射门 +3、传球 +1、经验 +60（疲劳 +22，学业 -2）',
    apCost: 2,
    fundsCost: 5000,
    tpCost: 15,
    statGains: { shooting: 3, passing: 1 },
    expGain: 60,
    fatigueDelta: 22,
    moraleDelta: 2,
    academicsDelta: -2,
  },
  {
    id: 'tactics_clinic',
    name: '传控防线推演营',
    summary: '全员传球 +2、防守 +3、门将 +2、经验 +60（疲劳 +20，学业 -1）',
    apCost: 2,
    fundsCost: 5000,
    tpCost: 15,
    statGains: { passing: 2, defense: 3, gk: 2 },
    expGain: 60,
    fatigueDelta: 20,
    moraleDelta: 2,
    academicsDelta: -1,
  },
  {
    id: 'mental_retreat',
    name: '冠军心态抗压营',
    summary: '全员士气 +18、学业 +6、疲劳 -14、经验 +35（零伤病风险）',
    apCost: 2,
    fundsCost: 3500,
    tpCost: 10,
    statGains: {},
    expGain: 35,
    fatigueDelta: -14,
    moraleDelta: 18,
    academicsDelta: 6,
    injurySafe: true,
  },
]

export const secondaryPositionCost = {
  ap: 1,
  tp: 80,
  funds: 3000,
} as const

export const awakeningCost = {
  minLevel: 12,
  ap: 1,
  tp: 180,
  funds: 12000,
  capBonus: 5,
} as const

export interface AwakeningDefinition {
  id: AwakeningId
  name: string
  recommendedPositions: Position[]
  stat: Stat
  statGain: number
  effectText: string
  matchBonus: {
    conversion?: number
    possession?: number
    shotRate?: number
    tackle?: number
    suppression?: number
    fatigueReduction?: number
    keyMoment?: number
  }
}

export const awakenings: AwakeningDefinition[] = [
  {
    id: 'lethal_ace',
    name: '禁区杀手',
    recommendedPositions: ['FW'],
    stat: 'shooting',
    statGain: 4,
    effectText: '射门 +4，上限 +5；首发时全队射门转化率 +2.5%',
    matchBonus: { conversion: 0.025 },
  },
  {
    id: 'maestro',
    name: '中场节拍器',
    recommendedPositions: ['MF'],
    stat: 'passing',
    statGain: 4,
    effectText: '传球 +4，上限 +5；首发时全队控球率 +2%',
    matchBonus: { possession: 0.02 },
  },
  {
    id: 'speedster',
    name: '边路超跑',
    recommendedPositions: ['FW', 'MF'],
    stat: 'speed',
    statGain: 4,
    effectText: '速度 +4，上限 +5；首发时全队射门节奏 +1.5%',
    matchBonus: { shotRate: 0.015 },
  },
  {
    id: 'iron_captain',
    name: '钢铁中坚',
    recommendedPositions: ['DF'],
    stat: 'defense',
    statGain: 4,
    effectText: '防守 +4，上限 +5；首发时抢断 +2% 且压制对手 +1.5%',
    matchBonus: { tackle: 0.02, suppression: 0.015 },
  },
  {
    id: 'iron_lung',
    name: '永动引擎',
    recommendedPositions: ['MF', 'DF', 'FW'],
    stat: 'stamina',
    statGain: 4,
    effectText: '体力 +4，上限 +5；本人赛场疲劳消耗降低 12%',
    matchBonus: { fatigueReduction: 0.12 },
  },
  {
    id: 'guardian_wall',
    name: '门线圣盾',
    recommendedPositions: ['GK'],
    stat: 'gk',
    statGain: 4,
    effectText: '门将 +4，上限 +5；首发时关键时刻成功率 +3%',
    matchBonus: { keyMoment: 0.03 },
  },
]

export function findAwakening(id?: string): AwakeningDefinition | undefined {
  return awakenings.find(a => a.id === id)
}

export function getCampWindowForWeek(week: number): CampWindow | null {
  return campWindows.find(w => week >= w.startWeek && week <= w.endWeek) ?? null
}
