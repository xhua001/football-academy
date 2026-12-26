export const rivalScoutCost = {
  ap: 1,
  funds: 2500,
} as const

export const counterTacticBonus = {
  conversion: 0.04,
  suppression: 0.03,
  possession: 0.02,
} as const

export type YearlyAwardKey = 'goldenBoot' | 'assistKing' | 'goldenGlove' | 'mvp'

export interface YearlyAwardReward {
  key: YearlyAwardKey
  title: string
  funds: number
  reputation: number
  fans: number
}

export const yearlyAwardRewards: Record<YearlyAwardKey, YearlyAwardReward> = {
  goldenBoot: { key: 'goldenBoot', title: '年度金靴奖', funds: 6000, reputation: 8, fans: 180 },
  assistKing: { key: 'assistKing', title: '年度助攻王', funds: 5000, reputation: 6, fans: 140 },
  goldenGlove: { key: 'goldenGlove', title: '年度金手套', funds: 5000, reputation: 6, fans: 140 },
  mvp: { key: 'mvp', title: '年度最佳球员 MVP', funds: 8000, reputation: 12, fans: 260 },
}

export const mentalityLabels: Record<'attack' | 'balanced' | 'defend', string> = {
  attack: '全力进攻',
  balanced: '攻守平衡',
  defend: '防守反击',
}
