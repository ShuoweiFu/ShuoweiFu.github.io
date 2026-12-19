/**
 * Liquid-glass simulation engine.
 *
 * The WebGL path is a thin standalone wrapper around the REAL DSH-Theme-Engine
 * renderer:
 *   - shaders: VERTEX_SHADER / FRAGMENT_SHADER / BLUR_FRAGMENT_SHADER are copied
 *     verbatim from client/src/08-shaders.js (see plugin-code.generated.ts);
 *   - blur prepass: one-shot 13-tap Poisson ping-pong (renderBlur) copied from
 *     client/src/10-webgl.js;
 *   - main pass uniforms, dynamic-resolution ladder SCALES, adaptive rule
 *     (34 ms / 21.6 ms thresholds, 10 slow / 300 fast ticks), 1.5 s idle arm at
 *     flow ≤ 0.02 and the 1.5 DPR cap are copied from client/src/10-webgl.js
 *     and client/src/01-bootstrap.js.
 *
 * The only added "interface" is the presentation pass: the plugin shader is
 * rendered into an FBO and masked onto the draggable pane, while the wallpaper
 * outside the pane stays sharp. A Canvas2D fallback keeps the controls usable
 * when WebGL is unavailable or the L5 escape hatch fires.
 */
import {
  BLUR_FRAGMENT_SHADER,
  FRAGMENT_SHADER,
  VERTEX_SHADER,
  decideInk as pluginDecideInk,
} from "./plugin-code.generated"
import {
  DPR_CAP,
  PRESETS,
  SCALES,
  effectivePreset,
  measureInk,
  probeHardware,
  relativeLum,
} from "./plugin-port"
import {
  DEFAULT_SIM_PARAMS,
  type GuardEvent,
  type InkSample,
  type PanelRect,
  type SimEngine,
  type SimEngineCallbacks,
  type SimParams,
  type SimStats,
  type WallpaperSource,
} from "./sim-types"

/** Interface-only vertex shader for the presentation pass (attribute + varying). */
const PRESENT_VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
	vUv = aPos * 0.5 + 0.5;
	gl_Position = vec4(aPos, 0.0, 1.0);
}
`

/**
 * Presentation pass — the glue between the plugin renderer and this webpage:
 * inside the rounded pane it shows the plugin FRAGMENT_SHADER output, outside
 * it shows the unprocessed wallpaper (cover fit, same mapping as the plugin's
 * uFit = cover branch).
 */
const PRESENT_FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uGlass;
uniform sampler2D uSharp;
uniform vec2 uRes;
uniform float uScale;
uniform vec4 uRect;
uniform float uRadius;
uniform vec2 uScreen;
uniform vec2 uTexRes;
void main() {
	vec2 fc = gl_FragCoord.xy;
	vec2 cssP = vec2(fc.x, uRes.y - fc.y) / uScale;
	vec2 center = uRect.xy + uRect.zw * 0.5;
	vec2 hs = max(uRect.zw * 0.5, vec2(1.0));
	float r = min(uRadius, min(hs.x, hs.y));
	vec2 q = abs(cssP - center) - hs + r;
	float sdf = min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;

	vec2 screenUv = cssP / uScreen;
	vec2 screenDev = uScreen;
	vec2 fitScale = screenDev / (uTexRes * max(screenDev.x / uTexRes.x, screenDev.y / uTexRes.y));
	vec2 uv = (screenUv - 0.5) * fitScale + 0.5;
	vec3 sharp = texture2D(uSharp, clamp(uv, 0.002, 0.998)).rgb;
	vec3 glass = texture2D(uGlass, fc / uRes).rgb;

	float px = 1.0 / uScale;
	float inside = 1.0 - smoothstep(-px * 1.25, px * 0.55, sdf);
	vec3 col = mix(sharp, glass, inside);

	float shadow = (1.0 - smoothstep(0.0, 30.0, max(sdf, 0.0))) * step(0.0, sdf);
	col *= 1.0 - shadow * 0.32;

	float rim = 1.0 - smoothstep(0.0, px * 1.4, abs(sdf + px * 0.2));
	col = mix(col, vec3(1.0), rim * 0.14);
	gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`

const TIMEOUT_IDLE_MS = 1500

interface Target {
  tex: WebGLTexture
  fbo: WebGLFramebuffer
  width: number
  height: number
}

interface MainUniforms {
  res: WebGLUniformLocation | null
  jitter: WebGLUniformLocation | null
  screen: WebGLUniformLocation | null
  win: WebGLUniformLocation | null
  scale: WebGLUniformLocation | null
  dpr: WebGLUniformLocation | null
  texRes: WebGLUniformLocation | null
  tex: WebGLUniformLocation | null
  prev: WebGLUniformLocation | null
  blend: WebGLUniformLocation | null
  time: WebGLUniformLocation | null
  sat: WebGLUniformLocation | null
  dim: WebGLUniformLocation | null
  flow: WebGLUniformLocation | null
  beat: WebGLUniformLocation | null
  ripple: WebGLUniformLocation | null
  mouse: WebGLUniformLocation | null
  fit: WebGLUniformLocation | null
  pan: WebGLUniformLocation | null
  flip: WebGLUniformLocation | null
}

interface BlurUniforms {
  tex: WebGLUniformLocation | null
  texel: WebGLUniformLocation | null
  radius: WebGLUniformLocation | null
}

interface PresentUniforms {
  uGlass: WebGLUniformLocation | null
  uSharp: WebGLUniformLocation | null
  uRes: WebGLUniformLocation | null
  uScale: WebGLUniformLocation | null
  uRect: WebGLUniformLocation | null
  uRadius: WebGLUniformLocation | null
  uScreen: WebGLUniformLocation | null
  uTexRes: WebGLUniformLocation | null
}

class WebGLPluginEngine implements SimEngine {
  readonly kind = "webgl" as const

