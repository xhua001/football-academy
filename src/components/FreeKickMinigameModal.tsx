import { useLayoutEffect, useRef, useState } from 'react'
import { canPlayFreeKickMinigame, settleFreeKickMinigame } from '../engine/minigameAndGuideEngine'
import { available } from '../engine/protagonist'
import { Modal, playerName, type PlayProps } from './ui'

const width = 720, height = 390, center = width / 2, goalY = 138
const shots = 5, flightMs = 460, feedbackMs = 650
const rings = [
  { radius: 21, points: 100, color: '#ffcf44' },
  { radius: 42, points: 70, color: '#e43843' },
  { radius: 64, points: 40, color: '#ffab32' },
]
type Context = CanvasRenderingContext2D
type Reward = ReturnType<typeof settleFreeKickMinigame>

function circle(ctx: Context, x: number, y: number, r: number, color: string) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

function drawPitch(ctx: Context) {
  const sky = ctx.createLinearGradient(0, 0, 0, 168)
  sky.addColorStop(0, '#57bced')
  sky.addColorStop(1, '#effff3')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, 168)
  for (let x = 0; x < width; x += 30) {
    ctx.fillStyle = '#519f9c'
    ctx.fillRect(x, 100 + 18 * Math.sin(x), 28, 70)
    circle(ctx, x, 147, 24 + 10 * Math.cos(x), '#258777')
  }
  ctx.fillStyle = '#37b77a'
  ctx.fillRect(0, 168, width, height - 168)
  for (const y of [183, 222, 275]) {
    ctx.fillStyle = '#007c622b'
    ctx.fillRect(0, y, width, (y - 110) / 5)
  }
  ctx.fillStyle = '#ffffffad'
  ctx.fillRect(0, 234, width, 4)
  ctx.fillStyle = '#073f57a6'
  ctx.fillRect(60, 40, 600, 196)
  ctx.beginPath()
  for (let x = 60; x <= 660; x += 20) {
    ctx.moveTo(x, 40)
    ctx.lineTo(x, 236)
  }
  for (let y = 56; y < 236; y += 18) {
    ctx.moveTo(60, y)
    ctx.lineTo(660, y)
  }
  ctx.lineWidth = 1.5
  ctx.strokeStyle = '#d9ffff60'
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(60, 240)
  ctx.lineTo(60, 40)
  ctx.lineTo(660, 40)
  ctx.lineTo(660, 240)
  ctx.strokeStyle = '#165666'
  ctx.lineWidth = 15
  ctx.stroke()
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 10
  ctx.stroke()
  ctx.fillStyle = '#073746'
  ctx.fillRect(0, 328, width, 62)
  ctx.fillStyle = '#507480'
  ctx.fillRect(80, 351, 560, 16)
  for (let x = 80; x <= 640; x += 28) {
    ctx.fillStyle = '#eefaff99'
    ctx.fillRect(x, 371, 2, x % 140 === 80 ? 9 : 5)
  }
}

function drawAim(ctx: Context, target: number, aim: number) {
  for (let i = rings.length - 1; i >= 0; i--) {
    const { radius, color } = rings[i]
    circle(ctx, target, goalY, radius, color)
    ctx.strokeStyle = '#fff9de'
    ctx.lineWidth = 4
    ctx.stroke()
    ctx.fillRect(target - radius, 351, radius * 2, 16)
  }
  circle(ctx, target, goalY, 7, '#b92333')
  ctx.strokeStyle = '#062d40'
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.moveTo(aim, goalY - 17)
  ctx.lineTo(aim, goalY + 17)
  ctx.moveTo(aim - 17, goalY)
  ctx.lineTo(aim + 17, goalY)
  ctx.moveTo(aim, 339)
  ctx.lineTo(aim, 378)
  ctx.stroke()
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 4
  ctx.stroke()
}

