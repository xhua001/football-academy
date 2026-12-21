import type {Position,Stat} from './players'
function shape(lines:number[],bonuses:Partial<Record<Stat,number>>){
 const slots:{position:Position,x:number,y:number}[]=[{position:'GK',x:.5,y:.94}]
 lines.forEach((count,row)=>{
 const position=row===0?'DF':row===lines.length-1?'FW':'MF'
 for(let i=0;i<count;i++) slots.push({position,x:(i+1)/(count+1),y:.74-row*.62/(lines.length-1)})
 })
 return {slots,bonuses}
}
export const formations={
 '4-4-2':shape([4,4,2],{stamina:.04,passing:.02}),
 '4-3-3':shape([4,3,3],{shooting:.06,speed:.05}),
 '3-5-2':shape([3,5,2],{passing:.10}),
 '4-2-3-1':shape([4,2,3,1],{passing:.05,defense:.06}),
 '5-3-2':shape([5,3,2],{defense:.09,speed:.03})
}
export type FormationId=keyof typeof formations
