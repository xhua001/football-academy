import type { HeroineId } from './heroines'

export interface HeroineCheerDefinition {
  heroineId: HeroineId
  name: string
  baseSummary: string
  enhancedSummary: string
  spiritGain?: [number, number]
  spiritChargeBonus?: [number, number]
  fatigueRelief?: [number, number]
  moraleGain?: [number, number]
  conversionBonus?: [number, number]
  keyMomentBonus?: [number, number]
  possessionBonus?: [number, number]
  suppressionBonus?: [number, number]
}

export const heroineCheers: Record<HeroineId, HeroineCheerDefinition> = {
  lin_qingxia: {
    heroineId: 'lin_qingxia',
    name: '经理哨声激励',
    baseSummary: '燃魂 +30，15 分钟内燃魂蓄力 +25%',
    enhancedSummary: '燃魂 +50，15 分钟内燃魂蓄力 +35%',
    spiritGain: [30, 50],
    spiritChargeBonus: [0.25, 0.35],
  },
  su_wanqing: {
    heroineId: 'su_wanqing',
    name: '冰浴急救补给',
    baseSummary: '场上全员本场疲劳 -12',
    enhancedSummary: '场上全员本场疲劳 -20，士气 +8',
    fatigueRelief: [12, 20],
    moraleGain: [0, 8],
  },
  chen_zhiyao: {
    heroineId: 'chen_zhiyao',
    name: '闪光灯连拍',
    baseSummary: '全员士气 +15，15 分钟射门转化 +4%',
    enhancedSummary: '全员士气 +25，15 分钟射门转化 +6%',
    moraleGain: [15, 25],
    conversionBonus: [0.04, 0.06],
  },
  gu_mingyue: {
    heroineId: 'gu_mingyue',
    name: '数据推演指令',
    baseSummary: '15 分钟关键时刻成功率 +8%',
    enhancedSummary: '15 分钟关键时刻成功率 +12%',
    keyMomentBonus: [0.08, 0.12],
  },
  bai_ruoxi: {
    heroineId: 'bai_ruoxi',
    name: '边线战术压制',
    baseSummary: '15 分钟控球 +5%、压制对手 +5%',
    enhancedSummary: '15 分钟控球 +8%、压制对手 +8%',
    possessionBonus: [0.05, 0.08],
    suppressionBonus: [0.05, 0.08],
  },
}
