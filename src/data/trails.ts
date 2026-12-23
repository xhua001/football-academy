import type { Quality } from './players'

// Save files count completed routes, so existing entries keep their order.
export interface Trail {
  name: string
  recommended: number
  foes: [string, string, string]
  first: Quality
  common: Quality
  rare: Quality
  chance: number
  trait: '猛攻' | '坚甲' | '疾行' | '复苏'
}

export const traits = {
  猛攻: '首领反击更强，守卫能减少伤害',
  坚甲: '首领体力更高，前锋需要加强射门',
  疾行: '首领会抢先反击，突击手能争夺先手',
  复苏: '首领第二回合回复体力，连击能加快击破',
}

function trail(name: string, recommended: number, foes: Trail['foes'], trait: Trail['trait'],
  first: Quality, common: Quality, rare: Quality, chance: number): Trail {
  return {name, recommended, foes, trait, first, common, rare, chance}
}

export const trails = [
  trail('青苔林道', 30, ['芽球怪','苔石卫兵','林间翼王'], '疾行', 'R','R','SR',15),
  trail('赤岩峡谷', 50, ['焰果怪','熔岩卫兵','赤焰翼王'], '猛攻', 'SR','SR','SSR',10),
  trail('星落雪峰', 60, ['冰晶怪','雪峰卫兵','极光翼王'], '坚甲', 'SSR','SR','SSR',30),
  trail('迷雾森林', 65, ['蘑菇精','荆棘猎手','千年树妖'], '复苏', 'SSR','SR','SSR',32),
  trail('废弃矿洞', 70, ['煤球怪','矿脉守卫','水晶巨人'], '坚甲', 'SSR','SR','SSR',35),
  trail('幽灵古堡', 74, ['烛火灵','铠甲幽魂','骷髅骑士'], '疾行', 'SSR','SR','SSR',38),
  trail('流沙遗迹', 78, ['沙团怪','遗迹沙卫','沙漠巨蝎'], '猛攻', 'SSR','SR','SSR',40),
  trail('深海神殿', 82, ['水泡灵','珊瑚卫士','深海巨兽'], '复苏', 'SSR','SR','SSR',44),
  trail('雷鸣高原', 87, ['雷云怪','闪电猎手','雷霆巨鹰'], '疾行', 'SSR','SR','SSR',48),
  trail('熔岩火山', 92, ['火山弹','熔岩魔像','烈焰魔龙'], '猛攻', 'SSR','SR','SSR',52),
  trail('天空之城', 97, ['星尘灵','飞翼卫士','苍穹守护者'], '坚甲', 'SSR','SR','SSR',56),
  trail('传奇幻境', 102, ['幻影球童','暗影队长','暗黑球王'], '复苏', 'SSR','SR','SSR',60),
]
