import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { assetManifest, cgSources } from '../src/data/assetManifest'
import { heroineIds } from '../src/data/heroines'
import { facilities } from '../src/data/facilities'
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
    expect(paths.length).toBeGreaterThan(0)
    for (const path of paths) {
      expect(path).toMatch(/^\.\/assets\//)
      const file = 'public/' + path.slice(2)
      expect(files.has(file), file).toBe(true)
      expect(sys.getFileSize?.(file), file).toBeGreaterThan(0)
    }
  })

  it('锚点表覆盖全部 24 种可建设施，且占地与设施定义一致', () => {
    expect(assetManifest.anchors).toBe('./assets/facilities/facilityAnchors.json')
    const anchors = JSON.parse(readText('public/assets/facilities/facilityAnchors.json'))
    expect(facilities).toHaveLength(24)
    expect(new Set(facilities.map(f => f.id)).size).toBe(24)
    for (const { id, width, height } of facilities) {
      expect(anchors[id], id).toMatchObject({
        anchorX: expect.any(Number), anchorY: expect.any(Number),
        footprintW: width, footprintH: height,
      })
    }
  })

  it('界面和渲染源码不泄露隐藏主角姓名', () => {
    const files = ['src/App.tsx']
    for (const dir of ['src/components', 'src/renderer']) {
      const entries = sys.readDirectory(dir)
      expect(entries.length, dir).toBeGreaterThan(0)
      files.push(...entries)
    }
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
