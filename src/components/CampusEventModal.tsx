import { useState } from 'react'
import { Hammer, Sparkles } from 'lucide-react'
import { characterSources } from '../data/assetManifest'
import { heroines } from '../data/heroines'
import {
  campusEventCategoryNames, findCampusEvent, resolveCampusEvent,
  type CampusEventResolution,
} from '../engine/campusEventsEngine'
import { ArtImage, Backdrop } from '../renderer/ArtImage'
import { captainName, cash, formatCaptainText, labels, Modal, type PlayProps } from './ui'

export function CampusEventModal({
  game, commit, close, openWorkshop,
}: PlayProps & { openWorkshop?: () => void }) {
  const [outcome, setOutcome] = useState<CampusEventResolution>()
  const active = game.activeCampusEvent
  const event = outcome?.event ?? (active ? findCampusEvent(active.eventId) : undefined)
  const cap = captainName(game)

  if (!event) {
    return <Modal title="校园突发事件" close={close}>
      <p>本周暂无待处理的校园突发事件。</p>
      <div className="row"><button className="primary" onClick={close}>返回校园</button></div>
    </Modal>
  }

  function pick(idx: number) {
    let result: CampusEventResolution | undefined
    if (commit(s => { result = resolveCampusEvent(s, idx) }, '已处理校园事件：' + event!.title)) {
      if (result) setOutcome(result)
    }
  }

  return <Modal
    title={event.title}
    className="event-modal"
    close={close}
    tools={<>
      <span className="badge">{campusEventCategoryNames[event.category]}</span>
      <span className="badge gold">0 AP · 突发抉择</span>
    </>}
  >
    <div className="event-banner">
      <Backdrop scene={event.scene}/>
      {event.speaker && <ArtImage className="event-speaker" sources={characterSources(event.speaker, outcome ? 'happy' : 'normal')}/>}
      <div className="event-banner-caption">
        {event.speaker && <b>{heroines[event.speaker].name} · {heroines[event.speaker].role}</b>}
        <p>{formatCaptainText(event.description, cap)}</p>
      </div>
    </div>

    {outcome ? <div className="stack event-outcome">
      <div className="notice">
        <strong>抉择结果 · {outcome.choice.label}</strong>
        <p>{formatCaptainText(outcome.choice.reply, cap)}</p>
        <small>{outcome.choice.hint}</small>
      </div>
      {outcome.lootItem && <div className="forge-reveal" data-rarity={outcome.lootItem.quality} role="status">
        <div>
          <div className="row wrap">
            <em data-rarity={outcome.lootItem.quality}>{outcome.lootItem.quality}</em>
            <strong>获得战利品：{outcome.lootItem.name}</strong>
          </div>
          <small>{outcome.lootItem.slot ?? '被动技能'} · {labels[outcome.lootItem.stat]} +{outcome.lootItem.bonus}（已自动点亮图鉴）</small>
        </div>
        {openWorkshop && <button className="gold" onClick={openWorkshop}><Hammer/>装备工坊</button>}
      </div>}
      <div className="row wrap">
        <button className="primary" onClick={close}>知道了</button>
      </div>
    </div> : <div className="event-choices">
      {event.choices.map((choice, idx) => {
        const cost = choice.effect.funds && choice.effect.funds < 0 ? -choice.effect.funds : 0
        const poor = cost > 0 && game.funds < cost
        return <button key={choice.label} className="event-choice" disabled={game.completed || poor} onClick={() => pick(idx)}>
          <div>
            <strong>{formatCaptainText(choice.label, cap)}</strong>
            <small>{choice.hint}</small>
          </div>
          <span className={poor ? 'red' : 'event-go'}>
            {poor ? `经费不足（需 ${cash(cost)}）` : <><Sparkles/>选择</>}
          </span>
        </button>
      })}
    </div>}
  </Modal>
}
