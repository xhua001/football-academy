import { itemMilestones } from '../data/loadout'
import { getActiveMiniCup } from './careAndCupEngine'
import { alumniCooldownRemaining } from './clubCultureEngine'
import { getActiveCampWindow } from './developmentEngine'
import { getActiveRivalIntel } from './honorsEngine'
import type { GameState } from './types'

export type OpportunityTarget =
  | { kind: 'draft'; tab?: never }
  | { kind: 'manage'; tab: 'camp' | 'cup' | 'scout' | 'fans' | 'honors' }
  | { kind: 'workshop'; tab: 'codex' }

export interface WeeklyOpportunity {
  id: string
  label: string
  badge: string
  urgent?: boolean
  target: OpportunityTarget
}

export function scanWeeklyOpportunities(state: GameState): WeeklyOpportunity[] {
  if (state.completed) return []
  const opportunities: WeeklyOpportunity[] = []
  const draft = state.pendingFreshmanDraft
  if (draft) {
    opportunities.push({
      id: 'draft', label: `春季招新选秀会（第 ${draft.expiresWeek} 周截止，0 AP 8选4）`, badge: '春季选秀',
      urgent: state.week === draft.expiresWeek, target: { kind: 'draft' },
    })
  }
  const camp = getActiveCampWindow(state)
  if (camp && !camp.completed) {
    opportunities.push({
      id: 'camp', label: `${camp.window.name}开放，前往特训合宿`, badge: '合宿',
      urgent: state.week === camp.window.endWeek, target: { kind: 'manage', tab: 'camp' },
    })
  }
  const cup = getActiveMiniCup(state)
  if (cup && !cup.completed) {
    opportunities.push({
      id: 'mini_cup', label: `${cup.cup.name}开放，前往交流杯`, badge: '交流杯',
      urgent: state.week === cup.cup.endWeek, target: { kind: 'manage', tab: 'cup' },
    })
  }
  if (state.pendingScoutOffer) {
    opportunities.push({
      id: 'scout_offer', label: '球探试训名单待签约', badge: '签约', target: { kind: 'manage', tab: 'scout' },
    })
  }
  // Check the wall first so the cooldown helper never initializes a missing clubCulture.
  if (state.clubCulture?.alumniWall.length && alumniCooldownRemaining(state) === 0) {
    opportunities.push({
      id: 'alumni_ready', label: '可邀请名宿返校指导', badge: '名宿', target: { kind: 'manage', tab: 'fans' },
    })
  }
  const discovered = state.discoveredItems?.length ?? 0
  if (itemMilestones.some(({ count }) => discovered >= count && !state.claimedItemMilestones?.includes(count))) {
    opportunities.push({
      id: 'item_codex', label: '装备图鉴里程碑奖励可领', badge: '图鉴奖', target: { kind: 'workshop', tab: 'codex' },
    })
  }
  const match = state.pendingMatch
  if (match && match.tier !== 'practice' && !getActiveRivalIntel(state, match.rivalId)) {
    opportunities.push({
      id: 'unscouted_match', label: '本周正式赛对手尚未侦察', badge: '侦察',
      urgent: true, target: { kind: 'manage', tab: 'honors' },
    })
  }
  return opportunities
}
