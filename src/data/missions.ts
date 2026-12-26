import type { Grade, Quality } from './players'

export type MissionScope = 'year' | 'career'

export interface MissionReward {
  funds?: number
  trainingPoints?: number
  reputation?: number
  consumables?: Record<string, number>
  lootQuality?: Quality
  badge?: string
}

export interface MissionDefinition {
  id: string
  scope: MissionScope
  year?: Grade
  title: string
  description: string
  target: number
  reward: MissionReward
}

export const yearlyMissions: MissionDefinition[] = [
  // Year 1 (高一 · 筑基起步)
  {
    id: 'y1_wins',
    scope: 'year',
    year: 1,
    title: '崭露头角',
    description: '高一学年累计赢得 3 场比赛（练习赛或正式赛）',
    target: 3,
    reward: { funds: 8000, trainingPoints: 30 },
  },
  {
    id: 'y1_campus',
    scope: 'year',
    year: 1,
    title: '校园筑基',
    description: '校园设施总数达到 5 座，或激活至少 2 组相性',
    target: 5,
    reward: { funds: 10000, consumables: { noodles: 2 } },
  },
  {
    id: 'y1_expedition',
    scope: 'year',
    year: 1,
    title: '初探峡谷',
    description: '通关户外探险第 2 关「赤岩峡谷」',
    target: 2,
    reward: { trainingPoints: 40, lootQuality: 'SR' },
  },
  {
    id: 'y1_exam',
    scope: 'year',
    year: 1,
    title: '学训双全',
    description: '本学年通过 1 次期中或期末文化课考试（全员 0 禁赛）',
    target: 1,
    reward: { funds: 12000, reputation: 15 },
  },

  // Year 2 (高二 · 崛起冲刺)
  {
    id: 'y2_wins',
    scope: 'year',
    year: 2,
    title: '连战连捷',
    description: '高二学年累计赢得 5 场比赛',
    target: 5,
    reward: { funds: 18000, trainingPoints: 60 },
  },
  {
    id: 'y2_chemistry',
    scope: 'year',
    year: 2,
    title: '默契成型',
    description: '首发同时激活 ≥2 组战术连携，或拥有 ≥1 对 Lv.2 心有灵犀搭档',
    target: 2,
    reward: { trainingPoints: 80, lootQuality: 'SR' },
  },
  {
    id: 'y2_expedition',
    scope: 'year',
    year: 2,
    title: '古堡凯旋',
    description: '通关户外探险第 6 关「幽灵古堡」',
    target: 6,
    reward: { funds: 22000, consumables: { recovery: 3 } },
  },
  {
    id: 'y2_city',
    scope: 'year',
    year: 2,
    title: '进军城市赛',
    description: '本学年闯入城市赛或已拥有城市赛冠军奖杯',
    target: 1,
    reward: { funds: 30000, consumables: { feast_sr: 1 } },
  },

  // Year 3 (高三 · 巅峰加冕)
  {
    id: 'y3_wins',
    scope: 'year',
    year: 3,
    title: '王者之师',
    description: '高三学年累计赢得 6 场比赛',
    target: 6,
    reward: { funds: 35000, trainingPoints: 100 },
  },
  {
    id: 'y3_allstar',
    scope: 'year',
    year: 3,
    title: '群星璀璨',
    description: '全队名册中 SR 及以上品质球员达到 6 人',
    target: 6,
    reward: { funds: 40000, lootQuality: 'SSR' },
  },
  {
    id: 'y3_expedition',
    scope: 'year',
    year: 3,
    title: '远征十关',
    description: '通关户外探险第 10 关',
    target: 10,
    reward: { trainingPoints: 120, lootQuality: 'SSR' },
  },
  {
    id: 'y3_national',
    scope: 'year',
    year: 3,
    title: '问鼎全国',
    description: '闯入全国赛四强或获得世界赛资格',
    target: 1,
    reward: { funds: 60000, consumables: { feast_ssr: 1 } },
  },
]

export const careerMissions: MissionDefinition[] = [
  {
    id: 'career_combo_5',
    scope: 'career',
    title: '黄金校园布局',
    description: '校园内同时激活 5 组设施相性',
    target: 5,
    reward: { funds: 20000, trainingPoints: 50 },
  },
  {
    id: 'career_coach_3',
    scope: 'career',
    title: '名帅云集',
    description: '教练席累计拥有 3 位教练（含初始外另聘 2 位）',
    target: 3,
    reward: { funds: 18000, reputation: 25 },
  },
  {
    id: 'career_rivals_10',
    scope: 'career',
    title: '百战雄狮',
    description: '累计击败 10 支不同的对手球队',
    target: 10,
    reward: { funds: 25000, lootQuality: 'SR' },
  },
  {
    id: 'career_bond_4',
    scope: 'career',
    title: '青春挚友',
    description: '任意 1 位校园女主羁绊达到 Lv.4',
    target: 4,
    reward: { reputation: 30, consumables: { tea: 3 } },
  },
  {
    id: 'career_codex_15',
    scope: 'career',
    title: '军械收藏家',
    description: '装备与被动技能图鉴点亮 15 / 27 件',
    target: 15,
    reward: { funds: 25000, trainingPoints: 80 },
  },
  {
    id: 'career_duo_gold',
    scope: 'career',
    title: '黄金搭档',
    description: '培养出 1 对并肩出战 15 场的 Lv.3 黄金搭档',
    target: 15,
    reward: { trainingPoints: 100, lootQuality: 'SSR' },
  },
  {
    id: 'career_events_8',
    scope: 'career',
    title: '热心部长',
    description: '累计处理 8 次校园突发事件',
    target: 8,
    reward: { funds: 15000, reputation: 20, consumables: { milk: 3 } },
  },
  {
    id: 'career_trophy_2',
    scope: 'career',
    title: '双冠王朝',
    description: '累计斩获 2 座正式赛事冠军奖杯',
    target: 2,
    reward: { funds: 80000, consumables: { feast_ssr: 1 }, badge: 'mission_legend' },
  },
]

export const allMissions: MissionDefinition[] = [...yearlyMissions, ...careerMissions]
