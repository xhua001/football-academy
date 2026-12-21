import { baseBonuses, campusSize, facilities, starterFacilities, type Bonuses, type Facility } from '../data/facilities'
import { combos, type Combo } from '../data/combos'
import { passiveBonuses } from './heroineEngine'
import type { GameState, PlacedFacility } from './types'

type Plot = Pick<PlacedFacility, 'facilityId' | 'x' | 'y'>
const catalog = [...facilities, ...starterFacilities]

export function facilityDefinition(id: string) {
  const data = catalog.find(f => f.id === id)
  if (!data) throw new Error('未知设施')
  return data
}

export function occupiedCells({ x, y, facilityId }: Plot) {
  const { width, height } = facilityDefinition(facilityId)
  return Array.from({ length: width * height }, (_, i) =>
    ({ x: x + (i % width), y: y + Math.floor(i / width) }))
}

// Signed distance between half-open footprint intervals. Zero means their edges touch.
function gaps(a: Plot, b: Plot) {
  const fa = facilityDefinition(a.facilityId)
  const fb = facilityDefinition(b.facilityId)
  return [
    Math.max(a.x - b.x - fb.width, b.x - a.x - fa.width),
    Math.max(a.y - b.y - fb.height, b.y - a.y - fa.height),
  ]
}

export function canPlaceFacility(placed: Plot[], candidate: Plot) {
  const { x, y } = candidate
  const { width, height } = facilityDefinition(candidate.facilityId)
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 &&
    x + width <= campusSize && y + height <= campusSize &&
    !placed.some(p => gaps(p, candidate).every(gap => gap < 0))
}

function adjacent(a: Plot, b: Plot) {
  const [dx, dy] = gaps(a, b)
  return (dx === 0 && dy < 0) || (dy === 0 && dx < 0)
}

// Three connected buildings always have a central member touching both others.
// Testing each possible center handles duplicate buildings without merging distant groups.
function connected(placed: Plot[], { requires }: Combo) {
  return placed.some(center => requires.some(id => id === center.facilityId) &&
    requires.every(id => id === center.facilityId ||
      placed.some(other => other.facilityId === id && adjacent(center, other))))
}

export function detectActiveCombos(placed: Plot[]) {
  return combos.filter(c => connected(placed, c))
}

// Use the same ranking for the catalogue and the final purchase. Re-evaluate
// against the draft before spending so a stale suggestion cannot overlap a building.
function purchasePlan(placed: Plot[], facility: Facility, active: Combo[]) {
  const related = combos.filter(c => !active.includes(c) && c.requires.includes(facility.id))
  const possible = related.filter(c =>
    c.requires.every(id => id === facility.id || placed.some(p => p.facilityId === id)))
  const partners = new Set<string>(related.flatMap(c => c.requires).filter(id => id !== facility.id))
  const candidates = []
  for (let y = 0; y <= campusSize - facility.height; y++) {
    for (let x = 0; x <= campusSize - facility.width; x++) {
      const plot = { x, y, facilityId: facility.id }
      if (!canPlaceFacility(placed, plot)) continue
      const matches = possible.filter(c => connected([...placed, plot], c))
      const neighbors = placed.filter(p => adjacent(p, plot))
      const partner = neighbors.some(p => partners.has(p.facilityId))
      const same = neighbors.some(p => facilityDefinition(p.facilityId).category === facility.category)
      const distance = (2*x + facility.width - campusSize)**2 + (2*y + facility.height - campusSize)**2
      candidates.push({ x, y, combos: matches, partner, same, distance })
    }
  }
  // Row-major traversal breaks ties deterministically.
  candidates.sort((a,b) => b.combos.length - a.combos.length ||
    Number(b.partner) - Number(a.partner) || Number(b.same) - Number(a.same) || a.distance - b.distance)
  const placements = candidates.filter(p => p.combos.length)
  return { facility, best: candidates.at(0), placements, combos: [...new Set(placements.flatMap(p => p.combos))] }
}

export function getFacilityComboOpportunities(placed: Plot[]) {
  const active = detectActiveCombos(placed)
  return facilities.map(facility => purchasePlan(placed, facility, active))
    .sort((a,b) => (b.best?.combos.length ?? 0) - (a.best?.combos.length ?? 0))
}

export function purchaseFacility(state: GameState, facilityId: string) {
  const facility = facilities.find(f => f.id === facilityId)
  if (!facility || state.completed) throw new Error('不可购买该设施')
  const { best } = purchasePlan(state.facilities, facility, detectActiveCombos(state.facilities))
  if (!best) throw new Error('没有足够的连续空地')
  return placeFacility(state, facilityId, best.x, best.y)
}

function findBuilding(state: GameState, id: string) {
  const building = state.facilities.find(p => p.id === id)
  if (!building || state.completed) throw new Error('不可操作该设施')
  return building
}

function spend(state: GameState, cost: number) {
  const price = Math.round(cost * (1 - passiveBonuses(state).discount))
  if (state.funds < price) throw new Error('建设经费不足')
  state.funds -= price
}

export function placeFacility(state: GameState, facilityId: string, x: number, y: number) {
  const data = facilities.find(f => f.id === facilityId)
  const plot = { x, y, facilityId }
  if (!data || state.completed || !canPlaceFacility(state.facilities, plot)) throw new Error('不可在此建造')
  let serial = state.facilities.length
  while (state.facilities.some(p => p.id === 'building-' + serial)) serial++
  const building: PlacedFacility = { ...plot, id: 'building-' + serial, level: 1 }
  spend(state, data.cost)
  state.facilities.push(building)
  return building
}

export function moveFacility(state: GameState, id: string, x: number, y: number) {
  const current = findBuilding(state, id)
  if (!canPlaceFacility(state.facilities.filter(p => p !== current), { ...current, x, y })) {
    throw new Error('目的地不可用')
  }
  Object.assign(current, { x, y })
}

export function upgradeFacility(state: GameState, id: string) {
  const current = findBuilding(state, id)
  const data = facilityDefinition(current.facilityId)
  if (!data.cost || current.level >= 3) throw new Error('设施无法继续升级')
  spend(state, data.cost * current.level * .75)
  current.level = current.level === 1 ? 2 : 3
}

export function demolishFacility(state: GameState, id: string) {
  const current = findBuilding(state, id)
  state.facilities.splice(state.facilities.indexOf(current), 1)
  state.funds += Math.floor(facilityDefinition(current.facilityId).cost * .25)
}

export function getCampusBonuses(state: Pick<GameState, 'facilities'>) {
  const total = { ...baseBonuses }
  function add(bonus: Partial<Bonuses>, scale: number) {
    for (const key of Object.keys(bonus) as (keyof Bonuses)[]) {
      total[key] += (bonus[key] ?? 0) * scale
    }
  }
  for (const p of state.facilities) add(facilityDefinition(p.facilityId).bonus, p.level)
  for (const c of detectActiveCombos(state.facilities)) add(c.bonus, 1)
  total.injuryReduction = Math.min(1, total.injuryReduction)
  total.practiceDiscount = Math.min(.9, total.practiceDiscount)
  return total
}
