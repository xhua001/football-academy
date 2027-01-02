import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Copy, Download } from 'lucide-react'
import {
  exportSquadCode, importSquadCode, presetDreamCodes, simulateDreamMatch, type DreamMatchReport,
} from '../engine/squadShareEngine'
import type { GameState } from '../engine/types'
import { renderPosterDataUrl, savePosterPng, type PosterMode } from '../renderer/posterRenderer'
import { Modal, Tabs } from './ui'

const tabs = { match: '跨校阵容码约战', poster: '荣耀海报导出' }
const modes = { lineup: '梦幻 11 人', graduation: '毕业战报' }
const showcases = presetDreamCodes.map(code => ({ code, school: importSquadCode(code).schoolName }))
const message = (error: unknown) => error instanceof Error ? error.message : '操作失败，请重试'

function MatchReport({ report: r }: { report: DreamMatchReport }) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => { ref.current?.scrollIntoView?.({ block: 'nearest' }) }, [r])
  return <section ref={ref} className="card dream-report" aria-live="polite">
    <div className="dream-stat"><b>{r.homeSchool}</b><strong>{r.homeGoals} – {r.awayGoals}</strong><b>{r.awaySchool}</b></div>
    <div className="dream-stat"><b>{r.homePossession}%</b>控球率<b>{100 - r.homePossession}%</b></div>
    <div className="dream-possession"><span style={{ width: r.homePossession + '%' }}/></div>
    <div className="dream-stat"><b>{r.homeShots} / {r.homeShotsOnTarget}</b>射门 / 射正<b>{r.awayShots} / {r.awayShotsOnTarget}</b></div>
    <div className="row wrap">
      <b>进球</b>
      {r.goals.length ? r.goals.map((g, i) => <span className="badge" key={i}>
        {g.minute}′ · {g.side === 'home' ? '主' : '客'} · {g.scorer}
      </span>) : <small>双方均未破门</small>}
    </div>
    <div className="notice"><b>全场 MVP · {r.mvpName}</b><div>{r.summary}</div></div>
  </section>
}

function PosterPreview({ game, mode, change }: { game: GameState; mode: PosterMode; change: (mode: PosterMode) => void }) {
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const { previewUrl, error } = useMemo(() => {
    try { return { previewUrl: renderPosterDataUrl(game, mode), error: '' } }
    catch (e) { return { previewUrl: '', error: message(e) } }
  }, [game, mode])
  useLayoutEffect(() => { setNotice('') }, [game, mode])
  async function save() {
    setSaving(true)
    setNotice('')
    try {
      const { method, fileName, path } = await savePosterPng(game, mode)
      if (method === 'native') setNotice('已保存到手机相册：' + (path ?? 'Pictures/绿茵青春物语/' + fileName))
      else if (method === 'share') setNotice('已交给系统分享 ' + fileName)
      else if (method === 'download') setNotice('已请求下载 ' + fileName)
      else setNotice('请长按海报预览图，选择“保存图片”。')
    } catch (e) {
      if (!(e && typeof e === 'object' && 'name' in e && e.name === 'AbortError')) setNotice(message(e))
    } finally {
      setSaving(false)
    }
  }
  return <div className="dream-poster">
    <div className="poster-preview">
      {previewUrl && <img src={previewUrl} alt={modes[mode] + '海报预览'}/>}
    </div>
    <div className="stack">
      <div className="row wrap">
        {(['lineup', 'graduation'] as const).map(key =>
          <button key={key} disabled={saving} aria-pressed={key === mode} onClick={() => change(key)}>{modes[key]}</button>)}
      </div>
      <small>1080 × 1520 · 本地生成 PNG
        {mode === 'graduation' && !game.completed && <><br/>毕业典礼后可显示最终评分和双结局。</>}
      </small>
      <button className="primary" disabled={saving || !previewUrl} onClick={save}><Download/>保存 PNG 海报</button>
      {error && <small className="red" role="alert">{error}</small>}
      {notice && <small role="status">{notice}</small>}
    </div>
  </div>
}

type Props = { game: GameState; close: () => void; initialTab?: keyof typeof tabs }

export function DreamMatchModal({ game, close, initialTab = 'match' }: Props) {
  const [tab, setTab] = useState(initialTab)
  const [mode, setMode] = useState<PosterMode>(initialTab === 'poster' ? 'graduation' : 'lineup')
  const [input, setInput] = useState('')
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [report, setReport] = useState<DreamMatchReport>()
  const own = useRef<HTMLTextAreaElement>(null)
  const share = useMemo(() => {
    try { return { code: exportSquadCode(game), error: '' } }
    catch (e) { return { code: '', error: message(e) } }
  }, [game])
  useLayoutEffect(() => { setFeedback('') }, [tab, share.code])

  async function copy() {
    const field = own.current
    if (!field) return
    try {
      await navigator.clipboard.writeText(share.code)
      if (field === own.current && field.value === share.code) setFeedback('已复制阵容码')
    } catch {
      if (field !== own.current || field.value !== share.code) return
      field.focus()
      field.select()
      field.setSelectionRange(0, field.value.length)
      try {
        if (document.execCommand('copy')) {
          setFeedback('已复制阵容码')
          return
        }
      } catch { /* Keep the full code selected for manual copying. */ }
      setFeedback('已全选，请长按或按 Ctrl+C 复制')
    }
  }
  function fill(code: string) {
    setInput(code)
    setError('')
    setReport(undefined)
  }
  function play() {
    try {
      setReport(simulateDreamMatch(game, importSquadCode(input)))
      setError('')
    } catch (e) {
      setReport(undefined)
      setError(message(e))
    }
  }
  return <Modal title="梦幻切磋与海报" className="dream-modal" close={close}>
    <Tabs tabs={tabs} value={tab} change={setTab}/>
    {tab === 'poster' ? <PosterPreview game={game} mode={mode} change={setMode}/> :
      <div className="stack">
        <div className="dream-inputs">
          <section className="card">
            <h3><label htmlFor="dream-own">我的阵容码</label></h3>
            <textarea id="dream-own" className="dream-code" ref={own} readOnly rows={3} value={share.code}/>
            {share.error ? <small role="alert" className="red">{share.error}</small> :
              <small>包含校名、11 名首发的姓名和能力。仅分享给信任的朋友。</small>}
            <div className="row wrap">
              <button className="soft" disabled={!share.code} onClick={copy}><Copy/>复制阵容码</button>
              <small role="status">{feedback}</small>
            </div>
          </section>
          <section className="card">
            <div className="row wrap">
              <h3><label htmlFor="dream-other">对手阵容码</label></h3>
              <button className="soft" disabled={!input} onClick={() => fill('')}>清空</button>
            </div>
            <textarea id="dream-other" className="dream-code" rows={3} spellCheck={false} autoCapitalize="off"
              placeholder="粘贴好友的 FA1: 阵容码，或选择传奇队" value={input} onChange={e => fill(e.target.value)}/>
            <div className="row wrap"><small>传奇队</small>
              {showcases.map(({ school, code }) => <button key={school} aria-pressed={input === code}
                onClick={() => fill(code)}>{school}</button>)}
            </div>
            <button className="primary" disabled={!share.code || !input.trim()} onClick={play}>开始 0 AP 跨校切磋</button>
            {error && <small className="red" role="alert">{error}</small>}
          </section>
        </div>
        {report && <MatchReport report={report}/>}
        <small>90 分钟友谊赛 · 不扣经费，不增加疲劳，不影响赛程和战绩。</small>
      </div>}
  </Modal>
}
