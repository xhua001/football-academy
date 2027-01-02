import {alumniMentorConfig,parseAlumniList} from '../engine/clubCultureEngine'
import {listSaveSlots,serializeGameState,migrateGameState,loadNgPlusMeta,saveNgPlusMeta} from '../engine/saveManager'
import type {AlumniEntry,GameState,Legacy} from '../engine/types'

const autoKey='football-academy:auto'
// NgPlusMeta carries genes and funds but has no badge field.
const badgesKey='football-academy:legacy-badges'
function readBadges():string[]|undefined{
  try{
    const data:unknown=JSON.parse(localStorage.getItem(badgesKey)??'null')
    if(Array.isArray(data)&&data.every(item=>typeof item==='string'))return data
  }catch{/* Older saves can still supply the original badges. */}
}
export function readAuto():GameState|null{
  try{
    const data=JSON.parse(localStorage.getItem(autoKey)??'null')
    return data&&Array.isArray(data.roster)?migrateGameState(data):null
  }catch{return null}
}
export function autosave(g:GameState){
  localStorage.setItem(autoKey,serializeGameState(g))
}
function alumniFrom(g:GameState,previous:AlumniEntry[]=[]){
  // The current graduation takes precedence over older entries with the same ID.
  return parseAlumniList([...(g.legacy?.alumniWall??[]),...(g.clubCulture?.alumniWall??[]),...previous])
    .slice(0,alumniMentorConfig.maxLegacySize)
}
export function readLegacy():Legacy|undefined{
  const meta=loadNgPlusMeta()
  const p=meta.legacyPlayer
  if(!p)return
  let badges=readBadges()
  let alumniWall=meta.alumniWall??[]
  if(!badges||!alumniWall.length){
    for(const save of [readAuto(),...listSaveSlots()]){
      badges??=save?.legacy?.badges
      if(!alumniWall.length&&save?.completed)alumniWall=alumniFrom(save)
      if(badges&&alumniWall.length)break
    }
  }
  return {gene:'stats' in p?p.stats:p,funds:meta.legacyFundsBonus,unlockedCGs:meta.unlockedCGs,
    unlockedEndings:meta.unlockedEndings,badges:badges??['graduate'],alumniWall}
}
export function saveProgress(g:GameState){
  const meta=loadNgPlusMeta()
  const unlockedCGs=[...new Set([...meta.unlockedCGs,...g.unlockedCGs])]
  const unlockedEndings=[...new Set([...meta.unlockedEndings,...g.unlockedEndings])]
  const previous=meta.alumniWall??[]
  const alumniWall=alumniFrom(g,previous)
  if(!g.legacy&&unlockedCGs.length===meta.unlockedCGs.length&&unlockedEndings.length===meta.unlockedEndings.length
    &&JSON.stringify(alumniWall)===JSON.stringify(previous))return
  saveNgPlusMeta({unlockedCGs,unlockedEndings,alumniWall,legacyFundsBonus:g.legacy?.funds??meta.legacyFundsBonus,legacyPlayer:g.legacy?.gene??meta.legacyPlayer})
  if(g.legacy){try{localStorage.setItem(badgesKey,JSON.stringify(g.legacy.badges))}catch{/* Ignore secondary badge storage failure. */}}
}
