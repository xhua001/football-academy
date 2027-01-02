import { makePlayer } from '../data/players'
import {
  positionPreferredTraits, scoutProspectNames, scoutTierList, scoutTiers,
  trainableTraitIds, traitStudyCost,
  type ScoutTargetPosition, type ScoutTierConfig, type ScoutTierId, type TrainableTraitId,
} from '../data/scouting'
import { returnLoadout } from './loadout'
import { assignDefaultJerseyNumbers } from './personaEngine'
import { autoBestLineup } from './protagonist'
import { hydrateTactics } from './tacticsEngine'
import type { GameState, Grade, Player, Position, Quality, Rng, ScoutOffer } from './types'

export { scoutTiers, scoutTierList, trainableTraitIds, traitStudyCost }
export type { ScoutTierId, ScoutTargetPosition, ScoutTierConfig, TrainableTraitId }

const allPositions: readonly Position[] = ['GK', 'DF', 'MF', 'FW']
const trainableSet = new Set<string>(trainableTraitIds)

export function traitSlotCap(p: Player) {
  return p.level >= 10 ? 3 : 2
}

export function isTrainableTrait(id: string): id is TrainableTraitId {
  return trainableSet.has(id)
}

function freeScout(state: GameState, tierId: ScoutTierId) {
  return state.activePerks?.includes('free_scout') && !state.freeScoutUsed && (tierId === 'campus' || tierId === 'city')
}

export function scoutCost(state: GameState, tierId: ScoutTierId): number {
  return freeScout(state, tierId) ? 0 : scoutTiers[tierId]?.cost ?? 0
}

export function canRunScout(state: GameState, tierId: ScoutTierId) {
  if (state.challengeModifiers?.includes('pure_academy')) return { ok: false, reason: '纯血青训挑战中禁用球探特招' }
  const cfg = scoutTiers[tierId]
  if (!cfg) return { ok: false, reason: '未知球探档位' }
  if (state.completed) return { ok: false, reason: '已毕业' }
  if (state.pendingScoutOffer) return { ok: false, reason: '请先处理当前试训名单' }
  if (state.actionPoints < 1) return { ok: false, reason: '本周行动点不足' }
  if (state.reputation < cfg.minReputation) return { ok: false, reason: `需要人气 ${cfg.minReputation}` }
  if (state.funds < scoutCost(state, tierId)) return { ok: false, reason: '社团经费不足' }
  return { ok: true }
}

function rollQuality(cfg: ScoutTierConfig, forceSrPlus: boolean, rng: Rng): Quality {
  const roll = rng()
  if (cfg.allSrPlus || forceSrPlus) {
    const ssrRate = cfg.allSrPlus ? cfg.ssrChance : cfg.ssrChance / Math.max(0.01, cfg.ssrChance + cfg.srChance)
    return roll < ssrRate ? 'SSR' : 'SR'
  }
  if (roll < cfg.ssrChance) return 'SSR'
  if (roll < cfg.ssrChance + cfg.srChance) return 'SR'
  return 'R'
}