  private canvas: HTMLCanvasElement
  private gl: WebGLRenderingContext
  private cb: SimEngineCallbacks

  private program: WebGLProgram
  private blurProgram: WebGLProgram
  private presentProgram: WebGLProgram
  private buffer: WebGLBuffer
  private aMainPos: number
  private aBlurPos: number
  private aPresentPos: number
  private mainU: MainUniforms
  private blurU: BlurUniforms
  private presentU: PresentUniforms

  private texture: { handle: WebGLTexture; width: number; height: number } | null = null
  private blurTarget: Target | null = null
  private blurTargetB: Target | null = null
  private glassTarget: Target | null = null
  private blurPasses = 0
  private blurRadius = 0

  private params: SimParams = { ...DEFAULT_SIM_PARAMS }
  private panel: PanelRect = { x: 0, y: 0, w: 100, h: 100 }
  private mouseCss = { x: 0, y: 0 }
  private lastMouseAt = 0

  private cssW = 0
  private cssH = 0
  private scaleIndex = 1
  private slowTicks = 0
  private fastTicks = 0

  private raf = 0
  private running = false
  private disposed = false
  private contextLost = false
  private visible = true
  private dirty = true
  private idle = false
  private idleTimer = 0
  private lastRenderAt = 0
  private lastTickAt = 0
  private lastStatsAt = 0
  private lastInkAt = 0
  private lastStageAt = 0
  private startedAt = performance.now()
  private clockStart = performance.now()
  private simTime = 0
  private perf = {
    targetFps: 30,
    autoScale: true,
    paused: false,
    frames: 0,
    ms: 0,
    frameGap: 0,
  }
  private frameStamps: number[] = []
  private history: number[] = []
  private stages = { capture: 0, upload: 0, shader: 0, composite: 0, present: 0 }
  private lastUploadMs = 0
  private justUploadedUntil = 0
  private readBuf = new Uint8Array(16 * 16 * 4)

  private contentLum = 0.5
  private autoInk: "dark" | "light" = "light"
  private veilEffective = 0.34
  private announced = false

  private resizeObserver: ResizeObserver | null = null
  private intersectionObserver: IntersectionObserver | null = null

  constructor(canvas: HTMLCanvasElement, cb: SimEngineCallbacks, powerPreference: WebGLPowerPreference) {
    const gl = canvas.getContext("webgl", {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      // Same flag as the plugin: a frozen/paused WebGL canvas keeps its frame.
      preserveDrawingBuffer: true,
      powerPreference,
    }) as WebGLRenderingContext | null
    if (!gl) throw new Error("webgl unavailable")
    this.canvas = canvas
    this.gl = gl
    this.cb = cb

    this.program = this.link(VERTEX_SHADER, FRAGMENT_SHADER)
    this.blurProgram = this.link(VERTEX_SHADER, BLUR_FRAGMENT_SHADER)
    this.presentProgram = this.link(PRESENT_VERT, PRESENT_FRAG)

    const buffer = gl.createBuffer()
    if (!buffer) throw new Error("unable to create buffer")
    this.buffer = buffer
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)

    this.aMainPos = gl.getAttribLocation(this.program, "aPos")
    this.aBlurPos = gl.getAttribLocation(this.blurProgram, "aPos")
    this.aPresentPos = gl.getAttribLocation(this.presentProgram, "aPos")

    const loc = (program: WebGLProgram, name: string) => gl.getUniformLocation(program, name)
    this.mainU = {
      res: loc(this.program, "uRes"),
      jitter: loc(this.program, "uJitter"),
      screen: loc(this.program, "uScreen"),
      win: loc(this.program, "uWin"),
      scale: loc(this.program, "uScale"),
      dpr: loc(this.program, "uDpr"),
      texRes: loc(this.program, "uTexRes"),
      tex: loc(this.program, "uTex"),
      prev: loc(this.program, "uPrev"),
      blend: loc(this.program, "uBlend"),
      time: loc(this.program, "uTime"),
      sat: loc(this.program, "uSat"),
      dim: loc(this.program, "uDim"),
      flow: loc(this.program, "uFlow"),
      beat: loc(this.program, "uBeat"),
      ripple: loc(this.program, "uRipple"),
      mouse: loc(this.program, "uMouse"),
      fit: loc(this.program, "uFit"),
      pan: loc(this.program, "uPan"),
      flip: loc(this.program, "uFlip"),
    }
    this.blurU = {
      tex: loc(this.blurProgram, "uTex"),
      texel: loc(this.blurProgram, "uTexel"),
      radius: loc(this.blurProgram, "uRadius"),
    }
    this.presentU = {
      uGlass: loc(this.presentProgram, "uGlass"),
      uSharp: loc(this.presentProgram, "uSharp"),
      uRes: loc(this.presentProgram, "uRes"),
      uScale: loc(this.presentProgram, "uScale"),
      uRect: loc(this.presentProgram, "uRect"),
      uRadius: loc(this.presentProgram, "uRadius"),
      uScreen: loc(this.presentProgram, "uScreen"),
      uTexRes: loc(this.presentProgram, "uTexRes"),
    }

