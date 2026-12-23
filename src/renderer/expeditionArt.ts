type Brush = CanvasRenderingContext2D
const ink = '#152944'
const gold = '#ffc84f'
const ivory = '#fff9d8'

// The trail is drawn in 200-unit-high strips. Each biome has a separate skyline,
// roadside silhouette and boss, with the same lighting palette throughout.
const palettes = [
  // sky, horizon, far ridge, shaded ridge, verge, track, creature, highlight
  ['#55c3f3','#fff8c3','#8ace9a','#348c79','#97d84f','#f7cd82','#6fc947','#d8ff70'],
  ['#ffa06b','#fff3be','#ee9665','#b8523e','#e78244','#ffca79','#e54837','#ffbe32'],
  ['#5383d3','#eeffff','#9bc7f0','#547fab','#a8e0ff','#f4faff','#67ceff','#d9faff'],
  ['#419ba6','#ceffc7','#69b2a0','#276976','#5fba81','#c8d89a','#ae754e','#87e45d'],
  ['#152049','#7674af','#473e75','#282c56','#665b94','#a899bc','#785aea','#7ffaff'],
  ['#292759','#d598c2','#67558f','#323554','#775d94','#bba8c5','#5a6e91','#ddd5ff'],
  ['#ee9873','#ffe6a8','#edac64','#c97940','#e99652','#ffdf8d','#c85a48','#ffa82c'],
  ['#065088','#57ddd1','#1796ac','#145475','#3da9aa','#b0e29d','#4957bc','#ff8ec2'],
  ['#384577','#b89edc','#7c7fb4','#414176','#8f96b6','#d4c8a1','#ed9432','#fff665'],
  ['#591e41','#ff9b56','#b03a40','#4e263f','#733344','#bf7866','#cd3833','#ffbf26'],
  ['#477ee6','#fff3cf','#9dbee0','#6490c9','#b5e4e8','#ffefc2','#60b7de','#fff69e'],
  ['#180d4b','#c37eee','#6d52b6','#352668','#8053bd','#d2aed4','#572999','#ff4d92'],
].map(([sky,light,far,near,verge,track,body,accent])=>({sky,light,far,near,verge,track,body,accent}))
type Palette = typeof palettes[number]
const palette = (stage:number) => palettes[stage-1] ?? palettes[0]

export function oval(c:Brush,x:number,y:number,w:number,h:number,color:string,edge='',line=2) {
  c.beginPath()
  c.ellipse(x,y,w,h,0,0,Math.PI*2)
  c.fillStyle=color
  c.fill()
  if(edge){ c.lineWidth=line; c.strokeStyle=edge; c.stroke() }
}

export function shape(c:Brush,points:number[],color:string,edge='',line=2) {
  c.beginPath()
  c.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.closePath()
  c.fillStyle=color
  c.fill()
  if(edge){ c.lineWidth=line; c.strokeStyle=edge; c.stroke() }
}

export function spark(c:Brush,x:number,y:number,r:number,color:string) {
  shape(c,[x,y-r,x+r*.22,y-r*.21,x+r*.72,y,x+r*.22,y+r*.21,x,y+r,x-r*.22,y+r*.21,x-r*.72,y,x-r*.22,y-r*.21],color)
}

function rect(c:Brush,x:number,y:number,w:number,h:number,color:string) {
  c.fillStyle=color
  c.fillRect(x,y,w,h)
}

// Repeat motifs just beyond either edge, keeping the same seed as each passes.
function strip(width:number,step:number,scroll:number,draw:(x:number,seed:number)=>void) {
  const start=Math.floor(scroll/step)-1
  for(let i=start;i<=start+2+Math.ceil(width/step);i++){
    const n=Math.sin(i*147.7)*311.9
    draw(i*step-scroll,n-Math.floor(n))
  }
}

