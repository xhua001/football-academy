import type {Stat} from './players'
export interface PlayerTraits {id:string;name:string;description:string;effectKey:string}
export const traitStats:Record<string,Stat>={finisher:'shooting',playmaker:'passing',sprinter:'speed',stopper:'defense',iron_lung:'stamina',safe_hands:'gk'}
export const traits:PlayerTraits[]=[
 ['goal_machine','进球机器','出场至少15分钟，尚未破门时有99%概率在末段进球'],
 ['true_leader','领袖型','在场时对手全体六维降低10%'],
 ['finisher','临门一脚','射门提升5%'],['playmaker','中场大脑','传控提升5%'],['sprinter','追风少年','速度提升5%'],
 ['stopper','铁闸','防守提升5%'],['iron_lung','跑不死','体能提升5%'],['safe_hands','钢铁手套','守门提升5%']
].map(([id,name,description])=>({id,name,description,effectKey:id}))
