import type { Position, Quality } from './players'

export type ScoutTierId = 'campus' | 'city' | 'elite'
export type ScoutTargetPosition = 'any' | Position

export interface ScoutTierConfig {
  id: ScoutTierId
  name: string
  cost: number
  minReputation: number
  summary: string
  ssrChance: number
  srChance: number
  guaranteedSrPlus: number
  allSrPlus: boolean
  baseByQuality: Record<Quality, [number, number]>
}

export const scoutTiers: Record<ScoutTierId, ScoutTierConfig> = {
  campus: {
    id: 'campus',
    name: '校内海选',
    cost: 6000,
    minReputation: 0,
    summary: '门槛低、性价比高，主要发掘实用 R 与潜力 SR 球员',
    srChance: 0.30,
    ssrChance: 0.02,
    guaranteedSrPlus: 0,
    allSrPlus: false,
    baseByQuality: { R: [38, 44], SR: [50, 56], SSR: [62, 68] },
  },
  city: {
    id: 'city',
    name: '市级青训',
    cost: 18000,
    minReputation: 30,
    summary: '3 名试训生保底 ≥1 名 SR+，有较高概率发现 SSR 新星',
    srChance: 0.82,
    ssrChance: 0.18,
    guaranteedSrPlus: 1,
    allSrPlus: false,
    baseByQuality: { R: [42, 48], SR: [54, 62], SSR: [66, 74] },
  },
  elite: {
    id: 'elite',
    name: '名校特招',
    cost: 45000,
    minReputation: 120,
    summary: '全员 SR 起步，高概率直出顶级 SSR 建队核心',
    srChance: 0.55,
    ssrChance: 0.45,
    guaranteedSrPlus: 3,
    allSrPlus: true,
    baseByQuality: { R: [46, 52], SR: [60, 68], SSR: [72, 80] },
  },
}

export const scoutTierList: ScoutTierConfig[] = [scoutTiers.campus, scoutTiers.city, scoutTiers.elite]

export const trainableTraitIds = [
  'finisher',
  'playmaker',
  'sprinter',
  'stopper',
  'iron_lung',
  'safe_hands',
] as const

export type TrainableTraitId = typeof trainableTraitIds[number]
export const traitStudyCost = 120

export const positionPreferredTraits: Record<Position, TrainableTraitId[]> = {
  GK: ['safe_hands', 'stopper', 'iron_lung'],
  DF: ['stopper', 'iron_lung', 'sprinter'],
  MF: ['playmaker', 'iron_lung', 'sprinter'],
  FW: ['finisher', 'sprinter', 'playmaker'],
}

export const scoutProspectNames = [
  '江明远', '沈星河', '韩锐', '谢知安', '顾子墨', '白景行',
  '陶云帆', '宋致远', '齐昊天', '曹景澄', '孟凡', '萧澈',
  '袁朗', '钟离阳', '季寒', '杜宇轩', '程嘉树', '薛承泽',
  '贺锦书', '康宁', '严正', '霍飞扬', '温景瑜', '傅清川',
  '段凌风', '邵羽', '董彦博', '魏子谦', '廖星宇', '谭启明',
  '柯景明', '潘奕辰', '卢俊熙', '纪墨白', '姜逸凡', '尹泽楷',
]
