import { afterEach, describe, expect, it, vi } from 'vitest'
import pkg from '../package.json'
import { formations, type FormationId } from '../src/data/formations'
import { createInitialGameState } from '../src/engine/protagonist'
import {
  downloadPosterPng, posterFileName, renderPosterDataUrl, renderSquadPosterCanvas, savePosterPng,
} from '../src/renderer/posterRenderer'

const fresh = () => createInitialGameState('normal', '青禾实验中学', '林小雨', 'FW')
const png = 'data:image/png;base64,iVBORw=='

function mockBrowser() {
  const noop = () => {}
  const fillText = vi.fn<(text: string, x: number, y: number, width: number) => void>()
  const ctx = {
    fillText, createLinearGradient: () => ({ addColorStop: noop }),
    beginPath: noop, arcTo: noop, arc: noop, moveTo: noop, lineTo: noop,
    stroke: noop, strokeRect: noop, fill: noop, fillRect: noop,
    save: noop, transform: noop, restore: noop,
  }
  const blob = new Blob([Uint8Array.of(137, 80, 78, 71)], { type: 'image/png' })
  const canvas = {
    width: 0, height: 0, getContext: (type: string) => type === '2d' ? ctx : null,
    toDataURL: vi.fn(() => png),
    toBlob: vi.fn((callback: BlobCallback) => callback(blob)),
  }
  const link = { href: '', download: '', click: vi.fn(), remove: vi.fn() }
  vi.stubGlobal('document', {
    createElement(tag: string) {
      if (tag === 'canvas') return canvas
      if (tag === 'a') return link
      throw new Error('未知标签 ' + tag)
    },
    body: { appendChild: vi.fn() },
  })
  vi.stubGlobal('navigator', { userAgent: 'Desktop' })
  vi.stubGlobal('Capacitor', undefined)
  vi.stubGlobal('File', class extends Blob {
    constructor(parts: BlobPart[], readonly name: string, options: FilePropertyBag) {
      super(parts, options)
    }
  })
  const urls = { createObjectURL: vi.fn(() => 'blob:poster'), revokeObjectURL: vi.fn() }
  vi.stubGlobal('URL', urls)
  return { canvas, fillText, blob, link, urls }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('本地海报', () => {
  it('文件名替换所有非法字符，保留校名、模式和 PNG 扩展名', () => {
    const s = fresh()
    s.schoolName = '青\\/:*?"<>|禾'
    expect(posterFileName(s, 'lineup')).toBe('青_________禾-梦幻 11 人阵型卡.png')
    expect(posterFileName(s, 'graduation')).toBe('青_________禾-三年绿茵 · 毕业荣耀战报.png')
  })

  it.each(Object.keys(formations) as FormationId[])('%s 两种海报均绘制完整首发，副标题避开总评', formation => {
    const { fillText } = mockBrowser()
    const s = fresh()
    s.formation = formation
    s.completed = true
    s.graduationScore = 888
    const before = structuredClone(s)
    for (const mode of ['lineup', 'graduation'] as const) {
      fillText.mockClear()
      const canvas = renderSquadPosterCanvas(s, mode)
      expect([canvas.width, canvas.height]).toEqual([1080, 1520])
      const calls = fillText.mock.calls
      expect(calls.map(([text]) => text)).toContain('v' + pkg.version)
      expect(calls.find(([, , y]) => y === 207)).toEqual([expect.stringContaining(formation), 56, 207, 750])
      expect(calls.filter(([, , , width]) => width === 152).map(([name]) => name))
        .toEqual(s.lineupIds.map(id => s.roster.find(p => p.id === id)!.name))
      expect(calls.map(([text]) => text)).toContain(mode === 'lineup' ? '首发阵容' : '毕业评分  888')
    }
    expect(s).toStrictEqual(before)
  })

  it('桌面下载 PNG 后移除链接并释放临时 URL', async () => {
    vi.useFakeTimers()
    const { canvas, blob, link, urls } = mockBrowser()
    const s = fresh()
    const fileName = posterFileName(s, 'lineup')
    await expect(savePosterPng(s, 'lineup')).resolves.toEqual({ method: 'download', fileName })
    expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/png')
    expect(urls.createObjectURL).toHaveBeenCalledWith(blob)
    expect(link).toMatchObject({ download: fileName, href: 'blob:poster' })
    expect(link.click).toHaveBeenCalledOnce()
    expect(link.remove).toHaveBeenCalledOnce()
    vi.runAllTimers()
    expect(urls.revokeObjectURL).toHaveBeenCalledWith('blob:poster')
  })

  it('可分享时优先分享 PNG 文件，即使在 WebView 且没有 toBlob', async () => {
    const { canvas, link } = mockBrowser()
    Reflect.deleteProperty(canvas, 'toBlob')
    const share = vi.fn(async (_data: ShareData) => {})
    const canShare = vi.fn(() => true)
    vi.stubGlobal('navigator', { userAgent: 'Android; wv', canShare, share })
    const s = fresh()
    const fileName = posterFileName(s, 'graduation')
    await expect(savePosterPng(s, 'graduation')).resolves.toEqual({ method: 'share', fileName })
    const data = share.mock.calls[0][0]
    expect(data.title).toBe(fileName)
    expect(data.files).toHaveLength(1)
    expect(data.files![0]).toMatchObject({ name: fileName, type: 'image/png', size: 4 })
    expect(canShare).toHaveBeenCalledWith({ files: data.files })
    expect(link.click).not.toHaveBeenCalled()
  })

  it.each([true, false])('无法分享时仅提示长按，原生平台=%s', async native => {
    const { link, urls } = mockBrowser()
    const share = vi.fn()
    vi.stubGlobal('Capacitor', { isNativePlatform: () => native })
    vi.stubGlobal('navigator', { userAgent: native ? 'Android' : 'Android; wv)', canShare: () => false, share })
    const s = fresh()
    const result = await savePosterPng(s, 'lineup')
    expect(result).toEqual({ method: 'longpress', fileName: posterFileName(s, 'lineup') })
    expect(share).not.toHaveBeenCalled()
    expect(link.click).not.toHaveBeenCalled()
    expect(urls.createObjectURL).not.toHaveBeenCalled()
  })

  it('用户取消分享时保留 AbortError，不自动改为下载', async () => {
    const { link } = mockBrowser()
    const cancel = new DOMException('取消', 'AbortError')
    vi.stubGlobal('navigator', { canShare: () => true, share: vi.fn().mockRejectedValue(cancel) })
    await expect(savePosterPng(fresh(), 'lineup')).rejects.toBe(cancel)
    expect(link.click).not.toHaveBeenCalled()
  })

  it('兼容预览、同步下载和无对象 URL 的旧浏览器', async () => {
    const { link } = mockBrowser()
    vi.stubGlobal('URL', {})
    const s = fresh()
    expect(renderPosterDataUrl(s, 'lineup')).toBe(png)
    expect(downloadPosterPng(s, 'lineup')).toBe(posterFileName(s, 'lineup'))
    expect(link.href).toBe(png)
    await expect(savePosterPng(s, 'lineup')).resolves.toMatchObject({ method: 'download' })
    expect(link.click).toHaveBeenCalledTimes(2)
  })
})
