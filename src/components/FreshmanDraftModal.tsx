import { useState } from 'react'
import { Check } from 'lucide-react'
import { statKeys } from '../data/players'
import { finalizeFreshmanDraft } from '../engine/draftAndCoachEngine'
import { publicPlayerName } from '../engine/protagonist'
import { labels, Modal, Portrait, rating, traitName, type PlayProps } from './ui'

export function FreshmanDraftModal({ game, commit, close }: PlayProps) {
  const draft = game.pendingFreshmanDraft
  const [picked, setPicked] = useState(() => draft?.defaultEnrolledIds ?? [])
  if (!draft) return null
  const { candidates, defaultEnrolledIds, expiresWeek } = draft
  const full = picked.length === 4
  const departing = candidates.filter(p => defaultEnrolledIds.includes(p.id) && !picked.includes(p.id))

  function toggle(id: string) {
    setPicked(ids => ids.includes(id) ? ids.filter(value => value !== id) : ids.length < 4 ? [...ids, id] : ids)
  }

  function recommend() {
    const ranked = [...candidates].sort((a, b) => rating(b) - rating(a))
    setPicked(ranked.slice(0, 4).map(p => p.id))
  }

  function confirm() {
    if (commit(s => finalizeFreshmanDraft(s, picked), '春季选秀已确认，首发和替补已重新安排。')) close()
  }

  return <Modal title="春季招新选秀会" close={close} className="draft-sheet"
    tools={<b className="draft-count" aria-live="polite">已选 {picked.length}/4</b>}>
    <div className="draft-intro">
      <b>第 {expiresWeek} 周截止 · 0 AP · 8 选 4</b>
      <small>点已选球员腾出名额，再选新人。关闭可稍后再选，逾期保留默认名单。</small>
    </div>
    <div className="draft-grid">
      {candidates.map(p => {
        const selected = picked.includes(p.id)
        const enrolled = defaultEnrolledIds.includes(p.id)
        return <button key={p.id} className="draft-card" aria-pressed={selected}
          disabled={full && !selected} onClick={() => toggle(p.id)}>
          <span className="draft-player">
            <Portrait p={p}/>
            <span>{publicPlayerName(p)}<small>{p.position} · OVR {rating(p)}</small></span>
            <b data-quality={p.quality}>{p.quality}</b>
          </span>
          <span className="draft-stats">
            {statKeys.map(key => <span key={key}>{labels[key]} <b>{p.stats[key]}</b></span>)}
          </span>
          <small>{p.traits.map(traitName).join(' · ') || '暂无特技'}</small>
          <span className="draft-status">
            <span>{enrolled ? '已默认入队' : '候选新秀'}</span>
            {selected ? <b><Check aria-hidden="true"/>已选</b> : '未选'}
          </span>
        </button>
      })}
    </div>
    <div className="draft-actions">
      <small>{departing.length ? `${departing.map(publicPlayerName).join('、')} 将离队，装备退回仓库。` : '目前保留默认名单。'}确认后自动布阵。</small>
      <button className="soft" onClick={recommend} title="按当前本职位置 OVR 排名前四">推荐最佳 4 人</button>
      <button className="primary" disabled={!full} onClick={confirm}>确认选秀名单</button>
    </div>
  </Modal>
}