    this.resize()
    this.resizeObserver = new ResizeObserver(() => {
      this.resize()
      this.invalidate()
    })
    this.resizeObserver.observe(canvas)
    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        const next = entries[0]?.isIntersecting ?? true
        if (next !== this.visible) {
          this.visible = next
          if (next) {
            this.lastTickAt = 0
            this.lastRenderAt = 0
          }
          this.emit({
            layer: "L1",
            tone: "info",
            level: this.scaleIndex,
            text: next ? "画布回到视口 → 恢复渲染" : "画布离开视口 → 暂停渲染循环",
          })
        }
      },
      { threshold: 0.02 },
    )
    this.intersectionObserver.observe(canvas)
    window.addEventListener("resize", this.onWindowResize)
    document.addEventListener("visibilitychange", this.onVisibility)
    canvas.addEventListener("webglcontextlost", this.onContextLost)

    this.running = true
    this.schedule()
  }

  // ───────────────────────── helpers ─────────────────────────

  private link(vs: string, fs: string): WebGLProgram {
    const gl = this.gl
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)
      if (!shader) throw new Error("unable to create shader")
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const info = gl.getShaderInfoLog(shader)
        gl.deleteShader(shader)
        throw new Error(`liquid-glass shader: ${info}`)
      }
      return shader
    }
    const program = gl.createProgram()
    if (!program) throw new Error("unable to create program")
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vs))
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fs))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`liquid-glass link: ${gl.getProgramInfoLog(program)}`)
    }
    return program
  }

  private bindProgram(program: WebGLProgram, aPos: number) {
    const gl = this.gl
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.enableVertexAttribArray(aPos)
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)
  }

  private emit(event: Omit<GuardEvent, "t">) {
    this.cb.onGuard({ ...event, t: (performance.now() - this.startedAt) / 1000 })
  }

  private freeTarget(target: Target | null): Target | null {
    if (!target) return null
    const gl = this.gl
    gl.deleteFramebuffer(target.fbo)
    gl.deleteTexture(target.tex)
    return null
  }

  private makeTarget(current: Target | null, width: number, height: number): Target {
    if (current && current.width === width && current.height === height) return current
    const gl = this.gl
    if (current) {
      gl.deleteFramebuffer(current.fbo)
      gl.deleteTexture(current.tex)
    }
    const tex = gl.createTexture() as WebGLTexture
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    const fbo = gl.createFramebuffer() as WebGLFramebuffer
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { tex, fbo, width, height }
  }

  // ───────────────────────── public API ─────────────────────────

  setParams(next: SimParams) {
    const prev = this.params
    this.params = { ...next }
    const now = performance.now()

    if (!this.announced) {
      this.announced = true
      const hw = probeHardware()
      const eff = effectivePreset(next.preset, hw.tier)
      const def = PRESETS[eff]
      this.emit({
        layer: "INFO",
        tone: "info",
        level: this.scaleIndex,
        text: `模拟引擎启动：WebGL · 着色器直接来自 client/src/08-shaders.js · 显卡探测「${hw.renderer || "未知"}」→ ${def.label}（${def.fps ? `${def.fps} fps` : "无限制"}${def.autoScale ? " · 动态分辨率开" : " · 动态分辨率关"}）`,
      })
    }

    const presetChanged = prev.preset !== next.preset
    const fpsChanged = prev.fps !== next.fps
    const autoScaleChanged = prev.autoScale !== next.autoScale

    if (presetChanged) {
      const hw = probeHardware()
      const eff = effectivePreset(next.preset, hw.tier)
      const def = PRESETS[eff]
      this.emit({
        layer: "L2",
        tone: "info",
        level: this.scaleIndex,
        text: `智能预设 → ${def.label}：${def.note}`,
      })
      this.scaleIndex = next.autoScale ? 1 : 0
      this.slowTicks = 0
      this.fastTicks = 0
      this.resize()
    }
    if (fpsChanged) {
      this.perf.targetFps = Math.max(0, next.fps)
      this.lastRenderAt = 0
      this.emit({
        layer: "L2",
        tone: "info",
        level: this.scaleIndex,
        text: `最大帧率 → ${next.fps === 0 ? "无限制" : `${next.fps} fps`}`,
      })
    }
    if (autoScaleChanged) {
      this.perf.autoScale = next.autoScale
      this.slowTicks = 0
      this.fastTicks = 0
      if (!next.autoScale) {
        this.emit({
          layer: "L3",
          tone: "info",
          level: 0,
          text: `关闭自动降分辨率 → 渲染缩放固定 1.00`,
        })
        this.setScale(0, "")
      } else {
        this.emit({
          layer: "L3",
          tone: "info",
          level: this.scaleIndex,
          text: `开启自动降分辨率（连续 10 个慢帧降一档，连续 300 个流畅帧升一档）`,
        })
      }
    }
    if (prev.blur !== next.blur) {
      const t0 = now
      this.renderBlur()
      this.lastUploadMs = performance.now() - t0
      this.justUploadedUntil = performance.now() + 600
    }
    if (prev.tint !== next.tint || prev.veil !== next.veil || prev.glassTone !== next.glassTone) {
      this.updateInkDecision()
    }
    if (prev.paused !== next.paused) {
      this.perf.paused = next.paused
      if (next.paused) {
        this.emit({ layer: "L4", tone: "info", level: this.scaleIndex, text: "用户暂停 → 停止渲染（保留最后一帧）" })
        this.stopFrames()
      } else {
        this.emit({ layer: "L4", tone: "info", level: this.scaleIndex, text: "恢复渲染" })
        this.lastRenderAt = 0
        this.lastTickAt = 0
        this.idle = false
        this.schedule(true)
      }
    }
    if (prev.animated !== next.animated) {
      this.emit({
        layer: "L4",
        tone: "info",
        level: this.scaleIndex,
        text: next.animated ? "切换为动画 → 着色器时间继续流动" : "切换为静止 → 冻结时间，仅交互时重绘",
      })
    }
    if (next.flow <= 0.02 && prev.flow > 0.02) {
      this.armIdle()
    } else if (next.flow > 0.02 && this.idle) {
      this.wake()
    } else if (next.flow > 0.02) {
      window.clearTimeout(this.idleTimer)
    }

    this.invalidate()
  }

  setPanel(rect: PanelRect) {
    this.panel = { ...rect }
    this.invalidate()
  }

  setPointer(x: number, y: number, active: boolean) {
    this.mouseCss.x = x
    this.mouseCss.y = y
    if (!active) return
    this.lastMouseAt = performance.now()
    this.dirty = true
    if (this.params.paused) {
      this.render(performance.now(), false)
      return
    }
    if (this.idle) {
      this.wake()
    } else if (this.params.flow <= 0.02) {
      this.armIdle()
    }
  }

  setWallpaper(next: WallpaperSource) {
    if (!next || !next.width || !next.height) return
    const gl = this.gl
    const t0 = performance.now()
    const sample = measureInk(next.source, 24)
    if (sample) this.contentLum = sample.content
    const handle = gl.createTexture()
    if (!handle) return
    gl.bindTexture(gl.TEXTURE_2D, handle)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, next.source)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    if (this.texture) gl.deleteTexture(this.texture.handle)
    this.texture = { handle, width: next.width, height: next.height }
    this.updateInkDecision()
    this.renderBlur()
    this.lastUploadMs = performance.now() - t0
    this.justUploadedUntil = performance.now() + 800
    this.lastRenderAt = 0
    this.invalidate()
  }

  wake() {
    if (!this.running || this.contextLost || this.disposed) return
    const wasIdle = this.idle
    this.idle = false
    this.resize()
    this.lastRenderAt = 0
    if (wasIdle) {
      this.emit({ layer: "L4", tone: "info", level: this.scaleIndex, text: "交互唤醒 → 恢复渲染" })
    }
    this.schedule(true)
    if (this.params.flow <= 0.02 && !this.params.paused) this.armIdle()
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.running = false
    this.stopFrames()
    window.clearTimeout(this.idleTimer)
    this.resizeObserver?.disconnect()
    this.intersectionObserver?.disconnect()
    window.removeEventListener("resize", this.onWindowResize)
    document.removeEventListener("visibilitychange", this.onVisibility)
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost)
    if (this.contextLost) return
    const gl = this.gl
    try {
      this.blurTarget = this.freeTarget(this.blurTarget)
      this.blurTargetB = this.freeTarget(this.blurTargetB)
      this.glassTarget = this.freeTarget(this.glassTarget)
      if (this.texture) gl.deleteTexture(this.texture.handle)
      gl.deleteProgram(this.program)
      gl.deleteProgram(this.blurProgram)
      gl.deleteProgram(this.presentProgram)
      gl.deleteBuffer(this.buffer)
    } catch {
      /* context already gone */
    }
  }

  // ───────────────────────── internals ─────────────────────────

  private updateInkDecision() {
    const darkTheme = this.params.glassTone === "dark"
    // decideInk(contentLum, tint, veil, darkTheme) from client/src/05-ink.js
    const decision = pluginDecideInk(this.contentLum, this.params.tint, this.params.veil, darkTheme)
    this.autoInk = decision.ink === "dark" ? "dark" : "light"
    this.veilEffective = Math.min(1, Math.max(0, Number(decision.veil) || this.params.veil))
  }

  private onWindowResize = () => {
    this.resize()
    this.invalidate()
  }

  private onVisibility = () => {
    if (document.hidden) {
      this.emit({ layer: "L1", tone: "info", level: this.scaleIndex, text: "页面隐藏 → 生命周期熔断，停止 rAF 渲染" })
    } else {
      this.lastTickAt = 0
      this.lastRenderAt = 0
      this.emit({ layer: "L1", tone: "info", level: this.scaleIndex, text: "页面恢复 → 继续渲染" })
      this.schedule(true)
    }
  }

  private onContextLost = (event: Event) => {
    event.preventDefault()
    if (this.contextLost) return
    this.contextLost = true
    this.stopFrames()
    this.emit({
      layer: "L5",
      tone: "warn",
      level: this.scaleIndex,
      text: "webglcontextlost → 冻结 GPU，切换到静态 Canvas2D 遮罩（模拟逃生舱）",
    })
    this.cb.onContextLost?.()
  }

  /** Same sizing rule as client/src/10-webgl.js resize(): dpr (≤ DPR_CAP) × SCALES[scaleIndex]. */
  private resize() {
    const rect = this.canvas.getBoundingClientRect()
    const cssW = Math.max(1, rect.width || this.canvas.clientWidth || 640)
    const cssH = Math.max(1, rect.height || this.canvas.clientHeight || 360)
    this.cssW = cssW
    this.cssH = cssH
    const dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1)
    const ratio = dpr * SCALES[this.scaleIndex]
    const width = Math.max(1, Math.round(cssW * ratio))
    const height = Math.max(1, Math.round(cssH * ratio))
    if (this.canvas.width !== width) this.canvas.width = width
    if (this.canvas.height !== height) this.canvas.height = height
    this.gl.viewport(0, 0, width, height)
  }

  /**
   * One-shot 13-tap Poisson blur prepass copied from renderBlur() in
   * client/src/10-webgl.js: full texture resolution, 1–4 ping-pong passes.
   */
  private renderBlur() {
    const gl = this.gl
    if (!this.texture) return
    const p = this.params
    if (p.blur <= 0.5) {
      this.blurTarget = this.freeTarget(this.blurTarget)
      this.blurTargetB = this.freeTarget(this.blurTargetB)
      this.blurPasses = 0
      this.blurRadius = 0
      return
    }
    const width = this.texture.width
    const height = this.texture.height
    const pixelScale = width / Math.max(1, this.cssW || width)
    const targetRadius = Math.min(36, Math.max(1.2, p.blur * pixelScale * 0.9))
    const passes = Math.max(1, Math.min(4, Math.ceil(targetRadius / 9)))
    const radius = Math.max(1.2, Math.min(10, targetRadius / passes))
    this.blurPasses = passes
    this.blurRadius = radius
    this.blurTarget = this.makeTarget(this.blurTarget, width, height)
    this.blurTargetB =
      passes > 1 ? this.makeTarget(this.blurTargetB, width, height) : this.freeTarget(this.blurTargetB)
    gl.useProgram(this.blurProgram)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.enableVertexAttribArray(this.aBlurPos)
    gl.vertexAttribPointer(this.aBlurPos, 2, gl.FLOAT, false, 0, 0)
    gl.uniform1i(this.blurU.tex, 0)
    gl.uniform2f(this.blurU.texel, 1 / width, 1 / height)
    gl.uniform1f(this.blurU.radius, radius)
    let source: WebGLTexture = this.texture.handle
    let finalIsB = false
    for (let pass = 0; pass < passes; pass++) {
      const dest = pass % 2 === 0 ? this.blurTarget : this.blurTargetB!
      gl.bindFramebuffer(gl.FRAMEBUFFER, dest.fbo)
      gl.viewport(0, 0, width, height)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, source)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      source = dest.tex
      finalIsB = pass % 2 === 1
    }
    // The main pass always samples blurTarget: swap the pair when the final pass landed in B.
    if (finalIsB) {
      const swap = this.blurTarget
      this.blurTarget = this.blurTargetB
      this.blurTargetB = swap
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  /** Layer 4: flow ≤ 0.02 → suspend after 1.5 s (client/src/10-webgl.js armIdle). */
  private armIdle() {
    window.clearTimeout(this.idleTimer)
    if (!this.running || this.params.paused) return
    if (this.params.flow > 0.02) return
    this.idleTimer = window.setTimeout(() => {
      if (!this.running || this.params.paused) return
      if (this.params.flow > 0.02) return
      this.idle = true
      this.emit({
        layer: "L4",
        tone: "info",
        level: this.scaleIndex,
        text: "液态流动 ≤ 0.02 → 1.5 s 后按需挂起（停止渲染循环；交互立即唤醒）",
      })
      this.stopFrames()
    }, TIMEOUT_IDLE_MS)
  }

  /** Dynamic resolution adaptation copied from adapt(gap) in client/src/10-webgl.js. */
  private adapt(gap: number) {
    if (!this.perf.autoScale) return
    if (!document.hasFocus() || document.visibilityState !== "visible") return
    if (gap > 1000) return
    const target = 1000 / 60
    if (gap > Math.max(34, target * 1.6)) {
      this.slowTicks += 1
      this.fastTicks = 0
    } else if (gap < target * 1.35) {
      this.fastTicks += 1
      this.slowTicks = 0
    } else {
      this.slowTicks = 0
      this.fastTicks = 0
    }
    if (this.slowTicks >= 10) {
      this.setScale(this.scaleIndex + 1, `连续 10 个慢帧（rAF gap ${gap.toFixed(1)} ms > 34 ms）`)
      this.slowTicks = 0
    } else if (this.fastTicks >= 300) {
      this.setScale(this.scaleIndex - 1, "连续 300 个流畅帧（rAF gap < 21.6 ms）")
      this.fastTicks = 0
    }
  }

  private setScale(next: number, reason: string) {
    const index = Math.max(0, Math.min(SCALES.length - 1, next))
    if (index === this.scaleIndex) return
    const prevScale = SCALES[this.scaleIndex]
    this.scaleIndex = index
    const nextScale = SCALES[index]
    if (reason) {
      this.emit({
        layer: "L3",
        tone: nextScale < prevScale ? "down" : "up",
        level: index,
        text: `动态分辨率：渲染缩放 ${prevScale.toFixed(2)} → ${nextScale.toFixed(2)}（${reason}）`,
      })
    }
    this.resize()
    this.lastRenderAt = 0
    this.invalidate()
  }

  private invalidate() {
    if (this.disposed || this.contextLost) return
    this.dirty = true
    if (this.params.paused) {
      this.render(performance.now(), false)
      return
    }
    if (this.idle) this.wake()
    else this.schedule(true)
  }

  private schedule(force = false) {
    if (!this.running || this.idle || this.contextLost || this.disposed) return
    if (this.params.paused) return
    if (this.raf && !force) return
    if (this.raf) cancelAnimationFrame(this.raf)
    this.raf = requestAnimationFrame(this.tick)
  }

  private stopFrames() {
    if (this.raf) cancelAnimationFrame(this.raf)
    this.raf = 0
    this.lastTickAt = 0
  }

  run(now: number, advanceTime: boolean) {
    const gl = this.gl
    if (!this.texture) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, this.canvas.width, this.canvas.height)
      gl.clearColor(0.03, 0.05, 0.08, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      return
    }
    const p = this.params
    const W = this.canvas.width
    const H = this.canvas.height
    const t0 = performance.now()
    if (advanceTime) this.simTime = (now - this.clockStart) / 1000

    // 1) the plugin's FRAGMENT_SHADER → offscreen glass target (full backing size)
    this.glassTarget = this.makeTarget(this.glassTarget, W, H)
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.glassTarget.fbo)
    gl.viewport(0, 0, W, H)
    this.bindProgram(this.program, this.aMainPos)
    const u = this.mainU
    gl.uniform2f(u.res, W, H)
    gl.uniform2f(u.jitter, 0, 0)
    gl.uniform1f(u.scale, W / this.cssW)
    gl.uniform1f(u.time, this.simTime)
    gl.uniform1f(u.sat, p.saturation)
    gl.uniform1f(u.dim, p.dim)
    gl.uniform1f(u.flow, p.flow)
    gl.uniform1f(u.fit, 0)
    gl.uniform2f(u.pan, 0.5, 0.5)
    gl.uniform2f(u.flip, 0, 0)
    gl.uniform1f(u.beat, 0)
    gl.uniform1f(u.ripple, performance.now() - this.lastMouseAt < 2500 ? 1 : 0)
    gl.uniform2f(u.screen, this.cssW, this.cssH)
    gl.uniform2f(u.win, 0, 0)
    gl.uniform1f(u.dpr, 1)
    gl.uniform2f(u.mouse, this.mouseCss.x / this.cssW, this.mouseCss.y / this.cssH)
    const sourceTex = this.blurTarget ? this.blurTarget.tex : this.texture.handle
    const texW = this.blurTarget ? this.blurTarget.width : this.texture.width
    const texH = this.blurTarget ? this.blurTarget.height : this.texture.height
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, sourceTex)
    gl.uniform1i(u.tex, 0)
    gl.uniform2f(u.texRes, texW, texH)
    gl.uniform1f(u.blend, 1)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, sourceTex)
    gl.uniform1i(u.prev, 1)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    // 2) presentation pass → canvas (glass inside the pane, sharp wallpaper around it)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, W, H)
    this.bindProgram(this.presentProgram, this.aPresentPos)
    const pu = this.presentU
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.glassTarget.tex)
    gl.uniform1i(pu.uGlass, 0)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.texture.handle)
    gl.uniform1i(pu.uSharp, 1)
    gl.uniform2f(pu.uRes, W, H)
    gl.uniform1f(pu.uScale, W / this.cssW)
    gl.uniform4f(pu.uRect, this.panel.x, this.panel.y, this.panel.w, this.panel.h)
    gl.uniform1f(pu.uRadius, 22)
    gl.uniform2f(pu.uScreen, this.cssW, this.cssH)
    gl.uniform2f(pu.uTexRes, this.texture.width, this.texture.height)
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    const cost = performance.now() - t0
    this.dirty = false
    if (cost >= 0 && cost < 500) {
      this.perf.ms = this.perf.ms ? this.perf.ms * 0.85 + cost * 0.15 : cost
    }
    this.perf.frames += 1

    const nowMs = performance.now()
    if (nowMs - this.lastInkAt > 420) {
      this.lastInkAt = nowMs
      this.sampleInk()
    }
    if (nowMs - this.lastStageAt > 250) {
      this.lastStageAt = nowMs
      this.updateStages()
    }
  }

  /** Compatibility wrapper used by plug-side callers. */
  private render(now: number, advanceTime = true) {
    this.run(now, advanceTime)
  }

  private updateStages() {
    const p = this.params
    const work = Math.max(this.perf.ms, 0.2)
    const uploading = performance.now() < this.justUploadedUntil
    const capture = 0.28 + 0.12 * Math.sin(this.simTime * 1.3) // simulated host-side capture/probe
    const upload = uploading ? Math.max(0.3, this.lastUploadMs) : 0.05
    const shader = work * 0.72
    const composite = work * 0.24
    const present = work * 0.04
    this.stages = {
      capture: p.flow > 0.02 ? capture : 0.05,
      upload,
      shader,
      composite,
      present,
    }
  }

  /** Contrast readout from the pixels that are really on screen inside the pane. */
  private sampleInk() {
    const gl = this.gl
    const rect = this.panel
    if (!this.texture || rect.w < 8 || rect.h < 8) return
    const k = this.canvas.width / this.cssW
    const size = 16
    const cx = (rect.x + rect.w * 0.5) * k
    const cyTop = (rect.y + rect.h * 0.42) * k
    const x0 = Math.max(0, Math.min(this.canvas.width - size, Math.round(cx - size / 2)))
    const y0 = Math.max(0, Math.min(this.canvas.height - size, Math.round(this.canvas.height - cyTop - size / 2)))
    try {
      gl.readPixels(x0, y0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, this.readBuf)
    } catch {
      return
    }
    let sum = 0
    for (let i = 0; i < size * size; i++) {
      const o = i * 4
      sum += relativeLum(this.readBuf[o], this.readBuf[o + 1], this.readBuf[o + 2])
    }
    const luminance = sum / (size * size)
    const blackLum = relativeLum(12, 14, 20)
    const whiteLum = relativeLum(246, 248, 252)
    const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    const withBlack = contrast(luminance, blackLum)
    const withWhite = contrast(luminance, whiteLum)
    const ink: "dark" | "light" = this.params.inkLock === "auto" ? this.autoInk : this.params.inkLock
    const sample: InkSample = {
      luminance,
      ink,
      ratio: ink === "dark" ? withBlack : withWhite,
      withBlack,
      withWhite,
      autoInk: this.autoInk,
      contentLuminance: this.contentLum,
      veilUser: this.params.veil,
      veilEffective: this.veilEffective,
      at: performance.now(),
    }
    this.cb.onInk(sample)
  }

  private emitStats(now: number) {
    const stamps = this.frameStamps
    while (stamps.length && now - stamps[0] > 1000) stamps.shift()
    const p = this.params
    const stats: SimStats = {
      kind: "webgl",
      fps: stamps.length,
      frameMs: this.perf.frameGap,
      workMs: this.perf.ms,
      renderWidth: this.canvas.width,
      renderHeight: this.canvas.height,
      canvasWidth: this.canvas.width,
      canvasHeight: this.canvas.height,
      frames: this.perf.frames,
      scale: SCALES[this.scaleIndex],
      scaleIndex: this.scaleIndex,
      autoScale: p.autoScale,
      blurPasses: this.blurPasses,
      blurRadius: this.blurRadius,
      stages: { ...this.stages },
      animating: p.animated && !p.paused,
      idle: this.idle,
      history: this.history.slice(-48),
    }
    this.cb.onStats(stats)
  }

  private tick = (now: number) => {
    this.raf = 0
    if (!this.running || this.contextLost || this.disposed) return
    if (this.params.paused || this.idle) return
    const gap = this.lastTickAt ? now - this.lastTickAt : 16.7
    this.lastTickAt = now
    const interval = this.perf.targetFps > 0 ? 1000 / this.perf.targetFps : 0
    const due = !interval || now - this.lastRenderAt >= interval - 0.5
    if (due) {
      if (this.visible && !document.hidden && (this.params.animated || this.dirty)) {
        const animating = this.params.animated
        this.run(now, animating)
        this.lastRenderAt = now
        this.adapt(gap)
        this.frameStamps.push(now)
      }
      if (gap > 0 && gap < 500) {
        this.perf.frameGap = this.perf.frameGap ? this.perf.frameGap * 0.85 + gap * 0.15 : gap
        this.history.push(gap)
        if (this.history.length > 48) this.history.shift()
      }
    }
    if (now - this.lastStatsAt > 200) {
      this.lastStatsAt = now
      this.emitStats(now)
    }
    this.schedule()
  }
}

