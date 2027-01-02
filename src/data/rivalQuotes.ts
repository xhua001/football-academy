import { roundWeeks } from './calendar'
import type { MatchTier } from './rivals'

type OfficialTier = Exclude<MatchTier, 'practice'>
type HeadToHead = { wins: number; draws: number; losses: number }

const rivalQuotes = {
  school_league: {
    关键战: ['放学后的加练，就等今天这三分。', '你们的边路快？来追追我们的直塞球。'],
    收官战: ['最后一轮了，留点力气给谁看？', '等终场哨响，你们再看积分榜吧。'],
  },
  city_cup: {
    关键战: ['这座城的球场，我们从小踢到大。', '看台上坐着全班同学，今天可不能让他们白跑。'],
    半决赛: ['决赛的看台，我们已经约好家人了。', '再赢一场，就能在主场灯光下踢决赛了。'],
    决赛: ['明早的城市头版，记得找我们的合影。', '奖杯回学校的路线，我们都想好了。'],
  },
  national_cup: {
    关键战: ['坐了一夜火车，可没打算今天就回去。', '你们那套角球配合，我们在录像里看了十遍。'],
    半决赛: ['全校都在等我们把决赛的门票带回去。', '想进决赛？先过我们这条后防线。'],
    决赛: ['等了三年的这一脚，我敢射，你们敢接吗？', '队长袖标里缝着学长的名字，今天一起捧杯。'],
  },
  world_cup: {
    关键战: ['听不懂我们的喊声？看球往哪儿走。', '跨过半个地球，就是想试试你们的防线。'],
    半决赛: ['离世界之巅还有两场，我们一场也不想少踢。', '想跟上我们的节奏，从第一脚就别眨眼。'],
    决赛: ['家乡那边天快亮了，大家都在等我们举杯。', '世界都在看，这最后一球，我们来踢。'],
  },
}

function roundQuotes(tier: OfficialTier, round: number) {
  const remaining = roundWeeks[tier].length - round
  if (tier === 'school_league') {
    const stage = remaining === 0 ? '收官战' : '关键战'
    return { stage, lines: rivalQuotes[tier][stage] }
  }
  const stage = remaining === 0 ? '决赛' : remaining === 1 ? '半决赛' : '关键战'
  return { stage, lines: rivalQuotes[tier][stage] }
}

export function getRivalDeclaration(tier: OfficialTier, rivalId: string, round: number, record?: HeadToHead) {
  const { stage, lines } = roundQuotes(tier, round)
  let index = round
  for (const char of rivalId) index += char.charCodeAt(0)
  const history = record && record.wins + record.draws + record.losses > 0
    ? `交锋记录 · ${record.wins}胜 ${record.draws}平 ${record.losses}负${record.losses > 0 ? ' · 复仇之战！' : ''}`
    : ''
  return { stage, quote: lines[index % lines.length], history }
}
