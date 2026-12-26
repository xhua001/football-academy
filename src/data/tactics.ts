export type MatchWeather = 'sunny' | 'rainy' | 'windy' | 'night'

export interface WeatherProfile {
  id: MatchWeather
  name: string
  shortTip: string
  description: string
  tackleBonus: number
  conversionBonus: number
  setPieceBonus: number
  keyMomentBonus: number
  fatigueMultiplier: number
  spiritChargeBonus: number
}

export const weatherProfiles: Record<MatchWeather, WeatherProfile> = {
  sunny: {
    id: 'sunny',
    name: '晴朗',
    shortTip: '草皮干爽 · 均衡发挥',
    description: '阳光明媚、草皮干爽，各项战术与体力发挥处于标准基准。',
    tackleBonus: 0,
    conversionBonus: 0,
    setPieceBonus: 0,
    keyMomentBonus: 0,
    fatigueMultiplier: 1,
    spiritChargeBonus: 0,
  },
  rainy: {
    id: 'rainy',
    name: '雨战',
    shortTip: '湿滑加速 · 拼抢升级 · 耗体+8%',
    description: '雨水让皮球贴地加速、拼抢更激烈：抢断 +5%，射门转化 +3%，体能消耗 +8%。',
    tackleBonus: 0.05,
    conversionBonus: 0.03,
    setPieceBonus: 0,
    keyMomentBonus: 0,
    fatigueMultiplier: 1.08,
    spiritChargeBonus: 0,
  },
  windy: {
    id: 'windy',
    name: '强风',
    shortTip: '定位球-3% · 反击抢断+4%',
    description: '球场阵风干扰高空球落点：任意球与角球命中 -3%，地面逼抢与抢断 +4%。',
    tackleBonus: 0.04,
    conversionBonus: 0,
    setPieceBonus: -0.03,
    keyMomentBonus: 0,
    fatigueMultiplier: 1,
    spiritChargeBonus: 0,
  },
  night: {
    id: 'night',
    name: '夜赛灯火',
    shortTip: '燃魂+15% · 转化+3% · 关键+2%',
    description: '球场聚光灯点燃大赛氛围：燃魂充能 +15%，射门转化 +3%，关键回合成功率 +2%。',
    tackleBonus: 0,
    conversionBonus: 0.03,
    setPieceBonus: 0,
    keyMomentBonus: 0.02,
    fatigueMultiplier: 1,
    spiritChargeBonus: 0.15,
  },
}

export type TacticalLinkId =
  | 'twin_strikers'
  | 'midfield_triangle'
  | 'iron_wall'
  | 'wing_storm'
  | 'classmates_bond'
  | 'ace_spine'
  | 'mentor_legacy'
  | 'all_star_eleven'

export interface TacticalLinkBonus {
  possessionBonus?: number
  shotRateBonus?: number
  conversionBonus?: number
  opponentSuppression?: number
  tackleBonus?: number
  keyMomentBonus?: number
  attackingKeyBonus?: number
  comboGoalChance?: number
  expBonus?: number
  spiritChargeBonus?: number
}

export interface TacticalLinkDefinition {
  id: TacticalLinkId
  name: string
  condition: string
  summary: string
  color: string
  bonus: TacticalLinkBonus
}

export const tacticalLinks: TacticalLinkDefinition[] = [
  {
    id: 'twin_strikers',
    name: '双星锋线',
    condition: '≥2 名适配 FW，且均 ≥SR、含临门/进球特质或双方默契 ≥Lv.1',
    summary: '射门转化 +4% · 关键射门 +3%',
    color: '#ff9636',
    bonus: { conversionBonus: 0.04, attackingKeyBonus: 0.03, comboGoalChance: 0.06 },
  },
  {
    id: 'midfield_triangle',
    name: '中场铁三角',
    condition: '≥3 名适配 MF，且中场均传控 ≥50 或含中场大脑 / SR+',
    summary: '球队控球 +4% · 连携破门 +4%',
    color: '#19a7e0',
    bonus: { possessionBonus: 0.04, comboGoalChance: 0.04 },
  },
  {
    id: 'iron_wall',
    name: '门卫铁闸',
    condition: '适配 GK + ≥3 名适配 DF，且含钢铁手套/铁闸/SR+ 或门卫默契 ≥Lv.1',
    summary: '抢断 +5% · 对手射门转化 -3%',
    color: '#0da988',
    bonus: { tackleBonus: 0.05, opponentSuppression: 0.03 },
  },
  {
    id: 'wing_storm',
    name: '两翼齐飞',
    condition: '使用 4-3-3 / 3-5-2 / 4-2-3-1，且前中场含追风少年或均速 ≥55',
    summary: '射门频次 +3% · 进攻关键回合 +4%',
    color: '#9b6dff',
    bonus: { shotRateBonus: 0.03, attackingKeyBonus: 0.04, comboGoalChance: 0.05 },
  },
  {
    id: 'classmates_bond',
    name: '同级生连线',
    condition: '首发中 ≥5 名同年级球员且全部位置适配',
    summary: '连携破门 +8% · 全队关键回合 +2%',
    color: '#34b5c4',
    bonus: { comboGoalChance: 0.08, keyMomentBonus: 0.02 },
  },
  {
    id: 'ace_spine',
    name: '王牌中轴线',
    condition: '适配的 GK / DF / MF / FW 四线各有至少 1 名 SR 及以上球员',
    summary: '控球 +3% · 转化 +3% · 压制对手 -2%',
    color: '#f2b705',
    bonus: { possessionBonus: 0.03, conversionBonus: 0.03, opponentSuppression: 0.02 },
  },
  {
    id: 'mentor_legacy',
    name: '老带新传承',
    condition: '首发含 ≥2 名适配高三（至少 1 名 Lv.5+ 或 SR+）与 ≥2 名适配高一',
    summary: '赛后出场经验 +15% · 关键回合 +3%',
    color: '#ec6b8f',
    bonus: { expBonus: 0.15, keyMomentBonus: 0.03 },
  },
  {
    id: 'all_star_eleven',
    name: '星耀首发阵',
    condition: '首发 11 人中 ≥6 名 SR/SSR 且全员无位置错配',
    summary: '转化 +4% · 压制 -3% · 燃魂充能 +12%',
    color: '#f59e0b',
    bonus: { conversionBonus: 0.04, opponentSuppression: 0.03, spiritChargeBonus: 0.12 },
  },
]

export interface ChemistryTier {
  level: 0 | 1 | 2 | 3
  name: string
  minMatches: number
  comboChance: number
  conversionBonus: number
  color: string
}

export const chemistryTiers: readonly ChemistryTier[] = [
  { level: 0, name: '磨合中', minMatches: 0, comboChance: 0, conversionBonus: 0, color: '#9ab7c7' },
  { level: 1, name: '默契搭档', minMatches: 3, comboChance: 0.04, conversionBonus: 0, color: '#38bdf8' },
  { level: 2, name: '心有灵犀', minMatches: 8, comboChance: 0.09, conversionBonus: 0.01, color: '#10b981' },
  { level: 3, name: '黄金搭档', minMatches: 15, comboChance: 0.16, conversionBonus: 0.02, color: '#f59e0b' },
] as const

export function pairChemistryTier(matches: number): ChemistryTier {
  if (matches >= 15) return chemistryTiers[3]
  if (matches >= 8) return chemistryTiers[2]
  if (matches >= 3) return chemistryTiers[1]
  return chemistryTiers[0]
}

export function chemistryPairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`
}