function landmark(c:Brush,stage:number,p:Palette) {
  const {near,verge,light}=p
  switch(stage) {
    case 1: case 4: {
      rect(c,-5,-65,10,65,near)
      for(const [x,y,r] of [[-15,-47,20],[15,-47,18],[0,-67,22]]){
        oval(c,x,y,r,r,near)
        oval(c,x-1,y-5,r-1,r-4,stage===1?'#4bb76c':'#418988')
        oval(c,x-4,y-11,r*.6,r*.41,stage===1?'#83cd66':'#68ac8e')
      }
      if(stage===4)for(const x of [-20,16,22])rect(c,x,-53,1.6,30+x*.6,near)
      break
    }
    case 2: case 10:
      shape(c,[-45,0,-30,-30,-21,-32,-18,-63,15,-63,21,-15,40,0],near)
      shape(c,[-18,-63,-3,-63,-11,-32,-21,-32],verge)
      shape(c,[-30,-30,19,-30,18,-26,-32,-22],verge)
      if(stage===10)shape(c,[-7,-63,6,-63,-4,-38,3,-30,-10,0,-4,-30,-9,-37],gold)
      break
    case 3: case 9:
      for(const i of [0,1,2]){
        const y=i*20
        shape(c,[-29+i*4,-y,0,-50-y,29-i*4,-y],near)
        shape(c,[-24+i*4,-y-8,0,-50-y,24-i*4,-y-8,3,-16-y,-5,-9-y],stage===3?'#e7f9ff':'#586597')
      }
      break
    case 5: case 12:
      for(const tilt of [-.55,.42,0]){
        c.save()
        c.rotate(tilt)
        const top=tilt?-42:-77
        shape(c,[-11,0,-12,top+19,0,top,12,top+19,9,0],near)
        shape(c,[-10,0,-12,top+19,0,top,-3,-22],verge)
        shape(c,[0,top,-12,top+19,-3,top+15,12,top+19],p.accent)
        c.restore()
      }
      break
    case 6:
      rect(c,-35,-32,70,32,near)
      for(const x of [-23,0,23]){
        const top=x?-52:-75
        rect(c,x-10,top,20,-top,near)
        shape(c,[x-14,top,x,top-25,x+14,top],near)
        for(const offset of [-6,3])rect(c,x+offset,top+7,3,10,light)
      }
      break
    case 7:
      shape(c,[-90,0,-6,-87,88,0],near)
      shape(c,[-90,0,-6,-87,27,0],verge)
      shape(c,[-22,-70,-6,-87,12,-70],light)
      break
    case 8: case 11:
      for(const x of [-22,19]){
        rect(c,x-6,-56,13,56,near)
        rect(c,x-6,-56,4,56,verge)
        rect(c,x-10,-61,21,6,near)
      }
      shape(c,[-38,-61,-3,-80,35,-61],near)
      shape(c,[-38,-61,-3,-80,35,-61,-3,-74],light)
      break
  }
}

