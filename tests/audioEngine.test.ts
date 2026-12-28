import ts from 'typescript'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { musicFiles, playSfx, setVolume, startBgm, stopBgm, toggleMute, unlockAudio } from '../src/engine/audioEngine'

const master = { gain: { value: 0, setTargetAtTime: vi.fn() }, connect: vi.fn() }
function makeBuffer(numberOfChannels = 2, length = 1000, sampleRate = 1000) {
  const channels = Array.from({length: numberOfChannels}, (_, channel) =>
    Float32Array.from({length}, (_, i) => (channel + 1) * i / length))
  return { numberOfChannels, length, sampleRate, getChannelData: (i: number) => channels[i] }
}
function makeSource() {
  return {
    buffer: undefined as ReturnType<typeof makeBuffer> | undefined,
    loop: false, loopStart: 0, loopEnd: 0, onended: null as (() => void) | null,
    connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
  }
}
const sources: ReturnType<typeof makeSource>[] = []
const decode = vi.fn(async () => makeBuffer())
const fetchMusic = vi.fn(async () => ({ok: true, arrayBuffer: async () => new ArrayBuffer(10)}))
const resume = vi.fn(async () => {})
let failStart = false
class FakeAudioContext {
  sampleRate = 1000
  state = 'suspended'
  currentTime = 0
  resume = resume
  createGain = () => master
  createBuffer = makeBuffer
  decodeAudioData = decode
  createBufferSource() {
    const source = makeSource()
    if (failStart) {
      failStart = false
      source.start.mockImplementationOnce(() => { throw new Error('start failed') })
    }
    sources.push(source)
    return source
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('AudioContext', FakeAudioContext)
  vi.stubGlobal('fetch', fetchMusic)
  sources.length = 0
})
afterEach(() => {
  stopBgm()
  vi.useRealTimers()
  setVolume(0.6)
  vi.unstubAllGlobals()
})