function drawBall(ctx: Context, aim: number, t: number) {
  const x = center + (aim - center) * t + 48 * Math.sin(Math.PI * t)
  const y = 292 + (goalY - 292) * t - 250 * t * (1 - t)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(t * 7)
  const r = 24 - 12 * t
  circle(ctx, 0, 0, r, '#fff')
  ctx.lineWidth = 2
  ctx.strokeStyle = '#0e334b'
  ctx.stroke()
  ctx.clip()
  circle(ctx, 0, 0, r * .33, '#123249')
  for (let i = 0; i < 5; i++) {
    ctx.rotate(Math.PI * 2 / 5)
    ctx.fillRect(0, -1, r, 2)
    circle(ctx, r, 0, r * .3, '#123249')
  }
  ctx.restore()
}

function drawFeedback(ctx: Context, x: number, points: number, t: number) {
  ctx.save()
  ctx.globalAlpha = Math.min(1, (1 - t) * 3)
  ctx.font = '900 40px system-ui'
  ctx.textAlign = 'center'
  ctx.lineWidth = 7
  ctx.strokeStyle = '#082e43'
  ctx.fillStyle = points ? '#fff29b' : '#fff'
  const label = points ? '+' + points : '偏出'
  const y = goalY - 25 - t * 62
  ctx.strokeText(label, x, y)
  ctx.fillText(label, x, y)
  ctx.restore()
}

type PitchEvents = { start: () => void; impact: (points: number) => void; finish: () => void }

function KickPitch(events: PitchEvents) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const latest = useRef(events)
  useLayoutEffect(() => { latest.current = events })

  useLayoutEffect(() => {
    const button = trigger.current!
    const ctx = canvas.current!.getContext('2d')!
    ctx.setTransform(2, 0, 0, 2, 0, 0)
    // Cache the net and field. Only the ball, sights and score move each frame.
    const pitch = document.createElement('canvas')
    pitch.width = width * 2
    pitch.height = height * 2
    const background = pitch.getContext('2d')!
    background.scale(2, 2)
    drawPitch(background)
    let frame = 0, round = 0, start = performance.now()
    let aim = 0, target = 0
    let shot: { time: number; points: number; landed: boolean } | undefined

    // Lock the exact sight positions visible at the instant of the tap.
    function shoot() {
      if (shot || round >= shots) return
      const distance = Math.abs(aim - target)
      const points = rings.find(r => distance <= r.radius)?.points ?? 0
      shot = { time: performance.now(), points, landed: false }
      if (!round) latest.current.start()
    }
    function keydown(e: KeyboardEvent) {
      if ((e.code !== 'Space' && e.key !== ' ') || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.target instanceof HTMLElement && e.target !== button && e.target.closest('button, select, input')) return
      e.preventDefault()
      if (!e.repeat) shoot()
    }
    function draw(now: number) {
      // Unlock input only in the frame that draws the new sights.
      if (shot?.landed && now - shot.time >= flightMs + feedbackMs) {
        round++
        if (round === shots) {
          latest.current.finish()
          return
        }
        start = now
        shot = undefined
      }
      if (!shot) {
        const elapsed = (now - start) / 1000
        target = center + 210 * Math.sin(elapsed * (1 + .28 * round) + .9 + round)
        aim = center + 280 * Math.sin(elapsed * 2.4 - 1)
      }
      ctx.drawImage(pitch, 0, 0, width, height)
      drawAim(ctx, target, aim)
      const elapsed = shot ? Math.max(0, now - shot.time) : 0
      drawBall(ctx, aim, Math.min(1, elapsed / flightMs))
      if (shot && elapsed >= flightMs) {
        if (!shot.landed) {
          shot.landed = true
          latest.current.impact(shot.points)
        }
        const progress = (elapsed - flightMs) / feedbackMs
        if (progress < 1) drawFeedback(ctx, aim, shot.points, progress)
      }
      frame = requestAnimationFrame(draw)
    }
    draw(start)
    button.addEventListener('click', shoot)
    window.addEventListener('keydown', keydown)
    return () => {
      cancelAnimationFrame(frame)
      button.removeEventListener('click', shoot)
      window.removeEventListener('keydown', keydown)
    }
  }, [])
  return <button className="kick-pitch" ref={trigger} aria-label="射门，点击或按空格键">
    <canvas ref={canvas} width={width * 2} height={height * 2}/>
  </button>
}

