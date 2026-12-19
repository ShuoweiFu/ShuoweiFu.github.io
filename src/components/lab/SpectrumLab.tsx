import { useEffect, useRef, useState } from "react"
import { Pause, Play } from "lucide-react"
import { ExperimentCard } from "@/components/common/ExperimentCard"
import { StatReadout } from "@/components/common/StatReadout"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { setLabParams } from "@/lib/lab-store"

const BINS = 128
const CW = 640
const CH = 240

interface SpectrumReadout {
  uBeat: number
  rms: number
  low: number
  peakBin: number
  peakValue: number
  beatCount: number
}

const ZERO_READOUT: SpectrumReadout = { uBeat: 0, rms: 0, low: 0, peakBin: 0, peakValue: 0, beatCount: 0 }

function drawSpectrum(
  ctx: CanvasRenderingContext2D,
  bins: Float32Array,
  peaks: Float32Array,
  uBeat: number,
  t: number,
) {
  ctx.clearRect(0, 0, CW, CH)
  // backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, CH)
  bg.addColorStop(0, "#070b11")
  bg.addColorStop(1, "#0a141d")
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, CW, CH)

  // grid
  ctx.strokeStyle = "rgba(255,255,255,0.06)"
  ctx.lineWidth = 1
  for (let i = 1; i < 4; i++) {
    const y = Math.round((CH - 24) * (i / 4)) + 4
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(CW, y)
    ctx.stroke()
  }

  // band separators
  const x20 = (20 / BINS) * CW
  const x64 = (64 / BINS) * CW
  ctx.setLineDash([3, 4])
  ctx.strokeStyle = "rgba(255,255,255,0.18)"
  for (const x of [x20, x64]) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, CH)
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.font = "10px 'JetBrains Mono Variable', monospace"
  ctx.fillStyle = "rgba(255,255,255,0.45)"
  ctx.fillText("低频 0–20", 6, 14)
  ctx.fillText("中频 21–64", x20 + 6, 14)
  ctx.fillText("高频 65–127", x64 + 6, 14)

  const baseY = CH - 22
  const maxH = CH - 54
  const barW = CW / BINS

  // beat glow along the base line
  const glow = ctx.createLinearGradient(0, 0, CW, 0)
  glow.addColorStop(0, `rgba(34,211,238,${0.08 + uBeat * 0.35})`)
  glow.addColorStop(0.6, `rgba(8,145,178,${0.05 + uBeat * 0.22})`)
  glow.addColorStop(1, "rgba(34,211,238,0.03)")
  ctx.fillStyle = glow
  ctx.fillRect(0, baseY - 2, CW, 2 + uBeat * 4)

  for (let i = 0; i < BINS; i++) {
    const v = bins[i]
    const h = Math.max(1, v * maxH)
    const x = i * barW + 0.8
    const w = barW - 1.6
    const g = ctx.createLinearGradient(0, baseY - h, 0, baseY)
    g.addColorStop(0, i < 20 ? "#67e8f9" : i < 64 ? "#22d3ee" : "#0e9ab5")
    g.addColorStop(1, "rgba(8,145,178,0.35)")
    ctx.fillStyle = g
    ctx.fillRect(x, baseY - h, w, h)
    // peak cap
    const p = peaks[i]
    if (p > 0.015) {
      ctx.fillStyle = "rgba(232,234,237,0.85)"
      ctx.fillRect(x, baseY - p * maxH - 2, w, 1.6)
    }
  }

  // scan line drifting with time
  const scanX = ((t * 60) % (CW + 80)) - 40
  const scan = ctx.createLinearGradient(scanX - 24, 0, scanX + 24, 0)
  scan.addColorStop(0, "rgba(34,211,238,0)")
  scan.addColorStop(0.5, "rgba(34,211,238,0.12)")
  scan.addColorStop(1, "rgba(34,211,238,0)")
  ctx.fillStyle = scan
  ctx.fillRect(scanX - 24, 0, 48, baseY)

  ctx.font = "10px 'JetBrains Mono Variable', monospace"
  ctx.fillStyle = "rgba(255,255,255,0.45)"
  ctx.fillText(`128 bins · synthetic · beat ${uBeat.toFixed(2)}`, 6, CH - 6)
  ctx.textAlign = "right"
  ctx.fillText("SIMULATED SPECTRUM", CW - 6, CH - 6)
  ctx.textAlign = "start"
}

