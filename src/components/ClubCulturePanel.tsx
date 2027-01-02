import { Heart, Megaphone, School } from 'lucide-react'
import {
  alumniCooldownRemaining, alumniMentorConfig, canInviteAlumniMentor, canRunClubActivity, clubActivities, fanTiers,
  getFanTier, inviteAlumniMentor, runClubActivity, weeklyFanIncome,
} from '../engine/clubCultureEngine'
import { cash, labels, type PlayProps } from './ui'
import { jerseyMentors } from '../engine/personaEngine'
import { publicPlayerName } from '../engine/protagonist'

export function ClubCulturePanel({ game: g, commit }: Pick<PlayProps, 'game' | 'commit'>) {
  const culture = g.clubCulture ?? { fans: 0, heat: 0, lastActivityWeek: 0, lastAlumniWeek: 0, alumniWall: [] }
  const tier = getFanTier(culture.fans)
  const next = fanTiers.find(t => t.minFans > culture.fans)
  const cd = alumniCooldownRemaining(g)
  const mentors = jerseyMentors(g)
  return <div className="stack">
    <section className="card highlight">
      <h3><Heart/> 社团粉丝 · {tier.name}</h3>
      <div className="row wrap">
        <b>粉丝 {culture.fans}</b><span>主场热度 {culture.heat} / 100</span>
        <span>每周周边分红 {cash(weeklyFanIncome(g))}</span>
      </div>
      <progress max={next?.minFans ?? culture.fans} value={culture.fans}/>
      <small>{tier.summary}{next ? ` · 距「${next.name}」还差 ${next.minFans - culture.fans}` : ' · 已达最高粉丝等级'}</small>
    </section>
    <h3><Megaphone/> 校园粉丝活动（每周限 1 次 · 1 AP）</h3>
    <div className="cards">
      {clubActivities.map(a => {
        const check = canRunClubActivity(g, a.id)
        return <article key={a.id} className="card">
          <h3>{a.name}</h3><span>{a.summary}</span>
          <button className="primary" disabled={!check.ok} onClick={() => commit(s => { runClubActivity(s, a.id) }, `${a.name}圆满举办！`)}>
            {check.ok ? `举办 · ${a.cost ? cash(a.cost) : '免费'}` : check.reason}
          </button>
        </article>
      })}
    </div>
    <h3><School/> 毕业名宿墙（返校指导 {cash(alumniMentorConfig.fundsCost)} · 1 AP · 冷却 {alumniMentorConfig.cooldownWeeks} 周{cd ? ` · 还需 ${cd} 周` : ''}）</h3>
    {culture.alumniWall.length ? <div className="cards">
      {culture.alumniWall.map(a => {
        const check = canInviteAlumniMentor(g, a.id)
        const name = publicPlayerName(a)
        return <article key={a.id} className="card">
          <h3>{a.jerseyNumber && <span className="jersey-tag">#{a.jerseyNumber}</span>} {name} <span className="badge">{a.quality} · {a.position}</span></h3>
          <small>综合 {a.overall} · 第 {a.graduatedYear} 学年离队 · {a.honor}</small>
          {a.jerseyNumber && <small className="jersey-legacy">{mentors.includes(a)
            ? `在球队名册传承此背号，${labels[a.specialtyStat]} +2（每人一次，受属性上限限制）`
            : '该背号由最近入选的同号名宿传承'}</small>}
          <span>指导效果：全队 {labels[a.specialtyStat]} +{alumniMentorConfig.statGain}、经验 +{alumniMentorConfig.teamExp}，同位置学弟额外 +{alumniMentorConfig.samePosBonusExp} 经验与士气</span>
          <button className="soft" disabled={!check.ok} onClick={() => commit(s => { inviteAlumniMentor(s, a.id) }, `${name} 返校指导学弟！`)}>
            {check.ok ? '邀请返校指导' : check.reason}
          </button>
        </article>
      })}
    </div> : <small>高三主力毕业离队时将自动入选名宿墙；二周目可继承前代名宿。</small>}
  </div>
}
