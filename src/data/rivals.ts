import {makePlayer,statKeys,type Player,type Position} from './players'
export type MatchTier='practice'|'school_league'|'city_cup'|'national_cup'|'world_cup'
export interface Rival {id:string; name:string; tier:MatchTier; rank:number; power:number}
function schools(tier:MatchTier,names:string,power:number):Rival[]{
 return names.split(' ').map((name,i)=>{
 const rank=tier==='practice'?1+Math.floor(i*6/32):1
 return {id:tier+'_'+(i+1),name,tier,rank,power:power+8*(rank-1)+i%4}
 })
}
export const rivals=[
 ...schools('practice','南山实验中学 滨海职高联队 老厂区子弟中学 双桥中学 青溪二中 竹园高中 河西中专 新港职高 荷塘中学 白塔高中 榕树湾中学 小城三中 西岭矿校 飞沙中学 东湖艺术中学 北岸技校 海风中学 柳林高中 红松中学 桂城中学 星海职校 松岭一中 鲸港体校 龙舟高中 雪原高中 苍山实验 塘桥外国语 北斗体育中学 红星体校附中 新城竞技学校 海岛精英高中 青训梯队二队',19),
 ...schools('school_league','市一中猛虎 育才外国语 铁路中学 实验附中 市二中雄鹰 建设中学 城南高中 东城师附中 江北中学 新华中学',35),
 ...schools('city_cup','申城虹口高中 羊城越秀实验 蓉城锦官中学 辽沈铁西高中 江城汉阳中学 鹭岛思明高中 钱塘滨江中学 金陵鼓楼高中',47),
 ...schools('national_cup','京华人大系附中 鲁能青训合作校 延边朝中闪电 沪上崇明岛中学 粤东梅州球王校 西域天山高中 渝州山城联队 青岛海牛实验',58),
 ...schools('world_cup','东京青空高校 首尔江南体高 圣保罗青年学院 巴塞罗那海岸U18 慕尼黑青年营 曼彻斯特红狮青训',70)
]
const roles:Position[]=['GK','DF','DF','DF','DF','MF','MF','MF','MF','FW','FW','GK','DF','DF','MF','MF','FW','FW']
const names='星野 晨跃 立川 子豪 远帆 文涛 一鸣 逸风 志坚 皓天 博宇 嘉辰 凯旋 宇航 俊杰 彦霖 明哲 致远'.split(' ')
const foreign='雷奥 尼科 卡洛 乔治 卢卡 费利克斯 里奥 阿兰 米洛 雨果 蒂亚戈 凯文 丹尼尔 伊万 马尔科 哈里 拉菲 丹特'.split(' ')
export function generateRivalSquad(rivalId:string,transfers:readonly Player[]=[]):Player[]{
 const index=rivals.findIndex(r=>r.id===rivalId)
 const team=rivals[index]
 if(!team)throw new Error('未知对手')
 const squad=roles.map((pos,i)=>{
 const seed=index*19+i
 const name=team.tier==='world_cup'?foreign[(seed+7)%18]+'·'+['东','韩','席尔瓦','加西亚','韦伯','布朗'][index-58]:'李王田吴何孙刘赵胡沈杨姚黄徐秦唐顾马周谢陈'[seed%21]+names[(i+index)%18]
 const quality=team.power>=58&&[0,8,10].includes(i)?'SSR':team.power>=35&&[2,7,9].includes(i)?'SR':'R'
 const p=makePlayer(team.id+'-'+i,name,pos,team.power-(i>=11?5:0),seed,quality,(seed%3+1) as 1|2|3)
 if(quality!=='R')p.traits.push(({GK:'safe_hands',DF:'stopper',MF:'playmaker',FW:'finisher'})[pos])
 return p
 })
 // After a transfer the same player cannot turn out for both schools.
 const unavailable=new Set(transfers.map(p=>p.id))
 if(!squad.some(p=>unavailable.has(p.id)))return squad
 const bench=squad.slice(11).filter(p=>!unavailable.has(p.id))
 const starters=squad.slice(0,11).map((p,i)=>{
   if(!unavailable.has(p.id))return p
   const reserve=bench.findIndex(b=>b.position===p.position)
   if(reserve>=0)return bench.splice(reserve,1)[0]
   // Repeated visits can exhaust one position's reserves.
   let id=rivalId+'-youth-'+i
   while(unavailable.has(id))id+='-next'
   return makePlayer(id,'新生'+(i+1)+'号',p.position,team.power-5,index*19+i)
 })
 return starters.concat(bench)
}
export function pickRecruitCandidates(squad:Player[],excluded:string[]=[]):Player[]{
 const seen=new Set(excluded)
 const value=(p:Player)=>({R:0,SR:1000,SSR:2000})[p.quality]+statKeys.reduce((n,k)=>n+p.stats[k],0)
 return squad.slice(0,11).filter(p=>{
 if(seen.has(p.id))return false
 seen.add(p.id);return true
 }).sort((a,b)=>value(b)-value(a)).slice(0,3).map(p=>({...p,stats:{...p.stats},traits:[...p.traits]}))
}
