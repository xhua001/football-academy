import { CheckCircle2 } from 'lucide-react'
import { challengeModifiers, ngPlusPerks } from '../data/achievements'
import { challengeScoreMultiplier, perkCost } from '../engine/achievementEngine'

type Selection = { perks: string[]; challenges: string[] }
type OptionsProps = Selection & {
  points: number
  change?: (selection: Selection) => void
  freeScoutUsed?: boolean
}

function toggle(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]
}

// The hall and application form share the same catalogue and prices.
export function RetentionOptions({ perks, challenges, points, change, freeScoutUsed }: OptionsProps) {
  const spent = perkCost(perks)
  const multiplier = challengeScoreMultiplier(challenges)
  const noScouts = challenges.includes('pure_academy')
  function option(id: string, title: string, description: string, price: string, group: keyof Selection, disabled = false) {
    const selected = (group === 'perks' ? perks : challenges).includes(id)
    const content = <>
      <span><strong>{selected && <CheckCircle2 aria-hidden/>}{title}</strong><b>{price}</b></span>
      <small>{description}</small>
    </>
    if (!change) return <div key={id} className={'career-option' + (selected ? ' active' : '')}>{content}</div>
    return <button key={id} type="button" className="career-option" aria-pressed={selected}
      disabled={!selected && disabled} onClick={() => change({
        perks: group === 'perks' ? toggle(perks, id) : perks,
        challenges: group === 'challenges' ? toggle(challenges, id) : challenges,
      })}>{content}</button>
  }
  return <>
    <section className="career-options">
      <div className="row wrap">
        <h3>二周目天赋商店</h3>
        <b aria-live="polite">{change ? '已选' : '已配'} {spent} / {points} 点</b>
      </div>
      <small>青春勋章点数可在每次开局时重新分配，选择天赋不会消耗累计点数。</small>
      <div className="career-grid">
        {ngPlusPerks.map(p => option(p.id, p.title,
          p.id === 'free_scout' && freeScoutUsed ? '本局免费机会已使用' : p.description,
          p.cost + ' 点', 'perks', spent + p.cost > points))}
      </div>
      {noScouts && perks.includes('free_scout') && <small className="red">纯血青训禁用球探，人脉球探在本局无法使用。</small>}
    </section>
    <section className="career-options">
      <div className="row wrap"><h3>赛季挑战</h3><b aria-live="polite">挑战倍率 ×{multiplier}</b></div>
      <small>挑战不占用点数。多项挑战的评分倍率相乘，开局后持续到毕业。</small>
      <div className="career-grid">
        {challengeModifiers.map(c => option(c.id, c.title, c.description, '×' + c.multiplier.toFixed(2), 'challenges'))}
      </div>
    </section>
  </>
}
