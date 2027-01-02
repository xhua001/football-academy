import { useState } from 'react'
import { CheckCircle2, Lock, Medal, Trophy } from 'lucide-react'
import { achievementCategories, achievements, challengeModifiers, ngPlusPerks, type AchievementCategory } from '../data/achievements'
import { coaches } from '../data/coaches'
import { challengeScoreMultiplier, perkCost, totalAchievementPoints, type AchievementMeta } from '../engine/achievementEngine'
import { coachTerms, weeklyBudget } from '../engine/managementEngine'
import { examRequirements } from '../engine/seasonEngine'
import type { GameState } from '../engine/types'
import { cash, Modal } from './ui'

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

const categories = Object.keys(achievementCategories) as AchievementCategory[]

function CurrentTerms({ game }: { game: GameState }) {
  const perks = game.activePerks ?? []
  const challenges = game.challengeModifiers ?? []
  if (game.completed || !(perks.length || challenges.length)) return null
  const { bonus, line } = examRequirements(game)
  const { bill } = weeklyBudget(game)
  return <details className="notice">
    <summary>查看本局实际费用与考试要求</summary>
    <small>本周基础补贴 {cash(bill.baseSubsidy)} · 设施维护 {cash(bill.upkeep)}</small>
    <small>考试及格线 {line} 分 · 当前学业加成 +{bonus} · 学业达到 {Math.max(0, line - bonus)} 分可通过</small>
    {challenges.includes('pure_academy') ? <small>本局禁用球探特招。</small> :
      perks.includes('free_scout') && <small>{game.freeScoutUsed ? '免费球探已使用。' : '校内海选或市级青训下一次实付 ¥0，仍需 1 AP 和足够人气。'}</small>}
    {perks.includes('coach_discount') && <>
      <h3>教练折后价</h3>
      {coaches.filter(c => c.signingFee || c.monthlySalary).map(c => {
        const terms = coachTerms(game, c)
        return <small key={c.id}>{c.name} · {game.hiredCoachIds.includes(c.id) ? '已签约' : '签约 ' + cash(terms.signingFee)} · 月薪 {cash(terms.monthlySalary)}</small>
      })}
    </>}
  </details>
}

export function AchievementsModal({ meta, game, close }: { meta: AchievementMeta; game?: GameState; close: () => void }) {
  const [category, setCategory] = useState<AchievementCategory | 'all'>('all')
  const points = totalAchievementPoints(meta.unlockedIds)
  const earned = new Set(meta.unlockedIds)
  const visible = achievements.filter(a => category === 'all' || category === a.category)
  return <Modal title="成就殿堂" close={close} className="achievement-hall">
    <div className="stack">
      <section className="hall-record">
        <div className="row wrap"><strong><Trophy/> 已解锁 {earned.size} / {achievements.length}</strong>
          <b><Medal/> 青春勋章点数 {points}</b></div>
        <progress value={earned.size} max={achievements.length} aria-label="永久成就进度"/>
        <small>所有存档共享 · 毕业 {meta.totalGraduations} 次 · 最高毕业评分 {meta.bestScore}</small>
      </section>
      {game && <CurrentTerms game={game}/>}
      <section>
        <div className="tabs" role="group" aria-label="成就分类">
          <button aria-pressed={category === 'all'} onClick={() => setCategory('all')}>全部</button>
          {categories.map(id => <button key={id} aria-pressed={category === id} onClick={() => setCategory(id)}>
            {achievementCategories[id]}
          </button>)}
        </div>
        <div className="career-grid">
          {visible.map(a => {
            const unlocked = earned.has(a.id)
            return <article key={a.id} className={'hall-award' + (unlocked ? ' earned' : '')}>
              <div>{unlocked ? <Trophy aria-label="已解锁"/> : <Lock aria-label="未解锁"/>}
                <h3>{a.title}</h3><b>+{a.points} 点</b>
              </div>
              <small>{a.description}</small>
            </article>
          })}
        </div>
      </section>
      <h2>{game ? '本局配置 · 已选项目带有勾号' : '开局选项预览'}</h2>
      <RetentionOptions perks={game?.activePerks ?? []} challenges={game?.challengeModifiers ?? []}
        points={points} freeScoutUsed={game?.freeScoutUsed}/>
    </div>
  </Modal>
}