/* ───────────────────────── Canvas2D fallback ───────────────────────── */

class Canvas2DPluginEngine implements SimEngine {
  readonly kind = "canvas2d" as const
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private cb: SimEngineCallbacks
  private params: SimParams = { ...DEFAULT_SIM_PARAMS }
  private panel: PanelRect = { x: 0, y: 0, w: 100, h: 100 }
  private source: HTMLCanvasElement | null = null
  private cssW = 1
  private cssH = 1
  private raf = 0
  private disposed = false
  private paused = false
  private startedAt = performance.now()
  private lastRenderAt = 0
  private lastTickAt = 0
  private lastStatsAt = 0
  private lastInkAt = 0
  private frames = 0
  private workMs = 0
  private frameGap = 0
  private stamps: number[] = []
  private history: number[] = []
  private contentLum = 0.5
  private autoInk: "dark" | "light" = "light"
  private veilEffective = 0.34
  private resizeObserver: ResizeObserver | null = null
  private intersectionObserver: IntersectionObserver | null = null
  private visible = true

  constructor(canvas: HTMLCanvasElement, cb: SimEngineCallbacks) {
    const ctx = canvas.getContext("2d")
    this.canvas = canvas
    this.cb = cb
    this.ctx = ctx as CanvasRenderingContext2D
    this.resize()
    this.resizeObserver = new ResizeObserver(() => {
      this.resize()
      this.renderOnce()
    })
    this.resizeObserver.observe(canvas)
    this.intersectionObserver = new IntersectionObserver((entries) => {
      this.visible = entries[0]?.isIntersecting ?? true
    })
    this.intersectionObserver.observe(canvas)
    window.addEventListener("resize", this.onWindowResize)
    this.cb.onGuard({
      t: 0,
      layer: "INFO",
      tone: "info",
      level: 0,
      text: "WebGL 不可用 → 回退 Canvas2D 简化渲染（模拟降级）",
    })
    this.raf = requestAnimationFrame(this.tick)
  }