describe('游戏音乐', () => {
  it('四个相对路径对应选定的资源，解锁后才按需读取', () => {
    const sizes = { campus: 1530105, match: 1477641, galgame: 2160825, theme: 2972721 }
    for (const [key, size] of Object.entries(sizes)) {
      const path = musicFiles[key as keyof typeof musicFiles]
      expect(path).toBe('./assets/audio/' + key + '.mp3')
      expect(ts.sys.getFileSize?.('public/' + path.slice(2))).toBe(size)
    }
    expect(unlockAudio()).toBe(true)
    expect(resume).toHaveBeenCalled()
    expect(fetchMusic).not.toHaveBeenCalled()
  })

  it.each(['campus','galgame','match'] as const)('%s 在双声道尾部混入开头并跳过已混入的帧', async name => {
    await startBgm(name)
    await startBgm(name)
    expect(fetchMusic).toHaveBeenCalledTimes(1)
    expect(fetchMusic).toHaveBeenCalledWith(musicFiles[name], expect.objectContaining({signal: expect.any(AbortSignal)}))
    const [s] = sources
    expect(s.loop).toBe(true)
    expect(s.start).toHaveBeenCalledWith(0, expect.closeTo(s.loopStart - 0.08))
    for (let ch = 0; ch < 2; ch++) {
      const a = s.buffer!.getChannelData(ch)
      expect(a[s.loopEnd * 1000 - 1]).toEqual(a[s.loopStart * 1000 - 1])
    }
  })

  it('静音、音量与音效共用主增益，静音中切歌不恢复音量', async () => {
    setVolume(0.32)
    await startBgm('campus')
    playSfx('click')
    expect(toggleMute()).toBe(true)
    await startBgm('theme')
    expect(master.gain.setTargetAtTime).toHaveBeenLastCalledWith(0, 0, 0.01)
    expect(toggleMute()).toBe(false)
    expect(master.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.32, 0, 0.01)
    expect(sources).toHaveLength(3)
    for (const s of sources) expect(s.connect).toHaveBeenCalledWith(master)
  })

  it('主题曲独占、原长单次播放，结束通知界面恢复场景', async () => {
    const ended = vi.fn()
    await startBgm('galgame')
    await startBgm('theme', ended)
    expect(sources[0].stop).toHaveBeenCalledOnce()
    expect(sources[0].disconnect).toHaveBeenCalledOnce()
    expect(sources[1].loop).toBe(false)
    expect(sources[1].start).toHaveBeenCalledWith(0, 0)
    sources[1].onended!()
    expect(ended).toHaveBeenCalledWith(false)
    await startBgm('galgame')
    expect(sources[2].loop).toBe(true)
  })

  it('场景切换及卸载后，旧结束事件不能恢复之前的音乐', async () => {
    const ended = vi.fn()
    await startBgm('theme', ended)
    const late = sources[0].onended!
    await startBgm('match')
    late()
    expect(ended).not.toHaveBeenCalled()
    const loopEnded = sources[1].onended!
    stopBgm()
    loopEnded()
    expect(sources[1].stop).toHaveBeenCalledOnce()
    expect(sources).toHaveLength(2)
  })

  it('切走又回到同一首主题曲时，前一次迟到的解码不会开始播放', async () => {
    let release!: (buffer: ReturnType<typeof makeBuffer>) => void
    decode.mockImplementationOnce(() => new Promise(resolve => { release = resolve }))
    const pending = startBgm('theme')
    await vi.waitFor(() => expect(decode).toHaveBeenCalledOnce())
    await startBgm('campus')
    await startBgm('theme')
    release(makeBuffer())
    await pending
    expect(sources).toHaveLength(2)
    expect(sources[1].stop).not.toHaveBeenCalled()
  })

  it('卸载取消请求，迟到的异常不触发合成播放', async () => {
    fetchMusic.mockRejectedValueOnce(new Error('aborted'))
    const pending = startBgm('match')
    stopBgm()
    await pending
    expect(fetchMusic).toHaveBeenCalledWith(musicFiles.match, {signal: expect.objectContaining({aborted:true})})
    expect(sources).toHaveLength(0)
  })

  it('解码超时只回退一次，随后迟到的成功结果不会覆盖合成音乐', async () => {
    vi.useFakeTimers()
    let release!: (buffer: ReturnType<typeof makeBuffer>) => void
    decode.mockImplementationOnce(() => new Promise(resolve => { release = resolve }))
    const pending = startBgm('campus')
    await vi.advanceTimersByTimeAsync(15001)
    await pending
    expect(sources[0].buffer?.numberOfChannels).toBe(1)
    release(makeBuffer())
    await vi.advanceTimersByTimeAsync(1)
    expect(sources).toHaveLength(1)
    expect(sources[0].stop).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it.each(['http','network','decode','start','ended'])('%s 失败时回退当前场景的合成循环', async error => {
    if (error === 'http') fetchMusic.mockResolvedValueOnce({ok:false,arrayBuffer:vi.fn()})
    if (error === 'network') fetchMusic.mockRejectedValueOnce(new Error('offline'))
    if (error === 'decode') decode.mockRejectedValueOnce(new Error('invalid mp3'))
    failStart = error === 'start'
    await startBgm('match')
    if (error === 'ended') sources[0].onended!()
    const fallback = sources.at(-1)!
    expect(fallback.buffer?.numberOfChannels).toBe(1)
    expect(fallback.buffer?.length).toBe(Math.ceil(16 * 30 / 144 * 1000))
    expect(fallback.loop).toBe(true)
    expect(fallback.start).toHaveBeenCalledOnce()
    await startBgm('campus')
    expect(fallback.stop).toHaveBeenCalledOnce()
  })

  it('主题曲加载失败时通知界面，后续仍可重新播放', async () => {
    const ended = vi.fn()
    decode.mockRejectedValueOnce(new Error('invalid theme'))
    await startBgm('theme', ended)
    expect(ended).toHaveBeenCalledWith(true)
    expect(sources).toHaveLength(0)
    await startBgm('theme', ended)
    expect(sources[0].start).toHaveBeenCalledOnce()
  })
})
