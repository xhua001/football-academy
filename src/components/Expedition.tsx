import { useEffect, useState } from 'react'
import { Check, Lock, MountainSnow, SkipForward } from 'lucide-react'
import { expeditionParty, runExpedition, trails } from '../engine/expedition'
import { labels, Modal, QPortrait, type PlayProps } from './ui'
import './expedition.css'

type Result = ReturnType<typeof runExpedition>

export function ExpeditionCard({ game, open }: Pick<PlayProps, 'game'> & { open: () => void }) {
  return <article className="card trail-card">
    <h3><MountainSnow/> 户外探险</h3>
    <span>首发组队自动打怪，赢取装备或技能。</span>
    <small>已通关 {game.expedition.cleared} / {trails.length} 条路线 · 每次 1 AP</small>
    <button className="gold" onClick={open}>选择路线</button>
  </article>
}

function Monster({ wave }: { wave: number }) {
  return <svg className="trail-monster" viewBox="0 0 100 90" aria-hidden="true" fill="currentColor"
    stroke="#183348" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
    {wave === 0 && <>
      <path fill="#89ee77" d="M49 40Q12 34 22 8Q47 10 49 27Q60 2 81 8Q80 34 49 40"/>
      <path d="M9 70Q26 22 50 25Q76 24 91 70Q88 85 66 79Q51 89 32 79Q10 85 9 70Z"/>
      <path stroke="white" strokeWidth="5" d="M26 50L34 40"/>
    </>}
    {wave === 1 && <>
      <path d="M20 34L31 12L65 9L82 34L78 80H21Z"/>
      <path fill="#fff7" d="M20 34L31 12L65 9L72 21L37 23Z"/>
      <path d="M3 59L10 46L25 51L28 71L10 76ZM97 59L90 46L75 51L72 71L90 76Z"/>
    </>}
    {wave === 2 && <>
      <path fill="#485581" d="M35 36Q14 10 2 19L7 50L15 45L18 64L36 54ZM65 36Q86 10 98 19L93 50L85 45L82 64L64 54Z"/>
      <path d="M19 9L39 27Q49 22 61 27L81 9L76 42Q84 79 50 81Q16 79 24 42Z"/>
      <path fill="#f5dc65" d="M36 6L46 13L50 2L56 13L64 6L60 23H40Z"/>
    </>}
    <path fill="white" d="M31 42L45 47Q38 64 31 42ZM69 42L55 47Q62 64 69 42Z"/>
    <path fill="#173850" d="M41 61L50 58L59 61L55 67H45Z"/>
  </svg>
}

function Battle({ result, stage, back, openRoster }: {
  result: Result; stage: number; back: () => void; openRoster: () => void
}) {
  const [step, setStep] = useState(0)
  const { frames, party, trail, won, reason, points, loot, first } = result
  const done = step >= frames.length
  const frame = frames[Math.min(step, frames.length - 1)]
  useEffect(() => {
    if (done) return
    const t = window.setTimeout(() => setStep(step + 1), 560)
    return () => window.clearTimeout(t)
  }, [step, done])
  return <div className="trail-battle" data-stage={stage}>
    <div className="trail-status">
      <div>探险队 · {frame.health}/{party.health}
        <progress aria-label="小队体力" max={party.health} value={frame.health}/></div>
      <b>{frame.wave + 1} / {trail.foes.length}</b>
      <div>{trail.foes[frame.wave]} · {frame.enemy}/{frame.enemyMax}
        <progress aria-label="魔物体力" max={frame.enemyMax} value={frame.enemy}/></div>
    </div>
    <div className="trail-field">
      <div className="trail-players">{party.members.map(({ player }) =>
        <QPortrait p={player} key={player.id}/>)}</div>
      <div className={'trail-action ' + (done ? '' : frame.action)} key={step}>
        <Monster wave={frame.wave}/>
        {!done && frame.action !== 'enter' && <span aria-hidden="true">{frame.action === 'kick' ? '⚽' : '✦'}</span>}
      </div>
    </div>
    {done ? <div role="status" className="trail-summary">
      <b>{won ? first ? '首次通关！' : '通关成功！' : '撤退 · ' + reason}　训练点 +{points}</b>
      {loot ? <div>已入库 · {loot.quality} {loot.kind === 'gear' ? '装备' : '技能'}「{loot.name}」 · {labels[loot.stat]} +{loot.bonus}</div>
        : <small>未获得战利品。调整首发、穿戴装备或装配技能后再来挑战。</small>}
      {first && trails[stage] && <small>新路线已解锁 · {trails[stage].name}</small>}
      <div className="row wrap"><button onClick={back}>返回路线</button>
        <button className="primary" onClick={openRoster}>前往队员</button></div>
    </div> : <div className="row wrap">
      <strong>{frame.message}</strong>
      <button onClick={() => setStep(frames.length)}><SkipForward/>跳过战斗</button>
    </div>}
  </div>
}

export function Expedition({ game, commit, close, openRoster }: PlayProps & { openRoster: () => void }) {
  const { cleared, runs } = game.expedition
  const next = Math.min(cleared + 1, trails.length)
  const [stage, choose] = useState(next)
  const [result, setResult] = useState<Result>()
  const party = expeditionParty(game)
  const trail = trails[stage - 1]
  const locked = stage > cleared + 1
  function start() {
    let battle: Result | undefined
    if (commit(s => { battle = runExpedition(s, stage, runs) })) setResult(battle)
  }
  return <Modal className="trail-sheet" title={result ? trail.name : '户外探险'}
    close={close} tools={<small>剩余 {game.actionPoints} AP</small>}>
    {result ? <Battle result={result} stage={stage} openRoster={openRoster}
      back={() => { choose(result.first ? next : stage); setResult(undefined) }}/> :
      <div className="stack">
        <nav className="trail-routes">{trails.map((t, i) =>
          <button key={t.name} aria-pressed={stage === i + 1} onClick={() => choose(i + 1)}>
            {i < cleared ? <Check aria-label="已通关"/> : i > cleared ? <Lock aria-label="未解锁"/> : <MountainSnow/>}
            {t.name}
          </button>)}</nav>
        <div className="trail-guide" data-stage={stage}>
          <Monster wave={2}/>
          <h3>推荐战力 {trail.recommended} · {trail.foes[2]}</h3>
          <small>{stage > cleared ? '首通必得 ' + trail.first : '已通关'} · 重游 {trail.common} / {trail.rare}（{trail.chance}%）</small>
          <small>连胜三波获得一件装备或技能。每波限六回合，撤退也消耗 1 AP，获得 2 训练点。</small>
        </div>
        {party ? <div>
          <h3>小队战力 {party.power} · 从可出场的首发中自动选人</h3>
          <div className="trail-members">{party.members.map(({ player, role, power }) =>
            <div key={role}><QPortrait p={player}/><div><b>{player.name}</b><small>{role} {power}</small></div></div>)}</div>
          <small>射门与速度决定强攻，防守与守门决定格挡，传控与体能决定续航。已计入装配加成。</small>
        </div> : <div className="red">请先安排至少三名可出场的首发队员。</div>}
        <button className="primary" disabled={!party || locked || game.actionPoints < 1} onClick={start}>
          {locked ? '先通关' + trails[stage - 2].name : game.actionPoints < 1 ? '行动点不足' : '出发 · 自动战斗 · 1 AP'}
        </button>
      </div>}
  </Modal>
}
