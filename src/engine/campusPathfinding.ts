import { campusSize } from '../data/facilities'

export interface Point { x: number; y: number }

function inside({ x, y }: Point) {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < campusSize && y >= 0 && y < campusSize
}

const index = (p: Point) => p.y * campusSize + p.x
function distance(a: Point, b: Point) {
  const dx = Math.abs(a.x - b.x)
  const dy = Math.abs(a.y - b.y)
  return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy)
}

/** Eight-way A*. Returns both endpoints, or [] for an invalid or unreachable path. */
export function findPath(start: Point, end: Point, blocked: Point[] = []): Point[] {
  const walls = new Set(blocked.filter(inside).map(index))
  const passable = (point: Point) => inside(point) && !walls.has(index(point))
  if (!passable(start) || !passable(end)) return []

  const open = new Map([[index(start), { point: start, score: distance(start, end) }]])
  const costs = new Map([[index(start), 0]])
  const parent = new Map<number, Point>()
  while (open.size) {
    const { point } = [...open.values()].reduce((a, b) => a.score <= b.score ? a : b)
    open.delete(index(point))
    if (index(point) === index(end)) {
      const path = [point]
      while (parent.has(index(path[0]))) path.unshift(parent.get(index(path[0]))!)
      return path
    }

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue
        const next = { x: point.x + dx, y: point.y + dy }
        if (!passable(next)) continue
        if (dx && dy && (!passable({ x: next.x, y: point.y }) || !passable({ x: point.x, y: next.y }))) continue

        const cost = costs.get(index(point))! + (dx && dy ? Math.SQRT2 : 1)
        const key = index(next)
        if (cost >= (costs.get(key) ?? Infinity)) continue
        costs.set(key, cost)
        parent.set(key, point)
        open.set(key, { point: next, score: cost + distance(next, end) })
      }
    }
  }
  return []
}
