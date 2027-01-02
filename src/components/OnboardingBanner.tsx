import { Check } from 'lucide-react'
import { characterSources } from '../data/assetManifest'
import { claimOnboardingBonus, dismissOnboarding, getOnboardingStatus } from '../engine/minigameAndGuideEngine'
import { ArtImage } from '../renderer/ArtImage'
import type { PlayProps } from './ui'

type Props = Pick<PlayProps, 'game' | 'commit'> & {
  train: () => void
  lineup: () => void
  schedule: () => void
  invite: () => void
}

const labels = { train: '训练', lineup: '布阵', schedule: '赛程', invite: '邀约 · 1 AP' }

export function OnboardingBanner({ game, commit, ...jump }: Props) {
  const { active, steps, completedCount, canClaimBonus } = getOnboardingStatus(game)
  if (!active) return null
  const next = steps.find(step => !step.done)
  return <aside className="onboarding-banner glass" aria-label="林清夏的新手引导">
    <div className="guide-cue">
      <ArtImage className="guide-face" sources={characterSources('lin_qingxia', 'happy')} alt="林清夏"/>
      <div>
        <small>林清夏 · 新人引导 {completedCount}/3</small>
        <strong>{next?.label ?? '队长，三步都完成啦！'}</strong>
      </div>
    </div>
    <div className="guide-steps">
      {steps.map(({ id, label, done, target }, index) =>
        <button key={id} title={label} data-done={done} aria-current={id === next?.id ? 'step' : undefined}
          onClick={jump[target]}>
          {done ? <Check aria-label="已完成"/> : <span>{index + 1}</span>}{labels[target]}
        </button>)}
    </div>
    {canClaimBonus && <button className="gold guide-claim"
      onClick={() => commit(claimOnboardingBonus, '已领取新人鼓励礼包 · +¥1,000 / +15 训练点')}>
      领取新人鼓励礼包 (+¥1,000 / +15 训练点)
    </button>}
    <button className="guide-skip" onClick={() => commit(dismissOnboarding)}>跳过引导</button>
  </aside>
}
