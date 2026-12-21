import type { Stat } from './players'

export type CoachSpecialty = 'none' | 'shooting_burst' | 'fitness_endurance' | 'possession_control'
  | 'counter_defense' | 'youth_development' | 'morale_rally' | 'total_football' | 'championship_master'

export interface CoachDefinition {
  id: string
  name: string
  title: string
  tier: 0 | 1 | 2 | 3 | 4
  specialty: CoachSpecialty
  requiredReputation: number
  unlockTrophy?: 'city_cup' | 'national_cup'
  signingFee: number
  monthlySalary: number
  trainingBonus: Partial<Record<Stat, number>> & { expBonus?: number; youthBonus?: number }
  weeklyMorale?: number
  fatigueReduction?: number
  supplyBonus?: number
  possessionBonus?: number
  counterDefense?: number
  moraleAmplifier?: number
  flexibleFormation?: boolean
  officialBonus?: number
  halftimeTactic: {
    id: string
    name: string
    description: string
    duration?: number
    conversion?: number
    fatigueReduction?: number
    passing?: number
    shooting?: number
    tempo?: number
    spiritCharge?: number
    defensiveLine?: number
    saveBonus?: number
    substituteBonus?: number
    teamBonus?: number
    trailingBonus?: number
    spirit?: number
    keyMomentBonus?: number
  }
}

export const defaultCoach: CoachDefinition = {
  id: 'default_pe', name: '代理教练', tier: 0, title: '校体育老师', specialty: 'none',
  requiredReputation: 0, signingFee: 0, monthlySalary: 0, trainingBonus: {},
  halftimeTactic: { id: 'none', name: '无', description: '无专属战术' },
}

export const coaches: readonly CoachDefinition[] = [
  defaultCoach,
  {
    id: 'lu_zhenyue', name: '陆震岳', tier: 1, title: '进攻火炮', specialty: 'shooting_burst',
    requiredReputation: 0, signingFee: 6000, monthlySalary: 1200, trainingBonus: { shooting: .15 },
    halftimeTactic: { id: 'all_out', name: '全线压上', description: '下半场射门转化率 +8%', conversion: .08 },
  },
  {
    id: 'zhou_tiejun', name: '周铁军', tier: 1, title: '体能魔鬼', specialty: 'fitness_endurance',
    requiredReputation: 0, signingFee: 6000, monthlySalary: 1200, trainingBonus: { stamina: .15, speed: .15 },
    fatigueReduction: .12, supplyBonus: .25,
    halftimeTactic: { id: 'iron_lungs', name: '铁肺续航', description: '下半场疲劳增速再降低 12%', fatigueReduction: .12 },
  },
  {
    id: 'shen_qinghe', name: '沈清河', tier: 2, title: '传控学院', specialty: 'possession_control',
    requiredReputation: 40, signingFee: 14000, monthlySalary: 2600, trainingBonus: { passing: .18 },
    possessionBonus: .06,
    halftimeTactic: { id: 'quick_pass', name: '传控提速', description: '传控 +10%，燃魂充能 +20%', passing: .1, spiritCharge: .2 },
  },
  {
    id: 'han_zhenshan', name: '韩镇山', tier: 2, title: '铁血防反', specialty: 'counter_defense',
    requiredReputation: 40, signingFee: 14000, monthlySalary: 2600, trainingBonus: { defense: .18, gk: .18 },
    counterDefense: .12,
    halftimeTactic: { id: 'iron_wall', name: '铜墙铁壁', description: '门将与后卫属性 +12%，关键扑救 +6%', defensiveLine: .12, saveBonus: .06 },
  },
  {
    id: 'xu_zhixing', name: '许知行', tier: 3, title: '青训育才', specialty: 'youth_development',
    requiredReputation: 120, signingFee: 26000, monthlySalary: 4500, trainingBonus: { expBonus: .25, youthBonus: .1 },
    halftimeTactic: { id: 'super_sub', name: '奇兵登场', description: '换上的替补全属性 +10%，士气拉满', substituteBonus: .1 },
  },
  {
    id: 'lin_jingming', name: '林景明', tier: 3, title: '心理激励', specialty: 'morale_rally',
    requiredReputation: 120, signingFee: 26000, monthlySalary: 4500, trainingBonus: {}, weeklyMorale: 8, moraleAmplifier: .5,
    halftimeTactic: { id: 'rally', name: '热血动员', description: '20 分钟内全队属性 +10%，落后时 +14%', duration: 20, teamBonus: .1, trailingBonus: .14 },
  },
  {
    id: 'van_der_lin', name: '范德林', tier: 4, title: '全攻全守', specialty: 'total_football',
    requiredReputation: 260, unlockTrophy: 'city_cup', signingFee: 48000, monthlySalary: 8000,
    trainingBonus: { shooting: .12, passing: .12, speed: .12, defense: .12, stamina: .12, gk: .12 }, flexibleFormation: true,
    halftimeTactic: { id: 'total_football', name: '全攻全守', description: '传控和射门 +8%，攻防节奏加快', passing: .08, shooting: .08, tempo: .03 },
  },
  {
    id: 'gao_yuanzhi', name: '高远志', tier: 4, title: '功勋名帅', specialty: 'championship_master',
    requiredReputation: 260, unlockTrophy: 'national_cup', signingFee: 52000, monthlySalary: 8500,
    trainingBonus: {}, officialBonus: .1,
    halftimeTactic: { id: 'decisive', name: '冠军决断', description: '立刻补充燃魂 25 点，下半场关键回合成功率 +5%', spirit: 25, keyMomentBonus: .05 },
  },
]

export const findCoach = (id: string) => coaches.find(c => c.id === id)
