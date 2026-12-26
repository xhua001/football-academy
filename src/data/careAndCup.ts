export type MiniCupId = 'winter_exchange' | 'summer_international'

export interface MiniCupDefinition {
  id: MiniCupId
  name: string
  startWeek: number
  endWeek: number
  entryFee: number
  apCost: number
  semifinalPower: number
  finalPower: number
  opponents: readonly [string, string, string]
  championFunds: number
  championReputation: number
  championFans: number
  runnerUpFunds: number
  runnerUpReputation: number
  runnerUpFans: number
  guaranteedSsrLoot: boolean
  summary: string
}

export const miniCups: MiniCupDefinition[] = [
  {
    id: 'winter_exchange',
    name: '寒假省际交流杯',
    startWeek: 21,
    endWeek: 24,
    entryFee: 4000,
    apCost: 2,
    semifinalPower: 46,
    finalPower: 54,
    opponents: ['江东体校联队', '北辰中学精选', '岭南青训附中'],
    championFunds: 10000,
    championReputation: 15,
    championFans: 140,
    runnerUpFunds: 5000,
    runnerUpReputation: 6,
    runnerUpFans: 60,
    guaranteedSsrLoot: false,
    summary: '4 队快节奏邀请赛，夺冠得 ¥10,000 + 人气 15 + 粉丝 140 + SR/SSR 装备箱',
  },
  {
    id: 'summer_international',
    name: '暑假国际青年邀请杯',
    startWeek: 45,
    endWeek: 51,
    entryFee: 8000,
    apCost: 2,
    semifinalPower: 60,
    finalPower: 68,
    opponents: ['大阪青岚高校', '釜山海云体高', '墨尔本南十字U18'],
    championFunds: 18000,
    championReputation: 28,
    championFans: 240,
    runnerUpFunds: 9000,
    runnerUpReputation: 12,
    runnerUpFans: 100,
    guaranteedSsrLoot: true,
    summary: '海外强校 4 队邀请杯，夺冠得 ¥18,000 + 人气 28 + 粉丝 240 + 保底 SSR 装备箱',
  },
]

export type CareServiceId = 'rehab_therapy' | 'academic_tutoring'

export interface CareServiceDefinition {
  id: CareServiceId
  name: string
  cost: number
  apCost: number
  summary: string
}

export const careServices: Record<CareServiceId, CareServiceDefinition> = {
  rehab_therapy: {
    id: 'rehab_therapy',
    name: '校医室定向理疗',
    cost: 2500,
    apCost: 1,
    summary: '伤病周数 -2、疲劳 -35、士气 +8（限受伤或疲劳 ≥ 40 队员）',
  },
  academic_tutoring: {
    id: 'academic_tutoring',
    name: '名师考前一对一补习',
    cost: 2000,
    apCost: 1,
    summary: '学业 +18，停赛中同步减免 1 周停赛（限学业 < 95 或停赛队员）',
  },
}

export function getMiniCupForWeek(week: number): MiniCupDefinition | null {
  return miniCups.find(c => week >= c.startWeek && week <= c.endWeek) ?? null
}
