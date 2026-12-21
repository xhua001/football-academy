import type { HeroineId } from './heroines'

function sponsor(id: string, name: string, tier: 1 | 2 | 3 | 4, funds: number, points: number) {
  return { id, name, tier, funds, points, reputation: [0, 40, 120, 280][tier - 1] }
}

export const sponsors = [
  sponsor('noodle', '校门口老王牛肉面', 1, 2200, 5),
  sponsor('copy', '向阳图文店', 1, 2600, 3),
  sponsor('sport', '红星体育用品店', 1, 1800, 8),
  sponsor('drink', '江城运动饮料厂', 2, 4400, 10),
  sponsor('book', '新华街文教书城', 2, 5400, 6),
  sponsor('busline', '长桥公交集团', 2, 3800, 14),
  sponsor('lottery', '省体育彩票公益基金', 3, 8800, 18),
  sponsor('factory', '江南足球制造厂', 3, 7200, 26),
  sponsor('media', '南方校园体育周刊', 3, 10000, 12),
  sponsor('stride', '逐风运动科技', 4, 16000, 35),
  sponsor('star', '鸿跃民族体育', 4, 18000, 25),
  sponsor('champion', '冠军之路青训基金', 4, 13000, 50),
]

function activity(id: string, name: string, cost: number, morale: number, reputation: number,
  academics: number, heroine: HeroineId, affection: number) {
  return { id, name, cost, morale, reputation, academics, heroine, affection }
}

export const activities = [
  activity('festival', '全校足球嘉年华', 2500, 10, 24, 0, 'lin_qingxia', 5),
  activity('juggle', '高一新生趣味颠球赛', 500, 7, 8, 0, 'lin_qingxia', 4),
  activity('review', '考前通宵答疑班', 0, 0, 0, 10, 'gu_mingyue', 5),
  activity('charity', '社区敬老公益赛', 800, 4, 14, 0, 'su_wanqing', 5),
  activity('interview', '校报专访拍摄', 0, 3, 10, 0, 'chen_zhiyao', 6),
  activity('rain', '雨中加练誓师会', 0, 14, 2, 0, 'bai_ruoxi', 4),
  activity('health', '运动防护公开课', 500, 6, 0, 5, 'su_wanqing', 6),
  activity('film', '露天战术电影夜', 1000, 10, 6, 3, 'bai_ruoxi', 6),
]
