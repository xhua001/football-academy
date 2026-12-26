import type { HeroineId } from './heroines'
import type { Quality, Stat } from './players'

export type CampusEventCategory =
  | 'training'
  | 'study'
  | 'club'
  | 'rival'
  | 'heroine'
  | 'morale'

export type CampusEventScene = 'campus' | 'pitch' | 'club' | 'library' | 'clinic' | 'roof' | 'sunset' | 'night'

export interface CampusEventEffect {
  funds?: number
  trainingPoints?: number
  reputation?: number
  teamFatigue?: number
  teamMorale?: number
  teamAcademics?: number
  captainStat?: { stat: Stat; amount: number }
  consumables?: Record<string, number>
  lootQuality?: Quality
  heroine?: { id: HeroineId; affection: number }
}

export interface CampusEventChoice {
  label: string
  hint: string
  reply: string
  effect: CampusEventEffect
}

export interface CampusEventDefinition {
  id: string
  title: string
  category: CampusEventCategory
  scene: CampusEventScene
  speaker?: HeroineId
  description: string
  choices: CampusEventChoice[]
}

export const campusEventCategoryNames: Record<CampusEventCategory, string> = {
  training: '球场加练',
  study: '学业风波',
  club: '部室经营',
  rival: '交流采风',
  heroine: '日常羁绊',
  morale: '队内氛围',
}

