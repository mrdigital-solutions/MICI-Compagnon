// Short looping stereo beds, generated on device. No downloads or microphone.
export function soundscape(kind: number, volume: number, onError: () => void) {
  const ctx = new AudioContext()
  const out = ctx.createGain()
  out.gain.value = 0
  out.connect(ctx.destination)
  // Calm rain.wav by Zuvji, CC BY-SA 4.0. See in-app credits.
  if (kind === 1 || kind === 4) {
    void fetch(
      new URL(
        kind === 4 ? 'forest-birds.mp3' : 'calm-rain.mp3',
        document.baseURI,
      ),
    )
      .then((r) => {
        if (!r.ok) throw Error('rain')
        return r.arrayBuffer()
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((buffer) => {
        if (ctx.state === 'closed') return
        const src = ctx.createBufferSource()
        src.buffer = buffer
        src.loop = true
        src.connect(out)
        src.start()
      })
      .catch(() => {
        if (ctx.state !== 'closed') onError()
      })
    out.gain.setTargetAtTime(volume, ctx.currentTime, 0.25)
    return { ctx, out }
  }
  const rate = 22050,
    duration = 24
  const buffer = ctx.createBuffer(2, rate * duration, rate)
  for (let ch = 0; ch < 2; ch++) {
    const a = buffer.getChannelData(ch)
    let low = 0,
      mid = 0
    for (let i = 0; i < a.length; i++) {
      const white = Math.random() * 2 - 1,
        t = i / rate
      low += 0.035 * (white - low)
      mid += 0.32 * (white - mid)
      const swell =
        0.5 -
        0.5 * Math.cos((Math.PI * t) / 4 + 0.45 * Math.sin((Math.PI * t) / 6))
      a[i] =
        kind === 2
          ? low * (0.65 + 0.25 * swell)
          : (0.22 + 0.78 * swell) * (1.55 * low + 0.3 * mid)
    }
    if (kind === 2) {
      for (let j = 0; j < 9; j++) {
        const start = Math.floor(Math.random() * (a.length - rate))
        const len = Math.floor(rate * 0.14 * (1 + Math.random()))
        const f = 1450 + Math.random() * 1600
        for (let k = 0; k < len; k++) {
          const x = k / len
          a[start + k] +=
            0.065 *
            Math.sin(Math.PI * x) ** 2 *
            Math.sin(((2 * Math.PI * k) / rate) * (f + 450 * x))
        }
      }
    }
  }
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.loop = true
  src.connect(out)
  src.start()
  out.gain.setTargetAtTime(volume, ctx.currentTime, 0.25)
  return { ctx, out }
}
