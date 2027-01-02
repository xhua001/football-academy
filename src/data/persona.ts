import type { AwakeningId, Position, Stat } from './players'

export type FormState = 'hot' | 'good' | 'normal' | 'cold'

export const forms = {
  hot:    { label: '绝佳', arrow: '↑', multiplier: 1.08, next: 'hot' },
  good:   { label: '良好', arrow: '↗', multiplier: 1.04, next: 'hot' },
  normal: { label: '平稳', arrow: '→', multiplier: 1, next: 'good' },
  cold:   { label: '低迷', arrow: '↓', multiplier: 0.94, next: 'normal' },
} as const satisfies Record<FormState, { label: string; arrow: string; multiplier: number; next: FormState }>

export const jerseyPreferences: Record<Position, number[]> = {
  GK: [1, 12, 23, 31],
  DF: [2, 3, 4, 5, 13, 15, 16],
  MF: [6, 8, 10, 14, 18, 20],
  FW: [9, 11, 7, 17, 19, 21],
}

export const isJerseyNumber = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 99

export const specialtyNames: Record<Stat, string> = {
  shooting: '射门', passing: '传控', speed: '速度', defense: '防守', stamina: '体能', gk: '守门',
}

export const aceSkillCutIns: Record<AwakeningId, { title: string; quote: string; color: string }> = {
  lethal_ace: { title: '绝杀爆射', quote: '禁区之内，由我终结！', color: '#ff9066' },
  maestro: { title: '上帝视角直塞', quote: '球场上的每一条路线，我早已看穿。', color: '#80daff' },
  speedster: { title: '极速外道超车', quote: '追得上我的背影再说吧！', color: '#ffde52' },
  iron_captain: { title: '钢铁铲断壁垒', quote: '想要过我这关，没那么容易！', color: '#c2baff' },
  iron_lung: { title: '九十分钟永动', quote: '只要终场哨没响，我就不会停下脚步！', color: '#69f5be' },
  guardian_wall: { title: '神之指尖扑救', quote: '这座球门，由我死守到底！', color: '#71f4ff' },
}

export const farewellTemplates: Record<Position, string> = {
  GK: '从球门前望过去，我总能一眼认出你们的背影。下次有人扑出点球，记得替我跑回去，给他一个大大的拥抱。',
  DF: '还记得雨里那次解围吗？我摔了一身泥，你们一个个伸手来拉我。以后防线交给你们了，也别忘了拉身边的人一把。',
  MF: '最舍不得的是接球前那一声喊。闭着眼，我都知道该往哪儿传。哪天我回来看球，让我再听听你们的声音吧。',
  FW: '我还留着第一次进球那天的合照。照片里我跑得最快，可笑得最开心的，是给我传球的你。下一球，轮到我在看台上为你欢呼了。',
}
