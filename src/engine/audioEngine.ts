export type Bgm = 'campus' | 'match' | 'galgame'
export type Sfx = 'click' | 'whistle' | 'kick' | 'goal' | 'cheer' | 'levelup' | 'bond' | 'special'

const scores = {
  campus:  { bpm: 108, bass: [48, 43, 45, 41], melody: [64, 67, 72, 71, 69, 67, 62, 0, 64, 69, 72, 76, 74, 72, 69, 67] },
  match:   { bpm: 144, bass: [40, 40, 36, 38], melody: [64, 64, 0, 67, 71, 0, 69, 67, 72, 72, 67, 64, 66, 69, 74, 71] },
  galgame: { bpm: 76, bass: [41, 43, 40, 45], melody: [69, 0, 72, 76, 74, 0, 71, 67, 64, 67, 71, 0, 72, 0, 69, 0] },
}

let context: AudioContext | undefined
let master: GainNode | undefined
let bgm: AudioBufferSourceNode | undefined
let track: Bgm | undefined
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
  try { bgm?.stop() } catch { /* Already stopped. */ }
  bgm = undefined
  track = undefined
}

export function startBgm(name: Bgm) {
  const ctx = audio()
  if (!ctx || track === name) return
  stopBgm()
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
  bgm = play(true)
  track = name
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