export function scenery(c:Brush,w:number,stage:number,scroll:number,t:number) {
  const p=palette(stage)
  const sky=c.createLinearGradient(0,0,0,126)
  sky.addColorStop(0,p.sky)
  sky.addColorStop(1,p.light)
  c.fillStyle=sky
  c.fillRect(0,0,w,200)
  const nocturnal=[5,6,9,10,12].includes(stage)
  if(stage!==8&&stage!==5){
    const x=w*.73
    oval(c,x,39,36,36,'#fff5ad33')
    oval(c,x,39,27,27,'#fff7c944')
    oval(c,x,39,20,20,stage===10?'#ff8845':ivory)
    if(stage===12)oval(c,x,39,17,17,'#31154d')
  }
  if(stage===8){
    strip(w,94,scroll*.08,(x,n)=>shape(c,[x,0,x+40*n,0,x-40,137,x-116,137],'#97ffff21'))
  }else if(stage===5){
    strip(w,72,scroll*.13,(x,n)=>shape(c,[x-48,0,x,30+40*n,x+34,0],p.near))
  }else if(stage===9){
    shape(c,[.32*w,0,.32*w-21,34,.32*w-7,32,.32*w-25,77,.32*w+8,22,.32*w-10,24,.32*w+13,0],'#fff7ca')
  }else if(!nocturnal){
    strip(w,173,scroll*.1+t*3,(x,n)=>{
      const y=23+n*42
      oval(c,x+14,y-6,24,10,'#ffffff88')
      oval(c,x,y,44,6,'#ffffffba')
    })
  }
  strip(w,118,scroll*.17,(x,n)=>{
    const top=18+47*n
    shape(c,[x-119,127,x,top,x+117,127],p.far)
    shape(c,[x,top,x+117,127,x+51,127],'#143e701c')
    if(stage===3)shape(c,[x-39,top+27,x,top,x+35,top+29,x+7,top+20,x-6,top+26,x-16,top+19],ivory)
  })
  strip(w,stage===7?194:116,scroll*.36,(x,n)=>{
    const size=.56+.58*n
    c.save()
    c.translate(x,118)
    c.scale(size,size)
    landmark(c,stage,p)
    c.restore()
  })
  if(stage===4||stage===11)rect(c,0,79,w,19,'#ffffff42')
  if(stage===10)rect(c,0,102,w,15,'#ff8038')
  strip(w,59,scroll*.62,(x,n)=>oval(c,x,119,41,9+17*n,p.near))
  rect(c,0,119,w,81,p.verge)
  rect(c,0,124,w,4,'#ffffff52')
  rect(c,0,129,w,54,p.track)
  rect(c,0,129,w,5,'#5939391f')
  rect(c,0,177,w,7,'#69293419')
  strip(w,85,scroll,(x,n)=>{
    oval(c,x,132,14,3,p.verge)
    oval(c,x+39,178,8+15*n,3,p.verge)
    oval(c,x+12,143+n*26,7+n*7,1.8,'#421a4222')
    oval(c,x+48,155-n*13,4+n*5,1.4,'#ffffff77')
    oval(c,x-4,174,5,1.4,'#72211b20')
    shape(c,[x-9,126,x-15,108,x-3,119,x,101,x+3,118,x+11,112,x+7,126],p.verge)
  })
  strip(w,67,scroll*1.12,(x,n)=>{
    const y=193+5*n
    shape(c,[x-19,200,x-24,y-9,x-6,y,x-7,y-14,x,y,x+17,y-8,x+13,200],p.near)
    oval(c,x+6,y-4,4,3,n>.49?ivory:gold)
    oval(c,x+34,y-1,10,2,'#ffffff52')
  })
  strip(w,39,scroll*.43+t*7,(x,n)=>{
    const y=((n*97+t*(stage===8?-12:5))%110+110)%110
    if(stage===8)oval(c,x,y,2+4*n,2+4*n,'#b5fff836','#a2fcffe0',.9)
    else if(nocturnal)spark(c,x,y,2+1.5*Math.sin(n*5+t*2),stage===10?gold:ivory)
    else oval(c,x,y,1+n*2,1+n,'#ffffd5c9')
  })
}

function mirrors(c:Brush,draw:()=>void){
  for(const sign of [1,-1]){
    c.save()
    c.scale(sign,1)
    draw()
    c.restore()
  }
}

function wings(c:Brush,p:Palette,t:number,feathers:boolean){
  c.save()
  c.translate(24,0)
  c.rotate(Math.sin(t*6)*.18)
  if(feathers){
    for(let i=0;i<4;i++){
      shape(c,[0,1,18,-12,46,-41,40,-19,23,0,1,8],i%2===0?p.accent:ivory,ink)
      c.rotate(.31)
    }
  }else{
    shape(c,[1,26,-5,-16,22,-35,42,-33,37,-19,36,14,22,2,14,22,7,12],p.body,ink,3)
    shape(c,[0,9,19,-24,35,-28,22,-17,31,2,20,-6,15,10,12,0],p.accent)
  }
  c.restore()
}

function crown(c:Brush){
  shape(c,[-20,-31,-25,-51,-10,-43,0,-60,10,-43,25,-51,20,-31],gold,ink,3)
  shape(c,[0,-51,6,-44,0,-37,-6,-44],'#ef4873',ink,1.5)
  rect(c,-18,-36,36,3,ivory)
}

