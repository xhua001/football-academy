import { heroineCheers, type HeroineCheerDefinition } from '../data/cheerAndAlbum'
import { heroineIds, type HeroineId } from '../data/heroines'
import type { AlbumMemory, GameState, Grade } from './types'

export { heroineCheers }

export interface UnlockedCheer {
  heroineId: HeroineId
  enhanced: boolean
  def: HeroineCheerDefinition
}

export function getUnlockedCheers(state: GameState): UnlockedCheer[] {
  const list: UnlockedCheer[] = []
  for (const id of heroineIds) {
    const lv = state.heroines[id]?.bondLevel ?? 1
    if (lv >= 3) {
      list.push({ heroineId: id, enhanced: lv >= 5, def: heroineCheers[id] })
    }
  }
  return list
}

const albumLimit = 60

function trimAlbum(memories: AlbumMemory[]): AlbumMemory[] {
  let excess = memories.length - albumLimit
  if (excess <= 0) return memories
  // Evict oldest entries within each tier, retaining the chronology of survivors.
  // Even an imported album consisting entirely of letters must not lose a letter.
  let kept = memories
  for (const tier of ['match', 'bond', 'milestone'] as const) {
    kept = kept.filter(({ category }) => {
      if (excess <= 0 || category === 'farewell') return true
      if (tier !== 'milestone' && category !== tier) return true
      excess--
      return false
    })
    if (!excess) break
  }
  return kept
}

export function recordAlbumMemory(state: GameState, entry: AlbumMemory): boolean {
  state.youthAlbum ??= []
  if (state.youthAlbum.some(m => m.id === entry.id)) return false
  state.youthAlbum.push({ ...entry })
  state.youthAlbum = trimAlbum(state.youthAlbum)
  return state.youthAlbum.at(-1)?.id === entry.id
}

const validCategories = new Set<AlbumMemory['category']>(['trophy', 'match', 'bond', 'award', 'cup', 'farewell'])

export function hydrateAlbum(state: GameState, raw: unknown) {
  const list: AlbumMemory[] = []
  const seen = new Set<string>()
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue
      const o = item as Record<string, unknown>
      if (typeof o.id !== 'string' || !o.id || seen.has(o.id)) continue
      if (typeof o.title !== 'string' || typeof o.detail !== 'string') continue
      const y = o.year === 1 || o.year === 2 || o.year === 3 ? o.year as Grade : 1
      const w = typeof o.week === 'number' && Number.isFinite(o.week) ? Math.max(1, Math.min(52, Math.trunc(o.week))) : 1
      const cat = typeof o.category === 'string' && validCategories.has(o.category as AlbumMemory['category'])
        ? o.category as AlbumMemory['category'] : 'match'
      seen.add(o.id)
      list.push({ id: o.id, year: y, week: w, title: o.title, detail: o.detail, category: cat })
    }
  }
  state.youthAlbum = trimAlbum(list)
}