export function runScout(
  state: GameState,
  tierId: ScoutTierId,
  targetPos: ScoutTargetPosition = 'any',
  rng: Rng = Math.random,
): ScoutOffer {
  const check = canRunScout(state, tierId)
  if (!check.ok) throw new Error(check.reason)
  const cfg = scoutTiers[tierId]
  const existingNames = new Set(state.roster.map(p => p.name))
  const existingIds = new Set(state.roster.map(p => p.id))
  const availableNames = scoutProspectNames.filter(n => !existingNames.has(n))
  const namePool = availableNames.length >= 3 ? [...availableNames] : [...scoutProspectNames]

  const candidates: Player[] = []
  let srPlusCount = 0
  for (let i = 0; i < 3; i++) {
    const mustUpgrade = i === 2 && srPlusCount < cfg.guaranteedSrPlus
    const quality = rollQuality(cfg, mustUpgrade, rng)
    if (quality === 'SR' || quality === 'SSR') srPlusCount++

    const pos: Position = targetPos === 'any'
      ? allPositions[Math.min(allPositions.length - 1, Math.floor(rng() * allPositions.length))]
      : targetPos
    const nameIdx = Math.min(namePool.length - 1, Math.floor(rng() * namePool.length))
    const name = namePool.splice(nameIdx, 1)[0] ?? `新秀${i + 1}`
    const [minBase, maxBase] = cfg.baseByQuality[quality]
    const base = minBase + Math.floor(rng() * (maxBase - minBase + 1))
    const seed = Math.floor(rng() * 1000) + state.year * 53 + state.week * 11 + i * 17
    const grade: Grade = rng() < 0.7 ? 1 : 2
    let id = `scout-${state.year}-${state.week}-${tierId}-${seed}-${i}`
    while (existingIds.has(id) || candidates.some(c => c.id === id)) id += 'x'

    const prospect = makePlayer(id, name, pos, base, seed, quality, grade)
    const pref = positionPreferredTraits[pos]
    if (quality === 'SR') prospect.traits = [pref[0]]
    else if (quality === 'SSR') prospect.traits = [pref[0], pref[1]]
    candidates.push(prospect)
  }

  state.funds -= scoutCost(state, tierId)
  if (freeScout(state, tierId)) state.freeScoutUsed = true
  state.actionPoints--
  const offer: ScoutOffer = { tier: tierId, targetPosition: targetPos, candidates }
  state.pendingScoutOffer = offer
  return offer
}

export function dismissScoutOffer(state: GameState) {
  state.pendingScoutOffer = null
}

export function signScoutCandidate(state: GameState, playerId: string, replaceId?: string) {
  const offer = state.pendingScoutOffer
  const prospect = offer?.candidates.find(c => c.id === playerId)
  if (!prospect || state.completed || state.roster.some(p => p.id === playerId)) {
    throw new Error('试训签约候选无效')
  }
  if (state.roster.length >= 28) {
    const idx = state.roster.findIndex(p => !p.isProtagonist && p.id === replaceId)
    if (idx < 0) throw new Error('阵容已满 28 人，请选择一名非队长球员离队')
    returnLoadout(state, state.roster[idx])
    if (state.expedition.partyIds?.includes(state.roster[idx].id)) state.expedition.partyIds = null
    state.roster[idx] = prospect
  } else {
    state.roster.push(prospect)
  }
  prospect.form ??= 'normal'
  assignDefaultJerseyNumbers(state.roster)
  state.pendingScoutOffer = null
  autoBestLineup(state)
  hydrateTactics(state, state.matchRoles, state.chemistryPairs)
  return prospect
}

export function trainPlayerTrait(
  state: GameState,
  playerId: string,
  traitId: string,
  replaceTraitId?: string,
) {
  if (state.completed) throw new Error('已毕业，无法进行特技研修')
  if (state.actionPoints < 1) throw new Error('本周行动点不足')
  if (state.trainingPoints < traitStudyCost) throw new Error(`训练点不足（需要 ${traitStudyCost} 点）`)
  if (!isTrainableTrait(traitId)) throw new Error('该特技不可通过常规研修习得')
  const player = state.roster.find(p => p.id === playerId)
  if (!player) throw new Error('球员不在队中')
  if (player.traits.includes(traitId)) throw new Error('该球员已掌握此特技')

  const cap = traitSlotCap(player)
  if (player.traits.length >= cap) {
    if (!replaceTraitId || !player.traits.includes(replaceTraitId)) {
      throw new Error('特技槽位已满，请选择一项常规特技进行替换')
    }
    if (!isTrainableTrait(replaceTraitId)) {
      throw new Error('专属核心特技不可被替换')
    }
    player.traits = player.traits.map(t => t === replaceTraitId ? traitId : t)
  } else {
    player.traits = [...player.traits, traitId]
  }
  state.trainingPoints -= traitStudyCost
  state.actionPoints--
  return player
}
