export const achievementCategories = {
  honor: '绿茵荣誉', growth: '王牌养成', explore: '探索收集', campus: '校园羁绊与经营',
} as const
export type AchievementCategory = keyof typeof achievementCategories

export interface AchievementDefinition {
  id: string
  category: AchievementCategory
  title: string
  description: string
  points: number
}

export const achievements = [
  { id: 'first_win', category: 'honor', title: '首胜纪念', description: '赢下第一场比赛。', points: 10 },
  { id: 'school_champion', category: 'honor', title: '校园之巅', description: '夺得学校联赛冠军。', points: 15 },
  { id: 'city_champion', category: 'honor', title: '全城瞩目', description: '夺得城市赛冠军。', points: 20 },
  { id: 'national_champion', category: 'honor', title: '全国称雄', description: '夺得全国赛冠军。', points: 30 },
  { id: 'world_champion', category: 'honor', title: '世界制霸', description: '夺得世界赛冠军。', points: 40 },
  { id: 'year_wins_15', category: 'honor', title: '常胜之师', description: '在同一学年赢下 15 场比赛。', points: 25 },

  { id: 'own_ssr', category: 'growth', title: '群星闪耀', description: '队中拥有一名 SSR 球员。', points: 20 },
  { id: 'level_30', category: 'growth', title: '登峰造极', description: '将一名球员培养至 Lv.30。', points: 30 },
  { id: 'secondary_position', category: 'growth', title: '多面手', description: '一名球员掌握副位置。', points: 10 },
  { id: 'awakening', category: 'growth', title: '王牌觉醒', description: '一名球员完成潜能觉醒。', points: 20 },
  { id: 'camps_3', category: 'growth', title: '合宿常客', description: '在同一段生涯中举办 3 次合宿营。', points: 15 },
  { id: 'links_4', category: 'growth', title: '心有灵犀', description: '首发阵容同时激活 4 条战术连携。', points: 25 },

  { id: 'all_trails', category: 'explore', title: '足迹遍野', description: '通关全部 12 条探险路线。', points: 30 },
  { id: 'tower_5', category: 'explore', title: '半山风景', description: '通关试炼塔第 5 层。', points: 15 },
  { id: 'tower_10', category: 'explore', title: '塔顶见', description: '通关试炼塔第 10 层。', points: 35 },
  { id: 'items_18', category: 'explore', title: '装备达人', description: '在装备图鉴中收集 18 件装备。', points: 15 },
  { id: 'items_27', category: 'explore', title: '图鉴大满贯', description: '集齐图鉴中的 27 件装备。', points: 30 },
  { id: 'mini_cup', category: 'explore', title: '假日捧杯', description: '赢得寒假或暑假迷你交流杯冠军。', points: 20 },

  { id: 'bond_max', category: 'campus', title: '青春之约', description: '与一位女主的羁绊达到 Lv.5。', points: 15 },
  { id: 'bonds_4', category: 'campus', title: '五人同行', description: '与五位女主的羁绊均达到 Lv.4。', points: 35 },
  { id: 'fans_500', category: 'campus', title: '看台初响', description: '社团粉丝达到 500 人。', points: 10 },
  { id: 'fans_1500', category: 'campus', title: '座无虚席', description: '社团粉丝达到 1,500 人。', points: 25 },
  { id: 'alumni', category: 'campus', title: '薪火相传', description: '名宿墙迎来第一位球员。', points: 15 },
  { id: 'graduate', category: 'campus', title: '毕业快乐', description: '完成一次毕业典礼。', points: 30 },
] as const satisfies readonly AchievementDefinition[]

export const ngPlusPerks = [
  { id: 'extra_funds', title: '启动基金', cost: 20, description: '开局经费 +¥8,000' },
  { id: 'extra_tp', title: '战术笔记', cost: 20, description: '开局训练点 +60 TP' },
  { id: 'starter_sr_gk', title: '门神特招', cost: 35, description: '首发门将升至至少 SR，守门和防守各 +6' },
  { id: 'upkeep_cut', title: '精明后勤', cost: 30, description: '设施维护费降低 20%' },
  { id: 'free_scout', title: '人脉球探', cost: 35, description: '首次校内海选或市级青训免费，仍需 1 AP 和足够人气' },
  { id: 'academic_floor', title: '学霸氛围', cost: 30, description: '全队初始学业 +8，考试判定额外 +4' },
  { id: 'fan_kickstart', title: '明星效应', cost: 25, description: '开局粉丝 +200，主场热度 +20' },
  { id: 'coach_discount', title: '名帅慕名', cost: 30, description: '教练签约费和月薪降低 25%' },
] as const

export const challengeModifiers = [
  { id: 'pure_academy', title: '纯血青训', multiplier: 1.25, description: '禁用球探特招，仍可招收新生和赛后挖人' },
  { id: 'iron_schedule', title: '高压魔鬼', multiplier: 1.20, description: '正式赛对手战力系数 +0.08' },
  { id: 'tight_budget', title: '极限预算', multiplier: 1.20, description: '开局总经费减半，每周基础补贴降至 ¥350' },
  { id: 'strict_exam', title: '重点名校', multiplier: 1.15, description: '考试及格线提高 8 分' },
] as const