  private onWindowResize = () => {
    this.resize()
    this.renderOnce()
  }

  private resize() {
    const rect = this.canvas.getBoundingClientRect()
    this.cssW = Math.max(1, rect.width || 640)
    this.cssH = Math.max(1, rect.height || 360)
    const dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1)
    const w = Math.round(this.cssW * dpr)
    const h = Math.round(this.cssH * dpr)
    if (this.canvas.width !== w) this.canvas.width = w
    if (this.canvas.height !== h) this.canvas.height = h
  }

  setParams(next: SimParams) {
    const prev = this.params
    this.params = { ...next }
    const now = performance.now()
    if (prev.paused !== next.paused) {
      this.paused = next.paused
      this.cb.onGuard({
        t: (now - this.startedAt) / 1000,
        layer: "L4",
        tone: "info",
        level: 0,
        text: next.paused ? "用户暂停 → 停止渲染（保留最后一帧）" : "恢复渲染（Canvas2D 回退）",
      })
    }
    if (prev.preset !== next.preset) {
      const hw = probeHardware()
      const eff = effectivePreset(next.preset, hw.tier)
      this.cb.onGuard({
        t: (now - this.startedAt) / 1000,
        layer: "L2",
        tone: "info",
        level: 0,
        text: `智能预设 → ${PRESETS[eff].label}（Canvas2D 回退模式下画质不变）`,
      })
    }
    if (prev.tint !== next.tint || prev.veil !== next.veil || prev.glassTone !== next.glassTone) {
      this.updateInk()
    }
    this.renderOnce()
  }
  setPanel(rect: PanelRect) {
    this.panel = { ...rect }
    this.renderOnce()
  }
  setPointer() {
    /* no ripple in the 2D fallback */
  }
  setWallpaper(next: WallpaperSource) {
    if (!next) return
    this.source = next.source
    const sample = measureInk(next.source, 24)
    if (sample) this.contentLum = sample.content
    this.updateInk()
    this.renderOnce()
  }
  wake() {
    this.renderOnce()
  }
  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.resizeObserver?.disconnect()
    this.intersectionObserver?.disconnect()
    window.removeEventListener("resize", this.onWindowResize)
  }

  private updateInk() {
    const decision = pluginDecideInk(this.contentLum, this.params.tint, this.params.veil, this.params.glassTone === "dark")
    this.autoInk = decision.ink === "dark" ? "dark" : "light"
    this.veilEffective = Math.min(1, Math.max(0, Number(decision.veil) || this.params.veil))
  }

  private paint(now: number) {
    const ctx = this.ctx
    const W = this.canvas.width
    const H = this.canvas.height
    const p = this.params
    const t0 = performance.now()
    ctx.clearRect(0, 0, W, H)
    if (!this.source) {
      ctx.fillStyle = "#070b12"
      ctx.fillRect(0, 0, W, H)
      return
    }
    // cover-fit sharp wallpaper
    const tw = this.source.width
    const th = this.source.height
    const scale = Math.max(W / tw, H / th)
    const dw = tw * scale
    const dh = th * scale
    const dx = (W - dw) / 2
    const dy = (H - dh) / 2
    ctx.drawImage(this.source, dx, dy, dw, dh)

    // glass inside the pane: blurred wallpaper + dim + token veil
    const k = W / this.cssW
    const r = this.panel
    const x = r.x * k
    const y = r.y * k
    const rw = r.w * k
    const rh = r.h * k
    const radius = 22 * k
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, rw, rh, radius)
    ctx.clip()
    const blurPx = Math.max(0, p.blur * k * 0.5)
    ctx.filter = blurPx > 0.2 ? `blur(${blurPx}px) saturate(${p.saturation})` : `saturate(${p.saturation})`
    const drift = p.animated && !p.paused ? Math.sin(now * 0.0006) * 8 * p.flow * k : 0
    ctx.drawImage(this.source, dx - 24 * k + drift, dy - 24 * k - drift, dw + 48 * k, dh + 48 * k)
    ctx.filter = "none"
    if (p.dim > 0) {
      ctx.fillStyle = `rgba(0,0,0,${(p.dim * 0.85).toFixed(3)})`
      ctx.fillRect(x, y, rw, rh)
    }
    const veil = p.glassTone === "dark" ? "20,25,35" : "252,253,255"
    const alpha = Math.min(0.85, this.veilEffective * 0.5 + p.tint * 0.12)
    ctx.fillStyle = `rgba(${veil},${alpha.toFixed(3)})`
    ctx.fillRect(x, y, rw, rh)
    ctx.restore()
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x + 0.5, y + 0.5, rw - 1, rh - 1, radius)
    ctx.lineWidth = Math.max(1, 1.2 * k)
    ctx.strokeStyle = p.glassTone === "dark" ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.7)"
    ctx.stroke()
    ctx.restore()
    this.workMs = performance.now() - t0
    this.frames += 1
    this.emitStats(now)
  }

  private renderOnce() {
    if (this.disposed) return
    this.paint(performance.now())
  }

  private emitStats(now: number) {
    while (this.stamps.length && now - this.stamps[0] > 1000) this.stamps.shift()
    const stats: SimStats = {
      kind: "canvas2d",
      fps: this.stamps.length,
      frameMs: this.frameGap,
      workMs: this.workMs,
      renderWidth: this.canvas.width,
      renderHeight: this.canvas.height,
      canvasWidth: this.canvas.width,
      canvasHeight: this.canvas.height,
      frames: this.frames,
      scale: 1,
      scaleIndex: 0,
      autoScale: false,
      blurPasses: 0,
      blurRadius: 0,
      stages: {
        capture: 0.2,
        upload: 0.05,
        shader: this.workMs * 0.7,
        composite: this.workMs * 0.3,
        present: 0.05,
      },
      animating: this.params.animated && !this.paused,
      idle: false,
      history: this.history.slice(-48),
    }
    this.cb.onStats(stats)
  }

  private tick = (now: number) => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.tick)
    if (document.hidden || !this.visible) {
      this.lastTickAt = now
      return
    }
    const gap = this.lastTickAt ? now - this.lastTickAt : 16.7
    this.lastTickAt = now
    const interval = this.params.fps > 0 ? 1000 / this.params.fps : 0
    const due = !interval || now - this.lastRenderAt >= interval - 0.5
    if (due) {
      if (!this.paused && this.params.animated) {
        this.paint(now)
        // ink readout from the painted pane centre
        if (now - this.lastInkAt > 500) {
          this.lastInkAt = now
          try {
            const k = this.canvas.width / this.cssW
            const r = this.panel
            const sx = Math.max(0, Math.round((r.x + r.w * 0.35) * k))
            const sy = Math.max(0, Math.round((r.y + r.h * 0.35) * k))
            const sw = Math.max(4, Math.min(20, Math.round(r.w * 0.3 * k)))
            const sh = Math.max(4, Math.min(20, Math.round(r.h * 0.3 * k)))
            const data = this.ctx.getImageData(sx, sy, sw, sh).data
            let sum = 0
            for (let i = 0; i < sw * sh; i++) {
              const o = i * 4
              sum += relativeLum(data[o], data[o + 1], data[o + 2])
            }
            const luminance = sum / (sw * sh)
            const blackLum = relativeLum(12, 14, 20)
            const whiteLum = relativeLum(246, 248, 252)
            const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
            const withBlack = contrast(luminance, blackLum)
            const withWhite = contrast(luminance, whiteLum)
            const ink: "dark" | "light" = this.params.inkLock === "auto" ? this.autoInk : this.params.inkLock
            this.cb.onInk({
              luminance,
              ink,
              ratio: ink === "dark" ? withBlack : withWhite,
              withBlack,
              withWhite,
              autoInk: this.autoInk,
              contentLuminance: this.contentLum,
              veilUser: this.params.veil,
              veilEffective: this.veilEffective,
              at: now,
            })
          } catch {
            /* tainted or zero-size canvas */
          }
        }
      }
      this.lastRenderAt = now
      if (gap > 0 && gap < 500) {
        this.frameGap = this.frameGap ? this.frameGap * 0.85 + gap * 0.15 : gap
        this.history.push(gap)
        if (this.history.length > 48) this.history.shift()
        this.stamps.push(now)
      }
    }
    if (now - this.lastStatsAt > 200) {
      this.lastStatsAt = now
      this.emitStats(now)
    }
  }
}

export function createSimEngine(
  canvas: HTMLCanvasElement,
  callbacks: SimEngineCallbacks,
  options: { powerPreference?: WebGLPowerPreference } = {},
): SimEngine {
  try {
    return new WebGLPluginEngine(canvas, callbacks, options.powerPreference ?? "low-power")
  } catch (error) {
    callbacks.onGuard({
      t: 0,
      layer: "INFO",
      tone: "warn",
      level: 0,
      text: `WebGL 初始化失败（${(error as Error).message}）→ 回退 Canvas2D`,
    })
  }
  try {
    const ctx = canvas.getContext("2d")
    if (ctx) return new Canvas2DPluginEngine(canvas, callbacks)
  } catch {
    /* fall through */
  }
  return {
    kind: "canvas2d",
    setParams() {},
    setPanel() {},
    setPointer() {},
    setWallpaper() {},
    wake() {},
    dispose() {},
  }
}
