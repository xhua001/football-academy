import { describe, expect, it } from 'vitest'
import { campusSize } from '../src/data/facilities'
import {
  canPlaceFacility, demolishFacility, detectActiveCombos, purchaseFacility,
} from '../src/engine/campusEngine'
import { gainAffection } from '../src/engine/heroineEngine'
import { createInitialGameState } from '../src/engine/protagonist'
import { migrateGameState, serializeGameState } from '../src/engine/saveManager'
import type { GameState, PlacedFacility } from '../src/engine/types'

function campus(...plots: [string, number, number][]) {
  const s = createInitialGameState('normal', '青禾中学', '林风', 'MF')
  s.facilities = plots.map(([facilityId, x, y], i): PlacedFacility => ({ facilityId, x, y, level: 1, id: 'initial-' + i }))
  return s
}

function expectRejected(s: GameState, facilityId: string) {
  const before = structuredClone(s)
  expect(() => purchaseFacility(s, facilityId)).toThrow()
  expect(s).toStrictEqual(before)
}

describe('购买设施后自动摆放', () => {
  it('优先选能同时新增两组相性的位置，原设施保持不动', () => {
    const s = campus(['turf', 0, 0], ['board', 3, 0], ['bus', 5, 0], ['study', 5, 1])
    const before = structuredClone(s.facilities)
    const ap = s.actionPoints
    const video = purchaseFacility(s, 'video')
    expect(s.actionPoints).toBe(ap)
    expect(video).toMatchObject({ facilityId: 'video', x: 4, y: 0, level: 1 })
    expect(s.facilities).toEqual([...before, video])
    expect(detectActiveCombos(s.facilities).map(c => c.id).sort()).toEqual(['possession', 'study_trip'])
  })

  it('已有传控体系时，第二座录像厅优先补齐远处的移动自习室', () => {
    const s = campus(['turf', 1, 5], ['board', 4, 5], ['video', 4, 4], ['bus', 10, 11], ['study', 10, 10])
    purchaseFacility(s, 'video')
    expect(detectActiveCombos(s.facilities).map(c => c.id).sort()).toEqual(['possession', 'study_trip'])
  })

  it('还缺第三座设施时，优先贴着相性伙伴的边，胜过中心的同类设施', () => {
    const s = campus(['board', 0, 0], ['video', 5, 5])
    const { x, y } = purchaseFacility(s, 'video')
    expect(x + y).toBe(1)
  })

  it('没有相性伙伴时优先靠近同类设施', () => {
    const s = campus(['bench', 0, 0])
    const { x, y } = purchaseFacility(s, 'soup')
    expect(x + y).toBe(1)
  })

  it('空校园按真实占地居中，重复购买、拆除和读档后仍不重叠或复用在场编号', () => {
    const s = campus()
    const first = purchaseFacility(s, 'cage')
    expect(first).toMatchObject({ x: 5, y: 5 })
    const second = purchaseFacility(s, 'cage')
    expect(canPlaceFacility([first], second)).toBe(true)
    demolishFacility(s, first.id)
    const loaded = migrateGameState(serializeGameState(s))
    expect(loaded.facilities).toEqual([second])
    const third = purchaseFacility(loaded, 'cage')
    expect(third.id).not.toBe(second.id)
    expect(canPlaceFacility([second], third)).toBe(true)
    expect(loaded.facilities).toEqual([second, third])
    expect(s.facilities).toEqual([second])
  })

  it('行动点为零也能买，满羁绊折后差一元失败，刚好够则只扣一笔', () => {
    const s = campus()
    gainAffection(s, 'gu_mingyue', 100)
    s.actionPoints = 0
    s.funds = 8199
    expectRejected(s, 'video')
    s.funds++
    purchaseFacility(s, 'video')
    expect(s).toMatchObject({ actionPoints: 0, funds: 0 })
    expect(s.facilities).toHaveLength(1)
  })

  it('满地或仅剩零碎空格时不扣款，能找到紧贴右下边界的唯一 3×2 空地', () => {
    const s = campus()
    s.facilities = Array.from({ length: campusSize ** 2 }, (_, i): PlacedFacility => ({
      id: 'bench-' + i, facilityId: 'bench', x: i % campusSize, y: Math.floor(i / campusSize), level: 1,
    }))
    expectRejected(s, 'video')
    s.facilities = s.facilities.filter(p => (p.x + p.y) % 2 === 0)
    expectRejected(s, 'turf')
    const x = campusSize - 3, y = campusSize - 2
    s.facilities = s.facilities.filter(p => p.x < x || p.y < y)
    expect(purchaseFacility(s, 'turf')).toMatchObject({ x, y })
  })

  it('未知设施、初始专属设施或生涯结束后拒绝购买，状态不变', () => {
    const s = campus()
    expectRejected(s, 'unknown')
    expectRejected(s, 'locker')
    s.completed = true
    expectRejected(s, 'board')
  })
})
