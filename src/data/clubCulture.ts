export interface FanTier {
  level: number
  name: string
  minFans: number
  spiritBonus: number
  keyMomentBonus: number
  summary: string
}

export const fanTiers: FanTier[] = [
  { level: 0, name: '初出茅庐', minFans: 0, spiritBonus: 0, keyMomentBonus: 0, summary: '累计 100 粉丝后开启每周周边分红' },
  { level: 1, name: '校园人气社', minFans: 100, spiritBonus: 0, keyMomentBonus: 0, summary: '开启每周票务与周边分红' },
  { level: 2, name: '看台声浪', minFans: 300, spiritBonus: 0.05, keyMomentBonus: 0.01, summary: '主场燃魂蓄力 +5%、关键时刻 +1%' },
  { level: 3, name: '城市焦点', minFans: 700, spiritBonus: 0.1, keyMomentBonus: 0.02, summary: '主场燃魂蓄力 +10%、关键时刻 +2%' },
  { level: 4, name: '青春传奇', minFans: 1500, spiritBonus: 0.15, keyMomentBonus: 0.03, summary: '主场燃魂蓄力 +15%、关键时刻 +3%' },
]

export type ClubActivityId = 'open_day' | 'merch_sale' | 'cheer_parade' | 'community_clinic'

export interface ClubActivity {
  id: ClubActivityId
  name: string
  cost: number
  fansGain: number
  heatGain: number
  reputationGain: number
  moraleGain: number
  sponsorBoost?: boolean
  merchBaseRevenue?: number
  summary: string
}

export const clubActivities: ClubActivity[] = [
  {
    id: 'open_day',
    name: '校园足球开放日',
    cost: 0,
    fansGain: 90,
    heatGain: 12,
    reputationGain: 2,
    moraleGain: 4,
    summary: '免费举办开放训练与互动射门：粉丝 +90、热度 +12、士气 +4',
  },
  {
    id: 'merch_sale',
    name: '球队限定周边义卖',
    cost: 1500,
    fansGain: 120,
    heatGain: 8,
    reputationGain: 3,
    moraleGain: 2,
    merchBaseRevenue: 2000,
    summary: '售卖队徽围巾与球衣：粉丝 +120，按现有粉丝返还 ¥2,000~¥12,000 营收',
  },
  {
    id: 'cheer_parade',
    name: '青春应援拉拉队巡演',
    cost: 2500,
    fansGain: 180,
    heatGain: 22,
    reputationGain: 6,
    moraleGain: 8,
    summary: '点燃校园主场气氛：粉丝 +180、热度 +22、声望 +6、全队士气 +8',
  },
  {
    id: 'community_clinic',
    name: '足球公益进社区',
    cost: 2000,
    fansGain: 150,
    heatGain: 10,
    reputationGain: 12,
    moraleGain: 4,
    sponsorBoost: true,
    summary: '扩大社会口碑：粉丝 +150、声望 +12，所有赞助商满意度 +1',
  },
]

export const alumniMentorConfig = {
  cooldownWeeks: 8,
  apCost: 1,
  fundsCost: 2000,
  teamExp: 50,
  samePosBonusExp: 30,
  samePosMorale: 10,
  statGain: 2,
  tpGain: 25,
  maxWallSize: 12,
  maxLegacySize: 8,
} as const