export const campusEvents: CampusEventDefinition[] = [
  // 1. 雨天与加练 (4)
  {
    id: 'rain_drill',
    title: '突降阵雨的傍晚加练',
    category: 'training',
    scene: 'pitch',
    description: '放学铃刚响，操场上空飘起细密阵雨。队员们正站在屋檐下望向队长，犹豫要不要冒雨练完最后一组折返跑。',
    choices: [
      {
        label: '冒雨完成高强度折返跑',
        hint: '训练点 +35 · 队长体能 +1 · 全队疲劳 +8',
        reply: '雨水拍打着球衣，大家踩着水花咬牙冲线，对抗雨战的底气更足了。',
        effect: { trainingPoints: 35, captainStat: { stat: 'stamina', amount: 1 }, teamFatigue: 8 },
      },
      {
        label: '转去走廊做战术板复盘',
        hint: '训练点 +18 · 全队学业 +2 · 疲劳 -3',
        reply: '擦干头发围在战术板前推演跑位，节奏张弛有度。',
        effect: { trainingPoints: 18, teamAcademics: 2, teamFatigue: -3 },
      },
      {
        label: '提前收队发姜茶暖身',
        hint: '经费 -¥1,200 · 全队疲劳 -10 · 士气 +8',
        reply: '热腾腾的姜茶驱散了寒意，更衣室里笑声不断。',
        effect: { funds: -1200, teamFatigue: -10, teamMorale: 8 },
      },
    ],
  },
  {
    id: 'hallway_cone',
    title: '午休操场绕桩擂台',
    category: 'training',
    scene: 'campus',
    description: '午休时分，几名边锋摆出一排雪糕筒，起哄要和队长来一场 30 秒极速带球绕桩挑战，围观的同学越聚越多。',
    choices: [
      {
        label: '全力应战，秀出极限变向',
        hint: '队长速度 +1 · 人气 +8 · 全队疲劳 +5',
        reply: '一连串丝滑变向引来满场欢呼，围观人群记住了足球部的风采！',
        effect: { captainStat: { stat: 'speed', amount: 1 }, reputation: 8, teamFatigue: 5 },
      },
      {
        label: '改成全队接力绕桩赛',
        hint: '训练点 +24 · 全队士气 +5',
        reply: '人人上场接力计时，气氛热烈又兼顾了脚下技术。',
        effect: { trainingPoints: 24, teamMorale: 5 },
      },
    ],
  },
  {
    id: 'sports_day_relay',
    title: '田径队的接力挑战书',
    category: 'training',
    scene: 'pitch',
    description: '校田径队队长带着接力棒找上门，想在课后和足球部比一场 4×100 米友谊接力，赌注是一箱运动饮料。',
    choices: [
      {
        label: '派主力冲刺阵容迎战',
        hint: '人气 +10 · 电解质水 ×2 · 全队疲劳 +7',
        reply: '最后一棒弯道反超半个身位！田径队心服口服地送上了整箱饮料。',
        effect: { reputation: 10, consumables: { electrolyte: 2 }, teamFatigue: 7 },
      },
      {
        label: '改约联合体能热身课',
        hint: '训练点 +28 · 疲劳 +3',
        reply: '双方互相交流起跑与摆臂技巧，实打实涨了不少经验。',
        effect: { trainingPoints: 28, teamFatigue: 3 },
      },
    ],
  },
  {
    id: 'night_wall_shot',
    title: '路灯下的定位球加练',
    category: 'training',
    scene: 'night',
    description: '晚自习后的校园安静下来，球场边还亮着两盏路灯。门将自告奋勇留下来陪队长加练 20 脚任意球。',
    choices: [
      {
        label: '加练 20 脚弧线任意球',
        hint: '队长射门 +1 · 训练点 +20 · 全队疲劳 +5',
        reply: '皮球划出凌厉的弧线直挂死角，门将笑着竖起大拇指。',
        effect: { captainStat: { stat: 'shooting', amount: 1 }, trainingPoints: 20, teamFatigue: 5 },
      },
      {
        label: '早点回宿舍保证睡眠',
        hint: '全队疲劳 -6 · 士气 +4',
        reply: '养足精神才是长久之道，明天训练场见！',
        effect: { teamFatigue: -6, teamMorale: 4 },
      },
    ],
  },

  // 2. 文化课与校园师长 (4)
  {
    id: 'homeroom_notes',
    title: '班主任突击检查课堂笔记',
    category: 'study',
    scene: 'library',
    description: '年级班主任抱着一摞试卷走进部室，提醒下一次月考将严格核查社团成员的文化课成绩。',
    choices: [
      {
        label: '立刻组织一小时自习互助',
        hint: '全队学业 +5 · 核桃牛奶 ×1',
        reply: '高年级带着低年级梳理错题本，班主任满意地点头离开。',
        effect: { teamAcademics: 5, consumables: { milk: 1 } },
      },
      {
        label: '请班主任担任名誉领队并采购习题册',
        hint: '经费 -¥2,000 · 全队学业 +8 · 人气 +6',
        reply: '有了精编押题卷和班主任的认可，全队对下次文化课考试底气大增。',
        effect: { funds: -2000, teamAcademics: 8, reputation: 6 },
      },
    ],
  },
  {
    id: 'study_sprint',
    title: '学霸同桌的考前押题课',
    category: 'study',
    scene: 'library',
    description: '年级前三的学霸恰好是球队忠实观众，主动提出周末免费帮队员梳理数学和英语高频考点。',
    choices: [
      {
        label: '全员认真听讲做笔记',
        hint: '全队学业 +6 · 士气 +4',
        reply: '两小时浓缩精华让大家豁然开朗，红线压力顿时轻了一大半。',
        effect: { teamAcademics: 6, teamMorale: 4 },
      },
      {
        label: '请学霸吃拉面并顺便聊聊数据分析',
        hint: '经费 -¥1,500 · 全队学业 +5 · 训练点 +25',
        reply: '学霸顺手帮球队做了一张跑动热区统计表，干货满满！',
        effect: { funds: -1500, teamAcademics: 5, trainingPoints: 25 },
      },
    ],
  },
  {
    id: 'dean_inspection',
    title: '教导主任巡视球场纪律',
    category: 'study',
    scene: 'campus',
    description: '教导主任背着手来到草皮边，盯着部室门口堆放的球袋和未擦的黑板皱起了眉头。',
    choices: [
      {
        label: '立刻带头大扫除并整理器材',
        hint: '人气 +8 · 全队学业 +3 · 全队疲劳 +4',
        reply: '二十分钟后部室窗明几净，教导主任在全校广播里表扬了足球部。',
        effect: { reputation: 8, teamAcademics: 3, teamFatigue: 4 },
      },
      {
        label: '展示球队文化课达标计划表',
        hint: '经费 +¥3,000 · 全队学业 +2',
        reply: '看到井井有条的学训平衡规划，主任破例批了一笔社团整洁补贴。',
        effect: { funds: 3000, teamAcademics: 2 },
      },
    ],
  },
  {
    id: 'physics_banana_kick',
    title: '物理老师的马格努斯效应课',
    category: 'study',
    scene: 'pitch',
    description: '物理老师兴致勃勃地抱着教学模型来到球场，想用足球现场演示旋转球与流体力学的奥秘。',
    choices: [
      {
        label: '配合示范传中与弧线球',
        hint: '队长传控 +1 · 全队学业 +4 · 训练点 +18',
        reply: '理论与脚感融会贯通，连门将都学会了提前预判旋转轨迹！',
        effect: { captainStat: { stat: 'passing', amount: 1 }, teamAcademics: 4, trainingPoints: 18 },
      },
      {
        label: '邀全班同学一起来球场旁听',
        hint: '人气 +12 · 全队学业 +3',
        reply: '一堂别开生面的室外物理课让足球部瞬间成了校园热门话题。',
        effect: { reputation: 12, teamAcademics: 3 },
      },
    ],
  },

  // 3. 器材、经费与社团 (4)
  {
    id: 'net_repair',
    title: '球门网破损紧急抢修',
    category: 'club',
    scene: 'pitch',
    description: '昨天的一脚爆射把球门边角撕开了一道口子，如果不及时处理，接下来的射门演练会频繁捡球。',
    choices: [
      {
        label: '采购高强度新球网并加固立柱',
        hint: '经费 -¥2,500 · 训练点 +35 · 全队士气 +6',
        reply: '崭新的白网挂上球门，皮球入网时清脆的刷网声令人振奋！',
        effect: { funds: -2500, trainingPoints: 35, teamMorale: 6 },
      },
      {
        label: '队员齐心用尼龙绳手工修补',
        hint: '经费 +¥1,000（省下预算）· 全队士气 +4 · 疲劳 +3',
        reply: '虽然针脚略显粗犷，但亲手补好的球网让大伙儿更有归属感。',
        effect: { funds: 1000, teamMorale: 4, teamFatigue: 3 },
      },
    ],
  },
  {
    id: 'alumni_crate',
    title: '毕业学长寄来的神秘装备箱',
    category: 'club',
    scene: 'club',
    description: '门卫室通知有一件写着「致足球部后辈」的大号包裹，打开一看竟是几年前的校队队长寄来的装备与笔记。',
    choices: [
      {
        label: '立刻开箱分发装备并研读笔记',
        hint: '随机 R 装备/技能 ×1 · 训练点 +20',
        reply: '箱底静静躺着一件保养极佳的球场装备，还有手写的战术心得！',
        effect: { lootQuality: 'R', trainingPoints: 20 },
      },
      {
        label: '投入翻新保养基金升级维护',
        hint: '经费 -¥4,000 · 随机 SR 装备/技能 ×1 · 士气 +5',
        reply: '经过专业校鞋师与器材店精细整备，一件精英级宝贝重焕锋芒！',
        effect: { funds: -4000, lootQuality: 'SR', teamMorale: 5 },
      },
    ],
  },
  {
    id: 'sport_shop_sale',
    title: '校门口体育用品店清仓特卖',
    category: 'club',
    scene: 'campus',
    description: '校门口老字号体育店换季清仓，老板认出队长是足球部主力，悄悄留了几批高性价比补给与护具。',
    choices: [
      {
        label: '打包买下特价补给箱',
        hint: '经费 -¥2,200 · 青柠复能饮 ×2 · 桂花乌龙茶 ×2',
        reply: '以市价不到一半的价格囤足了中场补给，够打好几场硬仗！',
        effect: { funds: -2200, consumables: { recovery: 2, tea: 2 } },
      },
      {
        label: '淘一件压箱底的精英器材',
        hint: '经费 -¥5,000 · 随机 SR 装备/技能 ×1',
        reply: '老板从柜台最深处捧出一件精良装备，直言「便宜卖给冲大赛的孩子」！',
        effect: { funds: -5000, lootQuality: 'SR' },
      },
      {
        label: '帮忙贴促销海报换免费试用装',
        hint: '牛肉拉面 ×1 · 电解质水 ×1',
        reply: '顺手帮老板布置完橱窗，拎回两份热乎补给。',
        effect: { consumables: { noodles: 1, electrolyte: 1 } },
      },
    ],
  },
  {
    id: 'charity_bazaar',
    title: '校园义卖日的足球部摊位',
    category: 'club',
    scene: 'campus',
    description: '学生会邀请足球部在校园文化节摆一个趣味射门挑战摊，不仅能赚取活动经费，还能拉近和全校的距离。',
    choices: [
      {
        label: '办九宫格射门赢奖品活动',
        hint: '经费 +¥5,500 · 人气 +10 · 全队疲劳 +5',
        reply: '摊位前排起长龙，经费盒塞得满满当当，全校同学玩得不亦乐乎！',
        effect: { funds: 5500, reputation: 10, teamFatigue: 5 },
      },
      {
        label: '免费开放颠球体验课拉人气',
        hint: '人气 +18 · 全队士气 +6',
        reply: '不少高一新生眼睛放光，纷纷表示下次招新一定要来报名！',
        effect: { reputation: 18, teamMorale: 6 },
      },
    ],
  },

  // 4. 对手交流与媒体采风 (4)
  {
    id: 'street_challengers',
    title: '邻校野球高手的半场踢馆',
    category: 'rival',
    scene: 'sunset',
    description: '夕阳西下，几名穿着外校球衣的少年提着球走进操场，礼貌地向队长发出 5v5 半场切磋邀请。',
    choices: [
      {
        label: '欣然应战，真刀真枪过两招',
        hint: '训练点 +40 · 人气 +10 · 全队疲劳 +7',
        reply: '高节奏的半场攻防让大家的脚下出球快了半拍，赛后双方击掌致意。',
        effect: { trainingPoints: 40, reputation: 10, teamFatigue: 7 },
      },
      {
        label: '安排轮换替补打技术交流赛',
        hint: '训练点 +22 · 全队士气 +6',
        reply: '替补队员获得宝贵实战机会，大家互相交换了训练心得。',
        effect: { trainingPoints: 22, teamMorale: 6 },
      },
    ],
  },
  {
    id: 'city_reporter',
    title: '市体育报校园专栏记者探班',
    category: 'rival',
    scene: 'pitch',
    description: '市体育报的年轻记者扛着相机来到球场，打算写一篇关于高中校园足球奋斗故事的深度专题。',
    choices: [
      {
        label: '大方接受采访并展示合练风貌',
        hint: '人气 +18 · 经费 +¥3,500',
        reply: '专栏见报后反响热烈，本地校友还顺手赞助了一笔饮水经费！',
        effect: { reputation: 18, funds: 3500 },
      },
      {
        label: '低调谢绝出镜，专心闭门备战',
        hint: '训练点 +30 · 全队士气 +4',
        reply: '少一分喧嚣，多一分沉稳，全队把注意力牢牢锁在绿茵场上。',
        effect: { trainingPoints: 30, teamMorale: 4 },
      },
    ],
  },
  {
    id: 'pro_alumni_clinic',
    title: '职业梯队学长回校特训课',
    category: 'rival',
    scene: 'pitch',
    description: '曾从本校走出的职业俱乐部青训前锋休赛期回母校探望，主动留出一下午给大家做一对一防守与射门点拨。',
    choices: [
      {
        label: '虚心请教射门与防守选位',
        hint: '队长防守 +1 · 训练点 +38 · 全队疲劳 +4',
        reply: '学长点出几个极隐蔽的站位细节，全队听完直呼受益匪浅！',
        effect: { captainStat: { stat: 'defense', amount: 1 }, trainingPoints: 38, teamFatigue: 4 },
      },
      {
        label: '邀请学长赠送签名装备鼓舞士气',
        hint: '随机 R 装备/技能 ×1 · 全队士气 +10 · 人气 +8',
        reply: '学长慷慨留下自己用过的战备护具与签名合影，士气瞬间拉满！',
        effect: { lootQuality: 'R', teamMorale: 10, reputation: 8 },
      },
    ],
  },
  {
    id: 'promo_video',
    title: '广播站与摄影社合拍宣传片',
    category: 'rival',
    scene: 'roof',
    description: '校园摄影社想在天台和绿茵场拍一支 60 秒热血短片，邀请队长和主力们出镜配合航拍。',
    choices: [
      {
        label: '全员换上正装球衣认真配合',
        hint: '人气 +20 · 全队士气 +6 · 全队疲劳 +3',
        reply: '成片在校园大屏循环播放，午休时球场围栏边多了整整一圈加油观众！',
        effect: { reputation: 20, teamMorale: 6, teamFatigue: 3 },
      },
      {
        label: '用日常训练实拍素材直接剪辑',
        hint: '人气 +10 · 训练点 +18',
        reply: '真实的汗水就是最好的镜头，既没耽误训练又收获了好口碑。',
        effect: { reputation: 10, trainingPoints: 18 },
      },
    ],
  },

  // 5. 五位校园女主日常联动 (5)
  {
    id: 'heroine_lin_drink',
    title: '林清夏的特制冰镇酸梅汤',
    category: 'heroine',
    scene: 'club',
    speaker: 'lin_qingxia',
    description: '林清夏提着两大保温桶酸梅汤小跑进部室，额角挂着汗珠笑着说：“趁冰块还没化，快叫大家来喝！”',
    choices: [
      {
        label: '和林清夏一起分给大家并道谢',
        hint: '林清夏好感 +6 · 全队疲劳 -10 · 全队士气 +8',
        reply: '酸甜冰爽下肚，疲惫一扫而空，林清夏笑得眉眼弯弯。',
        effect: { heroine: { id: 'lin_qingxia', affection: 6 }, teamFatigue: -10, teamMorale: 8 },
      },
      {
        label: '顺便请她帮忙记录今日加练数据',
        hint: '林清夏好感 +4 · 训练点 +28',
        reply: '她认真地把每组冲刺成绩工整记在册子里，效率倍增。',
        effect: { heroine: { id: 'lin_qingxia', affection: 4 }, trainingPoints: 28 },
      },
    ],
  },
  {
    id: 'heroine_su_stretch',
    title: '苏晚晴的赛前筋膜放松课',
    category: 'heroine',
    scene: 'clinic',
    speaker: 'su_wanqing',
    description: '校医务室的苏晚晴抱着一摞泡沫轴和冰敷袋走进来：“最近大家跑动量大了，今天必须把拉伸课补上。”',
    choices: [
      {
        label: '全队老老实实跟着做拉伸',
        hint: '苏晚晴好感 +6 · 全队疲劳 -14 · 青柠复能饮 ×1',
        reply: '虽然拉伸时哀嚎一片，但结束后双腿轻快得像换了双鞋！',
        effect: { heroine: { id: 'su_wanqing', affection: 6 }, teamFatigue: -14, consumables: { recovery: 1 } },
      },
      {
        label: '请教她门将与核心抗伤动作',
        hint: '苏晚晴好感 +4 · 队长守门 +1 · 全队疲劳 -6',
        reply: '她手把手纠正了落地缓冲姿势，实用又安心。',
        effect: { heroine: { id: 'su_wanqing', affection: 4 }, captainStat: { stat: 'gk', amount: 1 }, teamFatigue: -6 },
      },
    ],
  },
  {
    id: 'heroine_chen_column',
    title: '陈知遥的《绿茵英雄榜》校报特刊',
    category: 'heroine',
    scene: 'roof',
    speaker: 'chen_zhiyao',
    description: '陈知遥晃了晃刚印出来的校报样刊：“这一期我给足球部留了整整两个彩印版面，队长快挑一张封面照！”',
    choices: [
      {
        label: '选全队击掌合影作封面',
        hint: '陈知遥好感 +6 · 人气 +16 · 全队士气 +6',
        reply: '校报一发就被抢空，大家把报纸贴在了部室荣誉墙最显眼的地方！',
        effect: { heroine: { id: 'chen_zhiyao', affection: 6 }, reputation: 16, teamMorale: 6 },
      },
      {
        label: '在版面角落附带招新与赞助联系栏',
        hint: '陈知遥好感 +4 · 经费 +¥4,500 · 人气 +8',
        reply: '周边几家商铺很快打来电话赞助了一批饮用水和经费！',
        effect: { heroine: { id: 'chen_zhiyao', affection: 4 }, funds: 4500, reputation: 8 },
      },
    ],
  },
  {
    id: 'heroine_gu_audit',
    title: '顾明月的社团预算优化表',
    category: 'heroine',
    scene: 'library',
    speaker: 'gu_mingyue',
    description: '学生会会计顾明月递来一份用红蓝铅笔标得清清楚楚的表格：“这几项采购渠道重叠了，调整一下能省不少钱。”',
    choices: [
      {
        label: '照她的方案重整部室开支',
        hint: '顾明月好感 +6 · 经费 +¥6,000',
        reply: '一笔笔细账理顺之后，部室小金库立刻宽裕了不少！',
        effect: { heroine: { id: 'gu_mingyue', affection: 6 }, funds: 6000 },
      },
      {
        label: '把省下的钱拿来买全队文化课辅导资料',
        hint: '顾明月好感 +6 · 全队学业 +6 · 经费 +¥2,000',
        reply: '顾明月难得露出一丝赞许的微笑：“懂得未雨绸缪，不错。”',
        effect: { heroine: { id: 'gu_mingyue', affection: 6 }, teamAcademics: 6, funds: 2000 },
      },
    ],
  },
  {
    id: 'heroine_bai_board',
    title: '白若溪的秘密战术小黑板',
    category: 'heroine',
    scene: 'club',
    speaker: 'bai_ruoxi',
    description: '训练结束后，战术助教白若溪把写满跑位箭头的便携黑板转过来：“我整理了三套压迫与反击套路，队长先挑一套演练吧。”',
    choices: [
      {
        label: '加练高位逼抢与快速斜传',
        hint: '白若溪好感 +6 · 训练点 +38 · 全队疲劳 +4',
        reply: '球路清晰得仿佛装了导航，全队默契又上了一层楼！',
        effect: { heroine: { id: 'bai_ruoxi', affection: 6 }, trainingPoints: 38, teamFatigue: 4 },
      },
      {
        label: '一起复盘往场录像轻松聊天',
        hint: '白若溪好感 +7 · 全队士气 +6',
        reply: '她一边指着屏幕点评跑位，一边难得聊起自己小时候踢球的趣事。',
        effect: { heroine: { id: 'bai_ruoxi', affection: 7 }, teamMorale: 6 },
      },
    ],
  },

  // 6. 队员心态与团队氛围 (3)
  {
    id: 'locker_debate',
    title: '更衣室里的攻防路线争论',
    category: 'morale',
    scene: 'club',
    description: '锋线和后卫因为一次模拟赛失球在更衣室吵了起来，大家面红耳赤，谁也不肯先低头。',
    choices: [
      {
        label: '以队长身份公平复盘，化干戈为玉帛',
        hint: '全队士气 +10 · 训练点 +20',
        reply: '摆清责任与跑位补防后，两人相视一笑击掌言和，球队反而更团结了。',
        effect: { teamMorale: 10, trainingPoints: 20 },
      },
      {
        label: '干脆上场打一局 15 分钟攻防对抗赛',
        hint: '训练点 +34 · 全队疲劳 +6 · 士气 +4',
        reply: '用脚下实力说话！对抗结束大家勾肩搭背一起去买水。',
        effect: { trainingPoints: 34, teamFatigue: 6, teamMorale: 4 },
      },
    ],
  },
  {
    id: 'bench_petition',
    title: '替补席的加练请战书',
    category: 'morale',
    scene: 'sunset',
    description: '几名替补球员训练结束后没有离开，而是集体找到队长，希望能多练半小时定位球和体能，随时准备顶上。',
    choices: [
      {
        label: '亲自陪练并请大家吃夜宵拉面',
        hint: '经费 -¥1,800 · 全队士气 +12 · 训练点 +30',
        reply: '看到队长的重视，替补们斗志昂扬，板凳深度更加可靠！',
        effect: { funds: -1800, teamMorale: 12, trainingPoints: 30 },
      },
      {
        label: '肯定斗志，安排科学轻量技术课',
        hint: '训练点 +22 · 全队士气 +6',
        reply: '既保护了身体状态，又让替补席燃起了满满的求战欲。',
        effect: { trainingPoints: 22, teamMorale: 6 },
      },
    ],
  },
  {
    id: 'team_dinner',
    title: '小巷面馆的庆功团建夜',
    category: 'morale',
    scene: 'sunset',
    description: '高强度备战持续了几周，大家都有点绷得太紧。校外老字号面馆老板给足球部留了一张大圆桌。',
    choices: [
      {
        label: '大方请全队加肉加蛋畅吃一顿',
        hint: '经费 -¥3,000 · 全队士气 +15 · 全队疲劳 -12',
        reply: '热气腾腾的牛肉面下肚，大家互相打趣着立下了拿下冠军的誓言！',
        effect: { funds: -3000, teamMorale: 15, teamFatigue: -12 },
      },
      {
        label: 'AA 制喝茶聊天轻松团建',
        hint: '全队士气 +8 · 全队疲劳 -6',
        reply: '一杯桂花乌龙、几盘瓜子，轻松的欢笑让紧张情绪一扫而空。',
        effect: { teamMorale: 8, teamFatigue: -6 },
      },
    ],
  },
]
