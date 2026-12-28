export type Bgm = 'campus' | 'match' | 'galgame'
type Music = Bgm | 'theme'
export const musicFiles = {
  campus: './assets/audio/campus.mp3',
  match: './assets/audio/match.mp3',
  galgame: './assets/audio/galgame.mp3',
  theme: './assets/audio/theme.mp3',
} satisfies Record<Music, string>

// Seconds inside the measured quiet margins. Leave a little room for MP3 padding
// differences between decoders. Only the in-memory loop is edited.
const loopTrim = {
  campus: [0.11, 0.04],
  match: [0.03, 0.01],
  galgame: [0.15, 0.02],
} satisfies Record<Bgm, [number, number]>

export type Sfx = 'click' | 'whistle' | 'kick' | 'goal' | 'cheer' | 'levelup' | 'bond' | 'special'

const scores = {
  campus:  { bpm: 108, bass: [48, 43, 45, 41], melody: [64, 67, 72, 71, 69, 67, 62, 0, 64, 69, 72, 76, 74, 72, 69, 67] },
  match:   { bpm: 144, bass: [40, 40, 36, 38], melody: [64, 64, 0, 67, 71, 0, 69, 67, 72, 72, 67, 64, 66, 69, 74, 71] },
  galgame: { bpm: 76, bass: [41, 43, 40, 45], melody: [69, 0, 72, 76, 74, 0, 71, 67, 64, 67, 71, 0, 72, 0, 69, 0] },
}

let context: AudioContext | undefined
let master: GainNode | undefined
type Playback = { name: Music; request: AbortController; source?: AudioBufferSourceNode }
let current: Playback | undefined
let muted = false
let volume = 0.6

function audio() {
  if (typeof AudioContext === 'undefined') return
  if (!context) {
    try { context = new AudioContext() } catch { return }
    master = context.createGain()
    master.gain.value = muted ? 0 : volume
    master.connect(context.destination)
  }
  if (context.state === 'suspended') void context.resume().catch(() => {})
  return context
}

// Called directly from the click gesture, before React effects or any fetch.
export function unlockAudio() {
  return !!audio()
}

function updateGain() {
  if (master && context) master.gain.setTargetAtTime(muted ? 0 : volume, context.currentTime, 0.01)
}

export function toggleMute() {
  muted = !muted
  if (!muted && context) audio()
  updateGain()
  return muted
}

export function setVolume(value: number) {
  if (Number.isFinite(value)) volume = Math.min(1, Math.max(0, value))
  updateGain()
}

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)

// Render a loop once. The audio clock keeps the beat even in a throttled tab.
function synth(ctx: AudioContext, seconds: number) {
  const buffer = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate)
  const samples = buffer.getChannelData(0)
  function tone(start: number, duration: number, from: number, level: number, to = from) {
    const offset = Math.round(start * ctx.sampleRate)
    const length = Math.min(samples.length - offset, Math.round(duration * ctx.sampleRate))
    let phase = 0
    for (let i = 0; i < length; i++) {
      const t = i / length
      phase += 2 * Math.PI * (from + (to - from) * t) / ctx.sampleRate
      const envelope = Math.min(1, i / (ctx.sampleRate * 0.006)) * (1 - t) ** 2
      samples[offset + i] += level * envelope * (Math.sin(phase) + 0.18 * Math.sin(phase * 2))
    }
  }
  function crowd() {
    let noise = 0
    for (let i = 0; i < samples.length; i++) {
      noise = 0.85 * noise + 0.15 * (Math.random() * 2 - 1)
      samples[i] += noise * Math.sin(Math.PI * i / samples.length) ** 0.7
    }
  }
  function play(loop = false) {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = loop
    source.connect(master!)
    source.onended = () => source.disconnect()
    source.start()
    return source
  }
  return { tone, crowd, play }
}

export function stopBgm() {
  if (!current) return
  const { request, source } = current
  current = undefined
  request.abort()
  if (source) {
    source.onended = null
    try { source.stop() } catch { /* Already stopped. */ }
    source.disconnect()
  }
}

function synthesizedBgm(ctx: AudioContext, name: Bgm) {
  const { bpm, bass, melody } = scores[name]
  const step = 30 / bpm
  const { tone, play } = synth(ctx, melody.length * step)
  melody.forEach((note, i) => {
    const time = i * step
    if (note) tone(time, step * (name === 'galgame' ? 2.6 : 1.4), hz(note), 0.17)
    if (i % 2 === 0) {
      tone(time, 2 * step, hz(bass[Math.floor(i / 4)]), 0.15)
      if (name === 'match') tone(time, 0.14, 150, 0.25, 38)
    }
  })
  return play(true)
}