function bossLimbs(c:Brush,stage:number,p:Palette,t:number) {
  const bob=Math.sin(t*4)*3
  // One side, mirrored by monster(). The silhouette remains legible at small sizes.
  switch(stage){
    case 1: case 2: case 3:
      wings(c,p,t,stage===3)
      if(stage===1)shape(c,[11,-17,30,-45,41,-49,34,-23],p.accent,ink)
      if(stage===2)shape(c,[11,-16,42,-53,32,-7],gold,ink)
      if(stage===3)shape(c,[5,-17,22,-54,32,-30,26,-15],p.body,ink)
      break
    case 4:
      shape(c,[15,30,42,46,28,46,18,39,-1,48],p.body,ink,3)
      shape(c,[23,11,43,1,39,-15,32,-22,34,-36,43,-27,50,-45,51,-14,64,-21,62,-9,40,14,20,23],p.body,ink,3)
      oval(c,52,-39+bob,14,12,p.accent,ink)
      break
    case 5:
      shape(c,[15,-3,32,-39,33,-17,48,-34,47,-2,33,9],p.accent,ink,3)
      shape(c,[27,13+bob,42,bob,59,7+bob,61,28+bob,40,34+bob,28,30+bob],p.body,ink,3)
      shape(c,[30,14+bob,43,7+bob,53,11+bob,42,14+bob],p.accent)
      break
    case 6:
      shape(c,[18,16,45,-5,65,32,36,28,27,38],p.body,ink,3)
      shape(c,[27,5,40,-11,57,-2,56,24,44,37,29,19],p.accent,ink,3)
      shape(c,[32,6,41,-4,52,1,51,19,44,28,35,15],p.body)
      spark(c,43,9,11,gold)
      break
    case 7:
      for(let i=0;i<3;i++){
        shape(c,[12,31,39+7*i,14+6*i,51+7*i,42,39+7*i,29+4*i,13,42],p.body,ink)
      }
      c.translate(0,bob)
      shape(c,[25,6,39,-8,36,-19,47,-36,51,-18,63,-30,65,-11,55,1,45,2,31,19],p.body,ink,3)
      break
    case 8:
      c.rotate(Math.sin(t*6)*.08)
      for(const y of [-16,16]){
        shape(c,[18,y,41,y-6,57,y+12,63,y-8,70,y+5,62,y+25,43,y+24,36,y+10,21,y+17],p.body,ink,3)
        for(const [x,dy] of [[34,5],[45,16],[57,18]])oval(c,x,y+dy,3,3,p.accent)
      }
      break
    case 9:
      wings(c,p,t,true)
      shape(c,[4,-20,26,-47,22,-32,44,-37,23,-11],p.accent,ink)
      break
    case 10:
      wings(c,p,t,false)
      shape(c,[8,-25,27,-38,34,-53,37,-34,24,-17],ivory,ink,3)
      break
    case 11:
      wings(c,p,t,true)
      shape(c,[16,-9,23,-43,42,-35,24,7],gold,ink)
      break
    case 12:
      shape(c,[5,-12,30,-16,65,34,43,29,54,42,12,35],p.accent,ink,3)
      shape(c,[5,-22,43,-42,43,-27,20,-18],p.body,ink,3)
      break
  }
}

export function football(c:Brush,x:number,y:number,r:number,spin:number) {
  oval(c,x,y,r,r,'#ffffff',ink,r*.18)
  c.save()
  c.translate(x,y)
  c.rotate(spin)
  c.scale(r,r)
  shape(c,[0,-.44,.42,-.14,.26,.38,-.28,.38,-.42,-.14],ink)
  for(let i=0;i<5;i++){
    shape(c,[-.35,-.9,0,-.67,.35,-.9],ink)
    c.rotate(Math.PI*.4)
  }
  c.restore()
}

