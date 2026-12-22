export const weeklyAP=10
export const roundWeeks={
 school_league:[6,8,10,12,14],city_cup:[28,30,32],national_cup:[39,41,43,44],world_cup:[47,49,50]
}
export const examWeeks=[10,19,35,45]
export const calendar=Array.from({length:52},(_,i)=>{
 const week=i+1
 const events:string[]=[]
 const during=(a:number,b:number)=>week>=a&&week<=b
 if(week<=2)events.push('开学典礼','高一军训 / 高二高三招新')
 if(during(4,5))events.push('国庆集训营')
 if(during(6,14))events.push('高中学校联赛')
 if(examWeeks.includes(week))events.push([10,35].includes(week)?'期中考试':'期末考试')
 if(week===20)events.push('寒假开启')
 if(during(21,24))events.push('寒假冬训','春节庙会')
 if(during(25,26))events.push('春季开学','赞助续约','设施检修')
 if(during(28,33))events.push('城市赛')
 if(week===35)events.push('五一拉练')
 if(during(39,44))events.push('全国赛','高三誓师与模拟考')
 if(week===45)events.push('年度校园评级')
 if(during(45,51))events.push('暑假集训')
 if(during(47,50))events.push('世界赛')
 if(week===51)events.push('高三毕业纪念球')
 if(week===52)events.push('学年总结与毕业典礼')
 const month=[4,8,13,17,21,24,29,33,38,42,46,52].findIndex(last=>week<=last)
 return {week,month:(8+month)%12+1,events,trainingMultiplier:during(21,24)?1.3:during(4,5)||week===35||during(45,51)?1.2:1}
})