function prepareLoop(source: AudioBufferSourceNode, buffer: AudioBuffer, name: Bgm) {
  const [head, tail] = loopTrim[name]
  const rate = buffer.sampleRate
  const first = Math.round(rate * head)
  const end = buffer.length - Math.round(rate * tail)
  const fade = Math.round(rate * 0.08)
  if (end - first <= 2 * fade) throw new Error('Invalid music loop')
  // Blend the opening into the last 80 ms, then skip the already mixed frames
  // on each wrap. The audio clock owns the seam even in a throttled WebView.
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel)
    for (let i = 0; i < fade; i++) {
      const t = i / (fade - 1)
      const j = end - fade + i
      samples[j] = samples[j] * (1 - t) + samples[first + i] * t
    }
  }
  source.loopStart = (first + fade) / rate
  source.loopEnd = end / rate
  source.loop = true
  return first / rate
}

async function loadMusic(ctx: AudioContext, { name, request }: Playback) {
  const { signal } = request
  const timeout = setTimeout(() => request.abort(), 15000)
  // The decoder keeps running even after a fetch abort. Bound the entire
  // operation so a stalled decoder cannot keep the game silent indefinitely.
  const cancelled = new Promise<never>((_, reject) => {
    signal.onabort = () => reject(new Error('Music cancelled or timed out'))
  })
  async function decode() {
    const response = await fetch(musicFiles[name], { signal })
    if (!response.ok) throw new Error('Missing music')
    const data = await response.arrayBuffer()
    if (signal.aborted) throw new Error('Music cancelled')
    return ctx.decodeAudioData(data)
  }
  try {
    return await Promise.race([decode(), cancelled])
  } finally {
    clearTimeout(timeout)
    signal.onabort = null
  }
}

export async function startBgm(name: Music, onThemeEnd?: (failed: boolean) => void) {
  if (current?.name === name) return
  stopBgm()
  const ctx = audio()
  if (!ctx) {
    if (name === 'theme') onThemeEnd?.(true)
    return
  }
  const session: Playback = { name, request: new AbortController() }
  current = session
  try {
    const buffer = await loadMusic(ctx, session)
    // Comparing names alone would miss a rapid A -> B -> A switch.
    if (current !== session) return
    const source = ctx.createBufferSource()
    session.source = source
    const offset = name === 'theme' ? 0 : prepareLoop(source, buffer, name)
    source.buffer = buffer
    source.connect(master!)
    source.onended = () => {
      if (current !== session) return
      source.disconnect()
      if (name === 'theme') {
        current = undefined
        onThemeEnd?.(false)
      } else {
        // A loop should never end on its own.
        session.source = synthesizedBgm(ctx, name)
      }
    }
    source.start(0, offset)
  } catch {
    if (current !== session) return
    session.source?.disconnect()
    if (name === 'theme') {
      current = undefined
      onThemeEnd?.(true)
    } else {
      session.source = synthesizedBgm(ctx, name)
    }
  }
}

const effects = {
  click: 0.05, whistle: 0.54, kick: 0.19, goal: 1.4, cheer: 1.25, levelup: 0.8, bond: 1, special: 0.9,
}

export function playSfx(name: Sfx) {
  if (muted || !volume) return
  const ctx = audio()
  if (!ctx) return
  const { tone, crowd, play } = synth(ctx, effects[name])
  const chime = (notes: number[], delay: number) =>
    notes.forEach((n, i) => tone(i * delay, 0.48, hz(n), 0.27))
  switch (name) {
    case 'click': tone(0, 0.05, 980, 0.32, 500); break
    case 'whistle':
      tone(0, 0.19, 2030, 0.19, 2290)
      tone(0.2, 0.34, 2320, 0.19, 2100)
      break
    case 'kick': tone(0, 0.19, 175, 0.6, 32); tone(0, 0.026, 660, 0.24, 90); break
    case 'goal': crowd(); chime([67, 72, 76, 79, 84], 0.13); break
    case 'cheer': crowd(); break
    case 'levelup': chime([60, 64, 67, 72], 0.1); break
    case 'bond': chime([76, 79, 83], 0.21); break
    case 'special': tone(0, 0.55, 110, 0.42, 1240); chime([64, 71, 76, 83], 0.14); break
  }
  play()
}
