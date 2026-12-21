/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'
import { traits } from '../src/data/traits'
import { createProtagonist, effectiveStats } from '../src/engine/protagonist'

describe('队长创建与位置适应', () => {
  it('普通姓名与相似姓名保留普通属性和位置惩罚', () => {
    for (const name of [' 林风 ', '华堂堂同学', '华堂']) {
      const p = createProtagonist(name, 'FW')
      expect(p).toMatchObject({
        name: name.trim(), quality: 'R', isProtagonist: true,
        isHiddenHuaTangtang: false, allPositionMastery: false, traits: [],
      })
      expect(effectiveStats(p, 'GK').shooting).toBeLessThan(p.stats.shooting)
    }
    expect(createProtagonist('  ', 'MF').name).toBe('队长')
  })

  it('去除首尾空白后精确命中隐藏 SSR，四个位置均发挥完整六维', () => {
    const p = createProtagonist('  华堂堂　', 'FW')
    expect(p).toMatchObject({
      name: '华堂堂', quality: 'SSR', isProtagonist: true,
      isHiddenHuaTangtang: true, allPositionMastery: true,
    })
    expect(p.traits).toEqual(expect.arrayContaining(['goal_machine', 'true_leader']))
    expect(p.academics).toBeGreaterThanOrEqual(90)
    for (const position of ['GK', 'DF', 'MF', 'FW'] as const) {
      expect(effectiveStats(p, position)).toEqual(p.stats)
    }
  })

  it('界面文案、占位符及公开数据不提示隐藏姓名', () => {
    const files = import.meta.glob<string>(['../index.html', '../src/**/*.tsx', '../src/data/**/*.ts'], {
      query: '?raw', import: 'default', eager: true,
    })
    expect(Object.keys(files)).toContain('../src/App.tsx')
    expect(Object.keys(files)).toContain('../src/data/traits.ts')
    for (const [path, source] of Object.entries(files)) expect(source, path).not.toContain('华堂堂')
    for (const trait of traits) expect(trait.description).not.toContain('华堂堂')
  })
})