export function SpectrumLab() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const binsRef = useRef(new Float32Array(BINS))
  const peaksRef = useRef(new Float32Array(BINS))
  const beatEnvRef = useRef(0)
  const simRef = useRef({ time: 0, lastBeat: -1, beatCount: 0, lastReadout: 0, lastTs: 0 })
  const paramsRef = useRef({ bpm: 112, intensity: 1, lowGain: 1, playing: true })

  const [bpm, setBpm] = useState(112)
  const [intensity, setIntensity] = useState(1)
  const [lowGain, setLowGain] = useState(1)
  const [playing, setPlaying] = useState(() => {
    if (typeof window === "undefined") return true
    return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  })
  const [readout, setReadout] = useState<SpectrumReadout>(ZERO_READOUT)

  paramsRef.current = { bpm, intensity, lowGain, playing }

  useEffect(() => {
    let raf = 0
    const loop = (ts: number) => {
      raf = requestAnimationFrame(loop)
      if (document.hidden) {
        simRef.current.lastTs = ts
        return
      }
      const sim = simRef.current
      const dt = sim.lastTs > 0 ? Math.min(0.05, (ts - sim.lastTs) / 1000) : 0.016
      sim.lastTs = ts
      const p = paramsRef.current
      const bins = binsRef.current
      const peaks = peaksRef.current

      if (p.playing) {
        sim.time += dt
        const beatFloat = sim.time * (p.bpm / 60)
        const beatIdx = Math.floor(beatFloat)
        if (beatIdx !== sim.lastBeat) {
          sim.lastBeat = beatIdx
          sim.beatCount += 1
        }
        const phase = beatFloat - beatIdx
        const kick = Math.exp(-phase * 6.5)
        const snarePhase = (beatFloat * 2) % 1
        const snareOn = Math.floor(beatFloat * 2) % 2 === 1
        const snare = Math.exp(-snarePhase * 9) * (snareOn ? 1 : 0.35)
        const hatPhase = (beatFloat * 4) % 1
        const hatOn = Math.floor(beatFloat * 4) % 2 === 1
        const hat = Math.exp(-hatPhase * 14) * (hatOn ? 1 : 0.4)
        const t = sim.time

        for (let i = 0; i < BINS; i++) {
          const f = i / (BINS - 1)
          // kick: low-end lobe
          const bass = Math.exp(-f * 16) * (0.88 + 0.12 * Math.sin(i * 0.9)) * kick * 1.15 * p.lowGain
          // snare: broad mid bump
          const mid = Math.exp(-Math.pow((f - 0.3) / 0.16, 2)) * snare * 1.15
          // hats: upper half with shimmer
          const hiMask = Math.max(0, Math.min(1, (f - 0.45) / 0.35))
          const hatBand = hiMask * (0.55 + 0.45 * Math.sin(i * 1.7 + t * 7)) * hat * 1.15
          // slow melodic movement
          const melody =
            (0.2 + 0.12 * Math.sin(t * 0.8)) *
            (0.55 + 0.45 * Math.sin(i * 0.24 + t * 2.1)) *
            Math.exp(-f * 1.8)
          const target = Math.max(0, Math.min(1, (bass + mid + hatBand + melody) * p.intensity))
          bins[i] += (target - bins[i]) * (target > bins[i] ? 0.6 : 0.14)
          peaks[i] = Math.max(peaks[i] * 0.965 - 0.002, bins[i])
        }
      } else {
        for (let i = 0; i < BINS; i++) {
          bins[i] *= 0.9
          peaks[i] = Math.max(peaks[i] * 0.95 - 0.002, 0)
        }
      }

      // beat envelope: RMS × 2.1 + low energy × 0.95, fast attack / slow release
      let lowSum = 0
      let sq = 0
      let peakBin = 0
      let peakValue = 0
      for (let i = 0; i < BINS; i++) {
        const v = bins[i]
        if (i < 9) lowSum += v
        sq += v * v
        if (v > peakValue) {
          peakValue = v
          peakBin = i
        }
      }
      const low = lowSum / 9
      const rms = Math.sqrt(sq / BINS)
      const energy = Math.min(1, rms * 2.1 + low * 0.95)
      const env = beatEnvRef.current
      beatEnvRef.current = energy > env ? env + (energy - env) * 0.6 : env * (p.playing ? 0.93 : 0.85)

      // draw
      const canvas = canvasRef.current
      const ctx = canvas?.getContext("2d")
      if (ctx) drawSpectrum(ctx, bins, peaks, beatEnvRef.current, p.playing ? sim.time : 0)

      if (ts - sim.lastReadout > 90) {
        sim.lastReadout = ts
        setReadout({
          uBeat: beatEnvRef.current,
          rms,
          low,
          peakBin,
          peakValue,
          beatCount: sim.beatCount,
        })
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    setLabParams("spectrum", {
      simulated: true,
      bins: BINS,
      bpm,
      intensity,
      lowGain,
      playing,
      uBeat: Number(readout.uBeat.toFixed(3)),
      rms: Number(readout.rms.toFixed(3)),
      lowEnergy: Number(readout.low.toFixed(3)),
      peakBin: readout.peakBin,
      beatCount: readout.beatCount,
    })
  }, [bpm, intensity, lowGain, playing, readout])

  const uBeat = readout.uBeat
  const eqBars = Array.from({ length: 14 }, (_, i) => {
    const bin = i < 5 ? i * 2 : i < 10 ? 12 + (i - 5) * 6 : 44 + (i - 10) * 12
    const base = Math.min(1, (binsRef.current[bin] ?? 0) + uBeat * 0.15)
    return base
  })

  return (
    <ExperimentCard
      id="spectrum"
      index="06"
      title="音频频谱实验（音域回响）"
      mono="SPECTRUM / 128 BINS"
      principle="用合成鼓点模拟 128 段频谱：低频能量与 RMS 合成 uBeat 包络，再驱动玻璃的扭曲、涟漪、焦散、扫光与灵动岛的呼吸光点。"
      conclusion="低音落下的那一瞬，uBeat 快攻慢放地抬起，所有律动系数乘以 (1 + uBeat × 0.5…0.8)；没有真实音频时网页壁纸会回落到内置合成谱。"
      dev={{
        formula: [
          "low  = mean(bins[0..8])",
          "rms  = sqrt(mean(bins[0..127]²))",
          "energy = min(1, rms × 2.1 + low × 0.95)          // audioBeat()",
          "uBeat  = energy > env ? env + (energy−env)·0.6     // 快攻",
          "                       : env · 0.93               // 慢放",
          "shader: distortion/ripple/caustic/sweep × (1 + uBeat × 0.5…0.8)",
        ].join("\n"),
        pseudocode: [
          "// 真实链路（host/audio.js + lg-audio.exe）",
          "lg-audio.exe: WASAPI loopback → FFT → 1 行 128 个 0..1 频段值",
          "宿主: SSE /liquid-glass/audio/stream → data: {\"bins\":[...128]}",
          "客户端: postMessage 进沙箱 iframe → wallpaperRegisterAudioListener",
          "降级: 16 ms 轮询 /audio/spectrum → getDisplayMedia",
          "",
          "// 本实验：合成鼓点（kick / snare / hat）+ 旋律波形",
          "beatFloat = t · bpm / 60",
          "kick = exp(−frac(beatFloat)·6.5)",
          "bin[i] = kick·bass(i) + snare·mid(i) + hat·high(i) + melody(i,t)",
        ].join("\n"),
        sources: ["host/audio.js", "client/src/14-audio.js", "tools/audio/lg-audio.cpp", "README.md"],
        notes: [
          "频谱、鼓点与 uBeat 全部由前端合成（Simulated），没有请求麦克风或系统音频。",
          "真实插件中「音域回响」这类网页壁纸需要读取系统声音才会动；被拒绝时页面自动回落到内置合成谱。",
        ],
      }}
      readout={
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="spectrum-readout">
          <StatReadout label="uBeat 包络" value={uBeat.toFixed(2)} hint="0–1 · 快攻慢放" tone="accent" />
          <StatReadout label="RMS 能量" value={readout.rms.toFixed(3)} hint="128 bins 均方根" />
          <StatReadout label="低频能量" value={readout.low.toFixed(2)} hint="bins 0–8 平均" />
          <StatReadout label="峰值频段" value={`#${readout.peakBin}`} hint={`值 ${readout.peakValue.toFixed(2)} · 第 ${readout.beatCount} 拍`} />
        </div>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <div className="overflow-hidden rounded-xl border border-border bg-[#070b11]">
            <canvas
              ref={canvasRef}
              width={CW}
              height={CH}
              data-testid="spectrum-canvas"
              role="img"
              aria-label={`128 段合成音频频谱，当前 uBeat ${uBeat.toFixed(2)}，节奏 ${bpm} BPM，${playing ? "播放中" : "已暂停"}`}
              className="block h-auto w-full"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant={playing ? "outline" : "default"}
              data-testid="spectrum-play"
              aria-pressed={playing}
              onClick={() => setPlaying((v) => !v)}
            >
              {playing ? <Pause /> : <Play />}
              {playing ? "暂停合成" : "开始合成"}
            </Button>
            <span className="font-mono text-[10px] text-muted-foreground">
              SIMULATED · 合成鼓点，不使用麦克风或系统音频
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-secondary/25 p-4">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="spec-bpm" className="text-muted-foreground">节奏 BPM</label>
                <span className="font-mono text-[11px] tabular-nums">{bpm}</span>
              </div>
              <Slider
                id="spec-bpm"
                aria-label="节奏 BPM"
                data-testid="spectrum-bpm"
                min={60}
                max={180}
                step={1}
                value={[bpm]}
                onValueChange={(v) => setBpm(v[0] ?? bpm)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="spec-intensity" className="text-muted-foreground">频谱强度</label>
                <span className="font-mono text-[11px] tabular-nums">{intensity.toFixed(2)}</span>
              </div>
              <Slider
                id="spec-intensity"
                aria-label="频谱强度"
                data-testid="spectrum-intensity"
                min={0.2}
                max={1.4}
                step={0.05}
                value={[intensity]}
                onValueChange={(v) => setIntensity(v[0] ?? intensity)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="spec-low" className="text-muted-foreground">低音增益</label>
                <span className="font-mono text-[11px] tabular-nums">{lowGain.toFixed(2)}</span>
              </div>
              <Slider
                id="spec-low"
                aria-label="低音增益"
                data-testid="spectrum-low"
                min={0.2}
                max={1.6}
                step={0.05}
                value={[lowGain]}
                onValueChange={(v) => setLowGain(v[0] ?? lowGain)}
              />
            </div>
          </div>

          {/* driven visuals */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div
              data-testid="spectrum-glass-preview"
              className="relative flex h-[130px] flex-col justify-end overflow-hidden rounded-xl border border-border p-3"
              style={{
                background: `radial-gradient(120% 90% at 20% 0%, rgba(34,211,238,${0.16 + uBeat * 0.3}) 0%, transparent 60%), linear-gradient(140deg, #0b1220, #0e3a4a)`,
              }}
            >
              <div
                className="pointer-events-none absolute inset-2 rounded-lg border border-white/20"
                style={{
                  background: `linear-gradient(160deg, rgba(255,255,255,${0.12 + uBeat * 0.18}), rgba(255,255,255,0.02))`,
                  boxShadow: `inset 0 0 ${12 + uBeat * 28}px rgba(34,211,238,${0.12 + uBeat * 0.35}), 0 0 ${8 + uBeat * 24}px rgba(34,211,238,${0.08 + uBeat * 0.3})`,
                  transform: `translateY(${-uBeat * 3}px) scale(${1 + uBeat * 0.012})`,
                  transition: "transform 90ms linear, box-shadow 90ms linear",
                }}
              />
              <span className="relative font-mono text-[10px] tracking-[0.12em] text-white/70 uppercase">
                玻璃律动 · uBeat 驱动
              </span>
              <div className="relative mt-2 flex h-8 items-end gap-1" aria-hidden="true">
                {eqBars.slice(0, 10).map((v, i) => (
                  <span
                    key={i}
                    className="flex-1 rounded-t-sm bg-cyan-300/80"
                    style={{ height: `${18 + v * 70}%`, transition: "height 90ms linear" }}
                  />
                ))}
              </div>
            </div>

            <div
              data-testid="spectrum-island-preview"
              className="flex h-[130px] flex-col items-center justify-between rounded-xl border border-border bg-[#0b0f14] p-3"
              style={{
                background: `radial-gradient(100% 80% at 50% 0%, rgba(10,132,255,${0.1 + uBeat * 0.25}) 0%, transparent 65%), #0b0f14`,
              }}
            >
              <div className="mt-3 flex items-center gap-2.5 rounded-full border border-white/15 bg-[#191919] px-4 py-2 shadow-lg">
                <span
                  className="inline-block size-2 rounded-full bg-[#0a84ff]"
                  style={{
                    transform: `scale(${1 + uBeat * 0.55})`,
                    boxShadow: `0 0 ${4 + uBeat * 16}px rgba(10,132,255,${0.5 + uBeat * 0.5})`,
                    transition: "transform 90ms linear, box-shadow 90ms linear",
                  }}
                  aria-hidden="true"
                />
                <span className="text-xs font-medium text-white">
                  {uBeat > 0.55 ? "低音落下" : "呼吸光点"}
                </span>
                <span className="h-3 w-px bg-white/20" />
                <span className="font-mono text-[10px] text-white/65 tabular-nums">{uBeat.toFixed(2)}</span>
              </div>
              <span className="font-mono text-[10px] tracking-[0.12em] text-white/50 uppercase">
                灵动岛呼吸 · 音域回响
              </span>
            </div>
          </div>
        </div>
      </div>
    </ExperimentCard>
  )
}