export function FreeKickMinigameModal({ game, commit, close }: PlayProps) {
  const players = game.roster.filter(available).sort((a, b) => b.stats.shooting - a.stats.shooting)
  const preferred = players.find(p => p.position === 'FW') ?? players.find(p => p.id === game.matchRoles?.captainId)
    ?? players.find(p => p.isProtagonist) ?? players[0]
  const [shooterId, setShooterId] = useState(preferred?.id)
  const [started, setStarted] = useState(false)
  const [scores, setScores] = useState<number[]>([])
  const [reward, setReward] = useState<Reward>()
  const [finished, setFinished] = useState(false)
  const shooter = players.find(p => p.id === shooterId)
  const total = scores.reduce((sum, n) => sum + n, 0)
  const hits = scores.filter(n => n > 0).length

  function impact(points: number) {
    const next = [...scores, points]
    setScores(next)
    if (next.length !== shots) return
    let summary: Reward | undefined
    commit(s => { summary = settleFreeKickMinigame(s, shooterId, total + points, hits + Number(points > 0)) })
    setReward(summary)
  }

  if (finished) return <Modal key="reward" className="kick-sheet" title="加练结算" close={close}>
    {reward && shooter ? <section className="kick-reward" role="status">
      <small>本周加练完成 · 命中 {hits}/{shots}</small>
      <h2>{total} <small>/ 500 分</small></h2>
      <strong>训练点 +{reward.tpGained}</strong>
      <p>主罚 · {playerName(shooter)}　经验 +{reward.shooterExp}　士气 +4</p>
      <p>其他可出场球员经验 +{reward.teamExp}{reward.moraleBoostedAll && ' · 其余全队士气 +2'}</p>
      {total >= 400 && <b>{reward.shootingBonus ? '高分突破 · 射门永久 +1' : '射门属性已达上限'}</b>}
      <button className="primary" onClick={close}>返回训练中心</button>
    </section> : <p>本次加练未结算，请返回训练中心。</p>}
  </Modal>

  return <Modal className="kick-sheet" title="射门靶心加练" tools={<b>0 AP</b>} close={close}>
    {!shooter || (!started && !canPlayFreeKickMinigame(game)) ? <p>{!shooter ? '暂无可出场球员' : '本周无法加练'}</p>
    : <>
      <div className="kick-tools">
        <label>主罚
          <select disabled={started} value={shooterId} onChange={e => setShooterId(e.target.value)}>
            {players.map(p => <option key={p.id} value={p.id}>
              #{p.jerseyNumber ?? '–'} {playerName(p)} · {p.position} · 射门 {p.stats.shooting}
            </option>)}
          </select>
        </label>
        <b aria-live="polite">{total} 分 · 命中 {hits}/{shots}</b>
      </div>
      <div className="kick-scores">{Array.from({ length: shots }, (_, i) =>
        <span key={i} aria-current={i === scores.length ? 'step' : undefined}>
          {scores[i] === undefined ? '第 ' + (i + 1) + ' 球' : scores[i] + ' 分'}
        </span>)}</div>
      <KickPitch start={() => setStarted(true)} impact={impact} finish={() => setFinished(true)}/>
      <strong className="kick-tip">白线对准靶心时，轻点球场或按空格射门</strong>
      <small>靶心 100 · 内环 70 · 外环 40 · 偏出 0</small>
      <small>每周一次 · 第 5 球落地时结算，提前退出不消耗次数</small>
    </>}
  </Modal>
}
