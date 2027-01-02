import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { assetManifest, cgSources, v2Assets } from '../src/data/assetManifest'
import { heroineIds } from '../src/data/heroines'
import { facilities, starterFacilities } from '../src/data/facilities'
import viteConfig from '../vite.config'

// 使用项目已有的 TypeScript 文件系统接口，无需额外安装 Node 类型包。
const { sys } = ts

function readText(path: string): string {
  const text = sys.readFile(path)
  if (text === undefined) throw new Error(`无法读取 ${path}`)
  return text
}

function assetPaths(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (!value || typeof value !== 'object') throw new Error('资源清单包含无效路径')
  return Object.values(value).flatMap(assetPaths)
}

describe('交付文件', () => {
  it('清单中每条路径都对应 public 下大小写一致的非空文件', () => {
    const files = new Set(sys.readDirectory('public'))
    const paths = assetPaths(assetManifest)
    const additions = assetPaths(v2Assets)
    expect(paths.length).toBeGreaterThan(0)
    expect(additions).toHaveLength(37)
    expect(new Set(additions).size).toBe(37)
    for (const path of [...paths, ...additions]) {
      expect(path).toMatch(/^\.\/assets\//)
      const file = 'public/' + path.slice(2)
      expect(files.has(file), file).toBe(true)
      expect(sys.getFileSize?.(file), file).toBeGreaterThan(0)
    }
  })

  it('锚点表覆盖 24 种可建设施和 3 种初始设施，且占地与设施定义一致', () => {
    expect(assetManifest.anchors).toBe('./assets/facilities/facilityAnchors.json')
    const anchors = JSON.parse(readText('public/assets/facilities/facilityAnchors.json'))
    expect(facilities).toHaveLength(24)
    expect(starterFacilities).toHaveLength(3)
    const all = [...facilities, ...starterFacilities]
    expect(new Set(all.map(f => f.id)).size).toBe(27)
    for (const { id, width, height } of all) {
      expect(anchors[id], id).toMatchObject({
        anchorX: expect.any(Number), anchorY: expect.any(Number),
        footprintW: width, footprintH: height,
      })
    }
  })

  it('除主角引擎外，源码、公开文本资源和入口均不泄露隐藏主角姓名', () => {
    const source = sys.readDirectory('src')
    const resources = sys.readDirectory('public').filter(path =>
      /\.(?:txt|text|md|csv|html?|css|[cm]?js|xml|svg|json|webmanifest)$/i.test(path))
    const allowed = 'src/engine/protagonist.ts'
    expect(source).toContain(allowed)
    expect(resources.length).toBeGreaterThan(0)
    const files = [...source.filter(path => path !== allowed), ...resources, 'index.html']
    expect(files.filter(file => readText(file).includes('华堂堂'))).toEqual([])
  })

  it('同版 CG 更新保留旧档图鉴 ID、实体路径和毕业备用背景，绕过原图缓存', () => {
    for (const id of [...heroineIds, 'champion', 'graduation']) {
      const path = './assets/cg/' + id + '.webp'
      expect(assetManifest.cg[id]).toBe(path)
      const [url] = cgSources(id)
      expect(url.split('?')[0]).toBe(path)
      expect(url).toMatch(/\?art=.+/)
    }
    const alternate = assetManifest.backgrounds.sunset
    expect(cgSources('graduation', alternate)[1]).toBe(alternate)
    expect(cgSources('missing', alternate)[0]).toBe(alternate)
  })

  it('Vite 使用相对资源路径', () => {
    expect(viteConfig.base).toBe('./')
  })
})