export function monster(c:Brush,stage:number,t:number,kind:'boss'|'elite'|'mob') {
  const p=palette(stage)
  const boss=kind==='boss', elite=kind==='elite'
  const stone=elite||(boss&&[4,5,6,11].includes(stage))
  const mask=boss&&(stage===6||stage===11)
  const color=elite?p.near:p.body
  const bob=2*Math.sin(t*5)
  mirrors(c,()=>{
    oval(c,17,34,15,10,color,ink,3)
    if(boss)bossLimbs(c,stage,p,t)
    if(elite){
      shape(c,[26,26,39,-15,60,2,52,34],p.body,ink,3)
      shape(c,[32,19,41,-9,54,3],p.accent)
      shape(c,[3,-8,12,-46,32,-53,31,-18],p.accent,ink,3)
    }
    if(kind==='mob'){
      c.rotate(bob*.02)
      const style=stage%3
      if(style===1)shape(c,[0,-16,13,-46,47,-54,39,-29],p.accent,ink,3)
      if(style===2)shape(c,[12,-15,17,-51,35,-16],p.accent,ink,3)
      if(style===0)oval(c,28,-19,14,14,p.accent,ink,3)
    }
  })
  if(stone){
    shape(c,[-38,17,-33,-23,-15,-35,15,-35,33,-23,38,17,21,36,-21,36],color,ink,3)
    shape(c,[-32,-22,-15,-35,15,-35,32,-22,20,-14,-21,-14],p.accent)
    shape(c,[-35,12,-20,18,22,18,34,12,20,33,-20,33],'#26193a66')
  }else{
    oval(c,0,3,36,35,color,ink,3)
    oval(c,-9,-19,11,5,'#ffffff66')
    oval(c,0,24,21,9,'#ffedc768')
  }
  if(boss&&stage===4){
    for(const [x,y,r] of [[0,-34,27],[-24,-30,19],[24,-30,19]])oval(c,x,y+bob,r,r*.66,p.accent,ink)
  }
  if(mask){
    shape(c,[-31,-9,0,-20,31,-9,26,13,15,17,11,29,-11,29,-15,17,-26,13],ivory,ink,2)
    for(const x of [-6,0,6])rect(c,x-1,22,2,7,ink)
  }
  mirrors(c,()=>{
    shape(c,[4,2,25,-8,22,8,14,13,8,11],mask?ink:ivory,ink,2.5)
    oval(c,12,6,3,4,mask?'#f25a67':ink)
  })
  if(!mask){
    shape(c,[-9,17,0,21,9,17,4,24,-4,24],ink)
    if(boss&&stage===9)shape(c,[0,5,11,16,0,28,-11,16],gold,ink)
    if(boss&&stage===10)mirrors(c,()=>shape(c,[3,18,11,17,7,27],ivory,ink,1))
  }
  if(boss){
    if(stage<=3||stage===12)crown(c)
    if(stage===11){
      oval(c,0,-51+bob,27,7,gold,ink)
      oval(c,0,-51+bob,18,3,ivory)
    }
    if(stage===12)football(c,-39,18+bob,15,t)
    if(stage===5||stage===8)shape(c,[0,-49,11,-28,0,-15,-11,-28],p.accent,ink)
  }
}

export function chest(c:Brush,open:boolean) {
  if(open){
    shape(c,[-30,-11,-46,-83,46,-83,30,-11],'#ffed7673')
    shape(c,[-34,-14,-29,-49,29,-49,34,-14],'#a74128',ink,3)
    rect(c,-24,-43,48,24,'#64273b')
    for(let i=-1;i<=1;i++)oval(c,i*14,-24,11,11,gold,ink)
  }else shape(c,[-34,-12,-34,-25,-23,-34,23,-34,34,-25,34,-12],'#e47736',ink,3)
  shape(c,[-34,-13,34,-13,33,18,-33,18],'#aa4631',ink,3)
  for(const x of [-28,20])rect(c,x,-26,8,42,gold)
  rect(c,-34,-16,68,7,gold)
  shape(c,[-8,-15,8,-15,8,1,-8,1],gold,ink)
  rect(c,-2,-10,4,7,ink)
}

export function camp(c:Brush,t:number) {
  shape(c,[-45,24,-16,-42,20,-42,47,24],gold,ink,3)
  shape(c,[-15,-42,16,24,-45,24],'#f38b42',ink,2)
  shape(c,[-15,-21,1,24,-32,24],ink)
  shape(c,[24,30,35,-4,40,5,47,-12,52,15,47,30],'#ff6b31',ink,2)
  oval(c,40,20,8,9+Math.sin(t*9)*3,gold)
}
