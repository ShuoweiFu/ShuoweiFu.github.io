import {
  FULLSCREEN_VERT,
  createProgram,
  createRenderTarget,
  deleteRenderTarget,
  getUniforms,
  resizeRenderTarget,
  type RenderTarget,
} from "@/lib/gl-utils"
import { decideInk, relativeLuminance } from "@/lib/contrast"
import {
  BLUR_FRAG,
  BACKGROUND_FRAG,
  COMPOSITE_FRAG,
} from "./sim-shaders"
import {
  DEFAULT_SIM_PARAMS,
  GUARD_LEVELS,
  TIER_CONFIG,
  type GuardEvent,
  type InkSample,
  type PanelRect,
  type SimEngine,
  type SimEngineCallbacks,
  type SimParams,
  type SimStats,
  type WallpaperId,
} from "./sim-types"

const WALLPAPER_INDEX: Record<WallpaperId, number> = {
  aurora: 0,
  ocean: 1,
  paper: 2,
  neon: 3,
  upload: 4,
}

const MAX_BLUR_LEVELS = 3
const PANEL_RADIUS_CSS = 22
const MAX_CANVAS_EDGE = 2200
const MAX_CANVAS_PIXELS = 2_600_000

interface BgUniforms {
  uTime: WebGLUniformLocation | null
  uAspect: WebGLUniformLocation | null
  uWallpaper: WebGLUniformLocation | null
  uAnimated: WebGLUniformLocation | null
  uTex: WebGLUniformLocation | null
  uHasTex: WebGLUniformLocation | null
  uCover: WebGLUniformLocation | null
}

interface BlurUniforms {
  uTex: WebGLUniformLocation | null
  uTexel: WebGLUniformLocation | null
  uDir: WebGLUniformLocation | null
  uSpread: WebGLUniformLocation | null
  uMode: WebGLUniformLocation | null
}

interface CompositeUniforms {
  uScene: WebGLUniformLocation | null
  uBlurTex: WebGLUniformLocation | null
  uRes: WebGLUniformLocation | null
  uRect: WebGLUniformLocation | null
  uRadius: WebGLUniformLocation | null
  uTime: WebGLUniformLocation | null
  uRefraction: WebGLUniformLocation | null
  uBlurAmount: WebGLUniformLocation | null
  uFrost: WebGLUniformLocation | null
  uTint: WebGLUniformLocation | null
  uTone: WebGLUniformLocation | null
  uFlow: WebGLUniformLocation | null
  uPointer: WebGLUniformLocation | null
  uPointerActive: WebGLUniformLocation | null
  uUseBlur: WebGLUniformLocation | null
}

class WebGLSimEngine implements SimEngine {
  readonly kind = "webgl" as const

  private canvas: HTMLCanvasElement
  private gl: WebGL2RenderingContext
  private cb: SimEngineCallbacks

  private bgProg: WebGLProgram
  private blurProg: WebGLProgram
  private compProg: WebGLProgram
  private bgU: BgUniforms
  private blurU: BlurUniforms
  private compU: CompositeUniforms
  private vao: WebGLVertexArrayObject | null

  private sceneRT: RenderTarget
  private blurA: (RenderTarget | null)[] = [null, null, null]
  private blurB: (RenderTarget | null)[] = [null, null, null]

  private bgTex: WebGLTexture | null = null
  private hasTex = false
  private cover: [number, number] = [1, 1]

  private params: SimParams = { ...DEFAULT_SIM_PARAMS }
  private panel: PanelRect = { x: 0, y: 0, w: 100, h: 100 }
  private pointerCss = { x: 0, y: 0, active: false }

  private cssW = 0
  private cssH = 0
  private dpr = 1
  private backW = 0
  private backH = 0
  private renderScale = 1

  private raf = 0
  private disposed = false
  private contextLost = false
  private visible = true
  private lastTs = 0
  private simTime = 0
  private dirty = true
  private frame = 0
  private skipCounter = 0
  private guardLevel = 0
  private frameHistory: number[] = []
  private goodFrames = 0
  private evalCounter = 0
  private floorWarned = false
  private workMs = 0
  private lastInkAt = 0
  private lastStatsAt = 0
  private lastStageAt = 0
  private startedAt = performance.now()
  private readBuf = new Uint8Array(16 * 16 * 4)
  private stages = { capture: 0, upload: 0, shader: 0, composite: 0, present: 0 }
  private resizeObserver: ResizeObserver | null = null
  private intersectionObserver: IntersectionObserver | null = null

  constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, cb: SimEngineCallbacks) {
    this.canvas = canvas
    this.gl = gl
    this.cb = cb

    this.bgProg = createProgram(gl, FULLSCREEN_VERT, BACKGROUND_FRAG)
    this.blurProg = createProgram(gl, FULLSCREEN_VERT, BLUR_FRAG)
    this.compProg = createProgram(gl, FULLSCREEN_VERT, COMPOSITE_FRAG)
    this.bgU = getUniforms(gl, this.bgProg, [
      "uTime",
      "uAspect",
      "uWallpaper",
      "uAnimated",
      "uTex",
      "uHasTex",
      "uCover",
    ])
    this.blurU = getUniforms(gl, this.blurProg, ["uTex", "uTexel", "uDir", "uSpread", "uMode"])
    this.compU = getUniforms(gl, this.compProg, [
      "uScene",
      "uBlurTex",
      "uRes",
      "uRect",
      "uRadius",
      "uTime",
      "uRefraction",
      "uBlurAmount",
      "uFrost",
      "uTint",
      "uTone",
      "uFlow",
      "uPointer",
      "uPointerActive",
      "uUseBlur",
    ])
    this.vao = gl.createVertexArray()
    this.sceneRT = createRenderTarget(gl, 4, 4)
    this.renderScale = TIER_CONFIG[this.params.tier].scale

    this.resize()
    this.resizeObserver = new ResizeObserver(() => {
      this.resize()
      this.wake()
    })
    this.resizeObserver.observe(canvas)
    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        const next = entries[0]?.isIntersecting ?? true
        if (next !== this.visible) {
          this.visible = next
          this.emit({
            layer: "L1",
            tone: "info",
            text: next ? "画布回到视口 → 恢复渲染" : "画布离开视口 → 暂停渲染循环",
            level: this.guardLevel,
          })
        }
      },
      { threshold: 0.02 },
    )
    this.intersectionObserver.observe(canvas)
    window.addEventListener("resize", this.onWindowResize)
    document.addEventListener("visibilitychange", this.onVisibility)
    canvas.addEventListener("webglcontextlost", this.onContextLost)

    this.emit({
      layer: "INFO",
      tone: "info",
      text: `模拟引擎启动：WebGL2 · ${TIER_CONFIG[this.params.tier].mono} · 预算 ${TIER_CONFIG[this.params.tier].budgetMs.toFixed(1)} ms`,
      level: 0,
    })
    this.raf = requestAnimationFrame(this.loop)
  }

  // ───────────────────────── public API ─────────────────────────

  setParams(next: SimParams) {
    const prev = this.params
    this.params = { ...next }
    if (prev.tier !== next.tier) {
      this.guardLevel = 0
      this.frameHistory = []
      this.goodFrames = 0
      this.floorWarned = false
      const t = TIER_CONFIG[next.tier]
      this.emit({
        layer: "L2",
        tone: "info",
        text: `性能档切换：${TIER_CONFIG[prev.tier].label} → ${t.label}（预算 ${t.budgetMs.toFixed(1)} ms${t.targetFps ? `，目标 ${t.targetFps} fps` : "，不限帧"}；${t.note}）`,
        level: 0,
      })
      this.resize()
    }
    if (prev.paused !== next.paused) {
      this.emit({
        layer: "L4",
        tone: "info",
        text: next.paused ? "用户暂停 → 停止渲染（按需模式）" : "恢复渲染",
        level: this.guardLevel,
      })
      this.dirty = true
    }
    if (prev.animated !== next.animated) {
      this.emit({
        layer: "L4",
        tone: "info",
        text: next.animated ? "切换为动画壁纸 → 恢复连续渲染" : "切换为静止壁纸 → 按需重绘（仅交互时渲染）",
        level: this.guardLevel,
      })
      this.dirty = true
    }
    if (prev.wallpaper !== next.wallpaper || prev.glassTone !== next.glassTone) this.dirty = true
    this.wake()
  }

  setPanel(rect: PanelRect) {
    this.panel = { ...rect }
    this.dirty = true
    this.wake()
  }

  setPointer(x: number, y: number, active: boolean) {
    this.pointerCss = { x, y, active }
    if (active) this.wake()
  }

  setWallpaperImage(image: ImageBitmap | HTMLImageElement | null) {
    if (!image) {
      this.hasTex = false
      this.dirty = true
      return
    }
    const gl = this.gl
    if (!this.bgTex) {
      const tex = gl.createTexture()
      if (!tex) return
      this.bgTex = tex
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    } else {
      gl.bindTexture(gl.TEXTURE_2D, this.bgTex)
    }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image as TexImageSource)
    this.hasTex = true
    const imgW = "naturalWidth" in image ? image.naturalWidth || image.width : image.width
    const imgH = "naturalHeight" in image ? image.naturalHeight || image.height : image.height
    const aspect = (this.cssW || 16) / Math.max(1, this.cssH || 10)
    const imgAspect = Math.max(1, imgW) / Math.max(1, imgH)
    if (imgAspect > aspect) this.cover = [aspect / imgAspect, 1]
    else this.cover = [1, imgAspect / aspect]
    this.dirty = true
    this.wake()
  }

  wake() {
    this.dirty = true
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.resizeObserver?.disconnect()
    this.intersectionObserver?.disconnect()
    window.removeEventListener("resize", this.onWindowResize)
    document.removeEventListener("visibilitychange", this.onVisibility)
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost)
    if (this.contextLost) return
    const gl = this.gl
    try {
      deleteRenderTarget(gl, this.sceneRT)
      for (const t of this.blurA) deleteRenderTarget(gl, t)
      for (const t of this.blurB) deleteRenderTarget(gl, t)
      if (this.bgTex) gl.deleteTexture(this.bgTex)
      gl.deleteProgram(this.bgProg)
      gl.deleteProgram(this.blurProg)
      gl.deleteProgram(this.compProg)
      if (this.vao) gl.deleteVertexArray(this.vao)
    } catch {
      /* context already gone */
    }
  }

  // ───────────────────────── internals ─────────────────────────

  private emit(event: Omit<GuardEvent, "t">) {
    this.cb.onGuard({
      ...event,
      t: (performance.now() - this.startedAt) / 1000,
    })
  }

  private onWindowResize = () => {
    this.resize()
    this.wake()
  }

  private onVisibility = () => {
    if (document.hidden) {
      this.emit({ layer: "L1", tone: "info", text: "页面隐藏 → 生命周期熔断，停止 rAF 渲染", level: this.guardLevel })
    } else {
      this.lastTs = 0
      this.frameHistory = []
      this.emit({ layer: "L1", tone: "info", text: "页面恢复 → 等待防抖后继续（模拟 300 ms）", level: this.guardLevel })
      this.dirty = true
    }
  }

  private onContextLost = (event: Event) => {
    event.preventDefault()
    if (this.contextLost) return
    this.contextLost = true
    cancelAnimationFrame(this.raf)
    this.emit({
      layer: "L5",
      tone: "warn",
      text: "webglcontextlost → 冻结 GPU，切换静态 Canvas2D 遮罩（模拟逃生舱）",
      level: this.guardLevel,
    })
    this.cb.onContextLost?.()
  }

  private resize() {
    const rect = this.canvas.getBoundingClientRect()
    const cssW = Math.max(1, Math.round(rect.width || this.canvas.clientWidth || 640))
    const cssH = Math.max(1, Math.round(rect.height || this.canvas.clientHeight || 360))
    const tier = TIER_CONFIG[this.params.tier]
    const guard = GUARD_LEVELS[this.guardLevel]
    const rawDpr = Math.min(window.devicePixelRatio || 1, tier.maxDpr)
    let backW = Math.round(cssW * rawDpr)
    let backH = Math.round(cssH * rawDpr)
    if (backW > MAX_CANVAS_EDGE) {
      const k = MAX_CANVAS_EDGE / backW
      backW = MAX_CANVAS_EDGE
      backH = Math.round(backH * k)
    }
    if (backW * backH > MAX_CANVAS_PIXELS) {
      const k = Math.sqrt(MAX_CANVAS_PIXELS / (backW * backH))
      backW = Math.round(backW * k)
      backH = Math.round(backH * k)
    }
    this.cssW = cssW
    this.cssH = cssH
    this.dpr = backW / cssW
    this.backW = backW
    this.backH = backH
    this.renderScale = tier.scale * guard.scale

    if (this.canvas.width !== backW) this.canvas.width = backW
    if (this.canvas.height !== backH) this.canvas.height = backH

    const gl = this.gl
    const rw = Math.max(8, Math.round(backW * this.renderScale))
    const rh = Math.max(8, Math.round(backH * this.renderScale))
    resizeRenderTarget(gl, this.sceneRT, rw, rh)
    for (let i = 0; i < MAX_BLUR_LEVELS; i++) {
      const w = Math.max(2, rw >> (i + 1))
      const h = Math.max(2, rh >> (i + 1))
      if (!this.blurA[i]) this.blurA[i] = createRenderTarget(gl, w, h)
      else resizeRenderTarget(gl, this.blurA[i]!, w, h)
      if (!this.blurB[i]) this.blurB[i] = createRenderTarget(gl, w, h)
      else resizeRenderTarget(gl, this.blurB[i]!, w, h)
    }
    this.dirty = true
  }

  private drawFullscreen() {
    const gl = this.gl
    gl.bindVertexArray(this.vao)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  private bindTex(unit: number, texture: WebGLTexture, location: WebGLUniformLocation | null) {
    const gl = this.gl
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.uniform1i(location, unit)
  }

  private availableBlurLevels(): number {
    const tier = TIER_CONFIG[this.params.tier]
    const guard = GUARD_LEVELS[this.guardLevel]
    return Math.max(1, Math.min(MAX_BLUR_LEVELS, tier.blurLevels + guard.blurDelta))
  }

  private renderFrame() {
    const gl = this.gl
    const p = this.params
    const animating = p.animated && !p.paused
    const tier = TIER_CONFIG[p.tier]
    const t0 = performance.now()

    gl.disable(gl.BLEND)
    gl.disable(gl.DEPTH_TEST)

    // 1) background → sceneRT
    const sw = this.sceneRT.width
    const sh = this.sceneRT.height
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneRT.framebuffer)
    gl.viewport(0, 0, sw, sh)
    gl.useProgram(this.bgProg)
    gl.uniform1f(this.bgU.uTime, this.simTime)
    gl.uniform1f(this.bgU.uAspect, sw / sh)
    gl.uniform1i(this.bgU.uWallpaper, WALLPAPER_INDEX[p.wallpaper] ?? 0)
    gl.uniform1f(this.bgU.uAnimated, p.animated && !p.paused ? 1 : 0)
    gl.uniform1f(this.bgU.uHasTex, this.hasTex && p.wallpaper === "upload" ? 1 : 0)
    gl.uniform2f(this.bgU.uCover, this.cover[0], this.cover[1])
    if (this.bgTex) {
      this.bindTex(0, this.bgTex, this.bgU.uTex)
    } else {
      // Unbind whatever texture unit 0 still holds (sceneRT from last frame's
      // composite) — sampling the render target while drawing into it is a
      // feedback loop.
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, null)
      gl.uniform1i(this.bgU.uTex, 0)
    }
    this.drawFullscreen()

    // 2) blur chain (downsample + separable gaussian per level)
    const levels = this.availableBlurLevels()
    const wantBlur = p.blur > 0.5
    let useLevel = -1
    if (wantBlur) {
      useLevel = Math.min(levels - 1, Math.floor((p.blur / 48) * levels))
      const spread = 0.6 + (p.blur / 48) * (levels === 1 ? 4.5 : 2.6)
      gl.useProgram(this.blurProg)
      let srcTex = this.sceneRT.texture
      let srcW = sw
      let srcH = sh
      for (let i = 0; i < levels; i++) {
        const a = this.blurA[i]
        const b = this.blurB[i]
        if (!a || !b) continue
        // downsample source → A[i]
        gl.bindFramebuffer(gl.FRAMEBUFFER, a.framebuffer)
        gl.viewport(0, 0, a.width, a.height)
        gl.uniform1i(this.blurU.uMode, 0)
        gl.uniform2f(this.blurU.uTexel, 1 / srcW, 1 / srcH)
        gl.uniform2f(this.blurU.uDir, 1, 0)
        gl.uniform1f(this.blurU.uSpread, 1)
        this.bindTex(0, srcTex, this.blurU.uTex)
        this.drawFullscreen()
        // horizontal blur A[i] → B[i]
        gl.bindFramebuffer(gl.FRAMEBUFFER, b.framebuffer)
        gl.viewport(0, 0, a.width, a.height)
        gl.uniform1i(this.blurU.uMode, 1)
        gl.uniform2f(this.blurU.uTexel, 1 / a.width, 1 / a.height)
        gl.uniform2f(this.blurU.uDir, 1, 0)
        gl.uniform1f(this.blurU.uSpread, spread)
        this.bindTex(0, a.texture, this.blurU.uTex)
        this.drawFullscreen()
        // vertical blur B[i] → A[i]
        gl.bindFramebuffer(gl.FRAMEBUFFER, a.framebuffer)
        gl.uniform2f(this.blurU.uDir, 0, 1)
        gl.uniform2f(this.blurU.uTexel, 1 / a.width, 1 / a.height)
        this.bindTex(0, b.texture, this.blurU.uTex)
        this.drawFullscreen()
        srcTex = a.texture
        srcW = a.width
        srcH = a.height
      }
    }

    // 3) composite → canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.backW, this.backH)
    gl.useProgram(this.compProg)
    const k = this.dpr // canvas px per CSS px
    const rect = this.panel
    this.bindTex(0, this.sceneRT.texture, this.compU.uScene)
    const blurTarget = useLevel >= 0 ? this.blurA[useLevel] : null
    this.bindTex(1, blurTarget ? blurTarget.texture : this.sceneRT.texture, this.compU.uBlurTex)
    gl.uniform2f(this.compU.uRes, this.backW, this.backH)
    gl.uniform4f(this.compU.uRect, rect.x * k, rect.y * k, rect.w * k, rect.h * k)
    gl.uniform1f(this.compU.uRadius, PANEL_RADIUS_CSS * k)
    gl.uniform1f(this.compU.uTime, this.simTime)
    gl.uniform1f(this.compU.uRefraction, p.refraction)
    gl.uniform1f(this.compU.uBlurAmount, p.blur)
    gl.uniform1f(this.compU.uFrost, p.frost)
    gl.uniform1f(this.compU.uTint, p.tint)
    gl.uniform1f(this.compU.uTone, p.glassTone === "dark" ? 1 : 0)
    gl.uniform1f(this.compU.uFlow, animating ? 1 : 0)
    gl.uniform2f(this.compU.uPointer, this.pointerCss.x * k, this.pointerCss.y * k)
    gl.uniform1f(this.compU.uPointerActive, this.pointerCss.active ? 1 : 0)
    gl.uniform1f(this.compU.uUseBlur, blurTarget ? 1 : 0)
    this.drawFullscreen()

    this.workMs = performance.now() - t0
    this.frame += 1

    // 4) contrast sample (throttled — readPixels stalls the pipeline)
    const now = performance.now()
    if (now - this.lastInkAt > 380) {
      this.lastInkAt = now
      this.sampleInk(k)
    }

    // 5) stage estimates for the developer pipeline bar
    if (now - this.lastStageAt > 250) {
      this.lastStageAt = now
      const interval =
        this.frameHistory.length > 0
          ? this.frameHistory.reduce((a, b) => a + b, 0) / this.frameHistory.length
          : 1000 / Math.max(1, tier.targetFps || 60)
      const pixels = sw * sh
      const base = (pixels / (1280 * 720)) * (0.9 + p.refraction * 0.9 + p.frost * 0.3) * (0.7 + levels * 0.22)
      const shader = Math.max(0.3, base)
      const capture = 0.28 + 0.22 * (0.5 + 0.5 * Math.sin(this.simTime * 1.7))
      const upload = 0.22 + p.refraction * 0.35 + (p.wallpaper === "upload" ? 0.2 : 0)
      const composite = 0.35 + shader * 0.35
      const present = animating ? Math.max(0.1, interval - (capture + upload + shader + composite)) : 0.1
      this.stages = { capture, upload, shader, composite, present }
    }
  }

  private sampleInk(k: number) {
    const gl = this.gl
    const rect = this.panel
    const cx = (rect.x + rect.w * 0.5) * k
    const cyTop = (rect.y + rect.h * 0.42) * k
    const size = 16
    const x0 = Math.max(0, Math.min(this.backW - size, Math.round(cx - size / 2)))
    const glY = Math.round(this.backH - cyTop - size / 2)
    const y0 = Math.max(0, Math.min(this.backH - size, glY))
    try {
      gl.readPixels(x0, y0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, this.readBuf)
    } catch {
      return
    }
    let sum = 0
    let count = 0
    for (let i = 0; i < size * size; i++) {
      const o = i * 4
      sum += relativeLuminance(this.readBuf[o], this.readBuf[o + 1], this.readBuf[o + 2])
      count += 1
    }
    const luminance = count ? sum / count : 0
    const decision = decideInk(luminance)
    const sample: InkSample = {
      luminance,
      ink: decision.ink,
      ratio: decision.ratio,
      withBlack: decision.withBlack,
      withWhite: decision.withWhite,
      at: performance.now(),
    }
    this.cb.onInk(sample)
  }

  private emitStats(animating: boolean) {
    const history = this.frameHistory.slice(-48)
    const frameMs =
      history.length > 0 ? history.reduce((a, b) => a + b, 0) / history.length : 0
    const fps = frameMs > 0 ? 1000 / frameMs : 0
    const levels = this.availableBlurLevels()
    const stats: SimStats = {
      kind: "webgl",
      fps,
      frameMs,
      workMs: this.workMs,
      renderWidth: this.sceneRT.width,
      renderHeight: this.sceneRT.height,
      canvasWidth: this.backW,
      canvasHeight: this.backH,
      frames: this.frame,
      guardLevel: this.guardLevel,
      guardScale: GUARD_LEVELS[this.guardLevel].scale,
      blurLevels: levels,
      stages: { ...this.stages },
      animating,
      history,
    }
    this.cb.onStats(stats)
  }

  private evaluateGuard(avg: number) {
    const tier = TIER_CONFIG[this.params.tier]
    const budget = tier.budgetMs
    if (avg > budget * 1.15) {
      this.goodFrames = 0
      if (this.guardLevel < GUARD_LEVELS.length - 1) {
        const prev = GUARD_LEVELS[this.guardLevel]
        this.guardLevel += 1
        const next = GUARD_LEVELS[this.guardLevel]
        this.emit({
          layer: "L3",
          tone: "down",
          level: this.guardLevel,
          text: `平均帧时间 ${avg.toFixed(1)} ms > 预算 ${budget.toFixed(1)} ms × 1.15 → 模拟降档：${next.label}（缩放 ${prev.scale.toFixed(2)} → ${next.scale.toFixed(2)}）`,
        })
        this.frameHistory = []
        this.resize()
        this.dirty = true
      } else if (!this.floorWarned) {
        this.floorWarned = true
        this.emit({
          layer: "L5",
          tone: "warn",
          level: this.guardLevel,
          text: `已达最低档位，帧时间 ${avg.toFixed(1)} ms 仍超预算 → L5 逃生舱待命（真实插件切静态半透明遮罩并提示重试）`,
        })
      }
    } else if (avg < budget * 0.6) {
      this.floorWarned = false
      this.goodFrames += 1
      if (this.goodFrames > 180 && this.guardLevel > 0) {
        this.guardLevel -= 1
        const next = GUARD_LEVELS[this.guardLevel]
        this.emit({
          layer: "L3",
          tone: "up",
          level: this.guardLevel,
          text: `连续 300 个流畅帧达标 → 升回：${next.label}`,
        })
        this.goodFrames = 0
        this.frameHistory = []
        this.resize()
        this.dirty = true
      }
    } else {
      this.goodFrames = Math.max(0, this.goodFrames - 1)
    }
  }

  private loop = (ts: number) => {
    if (this.disposed || this.contextLost) return
    this.raf = requestAnimationFrame(this.loop)
    const p = this.params
    const animating = p.animated && !p.paused
    const dt = this.lastTs > 0 ? ts - this.lastTs : 0
    this.lastTs = ts

    if (!this.visible || document.hidden) return

    if (animating) {
      const guard = GUARD_LEVELS[this.guardLevel]
      this.skipCounter += 1
      if (guard.skipMod > 1 && this.skipCounter % guard.skipMod !== 0) return
      this.simTime += Math.min(0.1, Math.max(0, dt) / 1000)
      this.renderFrame()
      this.dirty = false
      if (dt > 0 && dt < 250) {
        this.frameHistory.push(dt)
        if (this.frameHistory.length > 48) this.frameHistory.shift()
        if (this.frameHistory.length >= 30 && ++this.evalCounter % 12 === 0) {
          const avg = this.frameHistory.reduce((a, b) => a + b, 0) / this.frameHistory.length
          this.evaluateGuard(avg)
        }
      }
    } else if (this.dirty) {
      this.renderFrame()
      this.dirty = false
    }

    if (ts - this.lastStatsAt > 200) {
      this.lastStatsAt = ts
      this.emitStats(animating)
      if (!animating) this.frameHistory = []
    }
  }
}

/**
 * Canvas2D fallback: used when WebGL2 is unavailable or a context loss triggers
 * the L5 escape hatch. It keeps the controls meaningful with a simpler look.
 */
class Canvas2DEngine implements SimEngine {
  readonly kind = "canvas2d" as const
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private off: HTMLCanvasElement
  private cb: SimEngineCallbacks
  private params: SimParams = { ...DEFAULT_SIM_PARAMS }
  private panel: PanelRect = { x: 0, y: 0, w: 100, h: 100 }
  private pointerCss = { x: 0, y: 0, active: false }
  private cssW = 1
  private cssH = 1
  private dpr = 1
  private raf = 0
  private disposed = false
  private lastTs = 0
  private lastStatsAt = 0
  private lastInkAt = 0
  private simTime = 0
  private frames = 0
  private history: number[] = []
  private workMs = 0
  private visible = true
  private dirty = true
  private resizeObserver: ResizeObserver | null = null
  private startedAt = performance.now()
  private image: ImageBitmap | HTMLImageElement | null = null

  constructor(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, cb: SimEngineCallbacks) {
    this.canvas = canvas
    this.ctx = ctx
    this.cb = cb
    this.off = document.createElement("canvas")
    this.resize()
    this.resizeObserver = new ResizeObserver(() => {
      this.resize()
    })
    this.resizeObserver.observe(canvas)
    const io = new IntersectionObserver((entries) => {
      this.visible = entries[0]?.isIntersecting ?? true
    })
    io.observe(canvas)
    window.addEventListener("resize", this.onWindowResize)
    this.cb.onGuard({
      t: 0,
      layer: "INFO",
      tone: "info",
      level: 0,
      text: "WebGL2 不可用 → 回退 Canvas2D 简化渲染（模拟降级）",
    })
    this.raf = requestAnimationFrame(this.loop)
  }

  private onWindowResize = () => this.resize()

  private resize() {
    const rect = this.canvas.getBoundingClientRect()
    this.cssW = Math.max(1, Math.round(rect.width || 640))
    this.cssH = Math.max(1, Math.round(rect.height || 360))
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const w = Math.round(this.cssW * this.dpr)
    const h = Math.round(this.cssH * this.dpr)
    if (this.canvas.width !== w) this.canvas.width = w
    if (this.canvas.height !== h) this.canvas.height = h
    this.off.width = Math.max(2, Math.round(w / 4))
    this.off.height = Math.max(2, Math.round(h / 4))
  }

  setParams(next: SimParams) {
    const prev = this.params
    this.params = { ...next }
    this.dirty = true
    if (prev.paused !== next.paused) {
      this.cb.onGuard({
        t: (performance.now() - this.startedAt) / 1000,
        layer: "L4",
        tone: "info",
        level: 0,
        text: next.paused ? "用户暂停 → 停止渲染（按需模式）" : "恢复渲染（Canvas2D 回退）",
      })
    }
    if (prev.tier !== next.tier) {
      this.cb.onGuard({
        t: (performance.now() - this.startedAt) / 1000,
        layer: "L2",
        tone: "info",
        level: 0,
        text: `性能档切换：${TIER_CONFIG[prev.tier].label} → ${TIER_CONFIG[next.tier].label}（Canvas2D 回退模式下不改变渲染）`,
      })
    }
  }
  setPanel(rect: PanelRect) {
    this.panel = { ...rect }
    this.dirty = true
  }
  setPointer(x: number, y: number, active: boolean) {
    this.pointerCss = { x, y, active }
    if (active) this.dirty = true
  }
  setWallpaperImage(image: ImageBitmap | HTMLImageElement | null) {
    this.image = image
    this.dirty = true
  }
  wake() {
    this.dirty = true
  }
  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.raf)
    this.resizeObserver?.disconnect()
    window.removeEventListener("resize", this.onWindowResize)
  }

  private paintBackground(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const p = this.params
    const t = this.params.animated && !this.params.paused ? this.simTime : 0
    ctx.save()
    if (p.wallpaper === "upload" && this.image) {
      const img = this.image
      const iw = "naturalWidth" in img ? img.naturalWidth || img.width : img.width
      const ih = "naturalHeight" in img ? img.naturalHeight || img.height : img.height
      const scale = Math.max(w / iw, h / ih)
      ctx.drawImage(img, (w - iw * scale) / 2, (h - ih * scale) / 2, iw * scale, ih * scale)
    } else {
      const palettes: Record<string, [string, string, string]> = {
        aurora: ["#0b1f33", "#0e7490", "#0f766e"],
        ocean: ["#020617", "#0c4a6e", "#0e7490"],
        paper: ["#f4efe2", "#c9c2b2", "#3f3f46"],
        neon: ["#050914", "#083344", "#b45309"],
      }
      const [c0, c1, c2] = palettes[p.wallpaper === "upload" ? "aurora" : p.wallpaper] ?? palettes.aurora
      const g = ctx.createLinearGradient(0, 0, w, h)
      g.addColorStop(0, c0)
      g.addColorStop(0.55, c1)
      g.addColorStop(1, c2)
      ctx.fillStyle = g
      ctx.fillRect(0, 0, w, h)
      // drifting blobs
      for (let i = 0; i < 3; i++) {
        const bx = w * (0.3 + 0.25 * i + 0.08 * Math.sin(t * 0.4 + i))
        const by = h * (0.35 + 0.18 * Math.cos(t * 0.33 + i * 1.7))
        const r = Math.min(w, h) * (0.3 + 0.08 * i)
        const rg = ctx.createRadialGradient(bx, by, 0, bx, by, r)
        rg.addColorStop(0, i === 0 ? "rgba(34,211,238,0.35)" : i === 1 ? "rgba(255,255,255,0.18)" : "rgba(8,145,178,0.25)")
        rg.addColorStop(1, "rgba(0,0,0,0)")
        ctx.fillStyle = rg
        ctx.fillRect(0, 0, w, h)
      }
    }
    ctx.restore()
  }

  private paint() {
    const ctx = this.ctx
    const t0 = performance.now()
    const w = this.canvas.width
    const h = this.canvas.height
    const k = this.dpr
    const p = this.params
    this.paintBackground(ctx, w, h)

    // blurred copy
    const off = this.off
    const octx = off.getContext("2d")
    if (octx) {
      this.paintBackground(octx, off.width, off.height)
      // re-draw current background into off (it was drawn separately; good enough)
    }
    const rect = this.panel
    const x = rect.x * k
    const y = rect.y * k
    const rw = rect.w * k
    const rh = rect.h * k
    const r = PANEL_RADIUS_CSS * k
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, rw, rh, r)
    ctx.shadowColor = "rgba(0,0,0,0.28)"
    ctx.shadowBlur = 24 * k
    ctx.shadowOffsetY = 8 * k
    ctx.fillStyle = "rgba(0,0,0,0.01)"
    ctx.fill()
    ctx.shadowColor = "transparent"
    ctx.shadowBlur = 0
    ctx.shadowOffsetY = 0
    ctx.clip()
    ctx.filter = `blur(${Math.max(0, p.blur * 0.6 * k)}px)`
    const t = p.animated && !p.paused ? this.simTime : 0
    const dx = Math.sin(t * 0.8) * p.refraction * 12 * k
    const dy = Math.cos(t * 0.6) * p.refraction * 12 * k
    ctx.drawImage(off, -16 * k + dx, -16 * k + dy, w + 32 * k, h + 32 * k)
    ctx.filter = "none"
    const tone = p.glassTone === "dark" ? "8,12,20" : "240,246,255"
    ctx.fillStyle = `rgba(${tone},${(p.frost * 0.62 + p.tint * 0.16).toFixed(3)})`
    ctx.fillRect(x, y, rw, rh)
    // top sheen + rim
    const sheen = ctx.createLinearGradient(x, y, x, y + rh)
    sheen.addColorStop(0, "rgba(255,255,255,0.14)")
    sheen.addColorStop(0.25, "rgba(255,255,255,0)")
    ctx.fillStyle = sheen
    ctx.fillRect(x, y, rw, rh)
    ctx.restore()
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x + 0.5 * k, y + 0.5 * k, rw - k, rh - k, r)
    const rim = ctx.createLinearGradient(x, y, x + rw, y + rh)
    rim.addColorStop(0, p.glassTone === "dark" ? "rgba(255,255,255,0.4)" : "rgba(255,255,255,0.85)")
    rim.addColorStop(0.5, "rgba(255,255,255,0.08)")
    rim.addColorStop(1, p.glassTone === "dark" ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.12)")
    ctx.lineWidth = Math.max(1, 1.2 * k)
    ctx.strokeStyle = rim
    ctx.stroke()
    ctx.restore()
    if (this.pointerCss.active) {
      ctx.beginPath()
      ctx.arc(this.pointerCss.x * k, this.pointerCss.y * k, 26 * k, 0, Math.PI * 2)
      ctx.strokeStyle = "rgba(34,211,238,0.35)"
      ctx.lineWidth = 2 * k
      ctx.stroke()
    }

    this.workMs = performance.now() - t0
    this.frames += 1
  }

  private sampleInk() {
    try {
      const k = this.dpr
      const rect = this.panel
      const sx = Math.max(0, Math.round((rect.x + rect.w * 0.3) * k))
      const sy = Math.max(0, Math.round((rect.y + rect.h * 0.3) * k))
      const sw = Math.max(4, Math.min(24, Math.round(rect.w * 0.4 * k)))
      const sh = Math.max(4, Math.min(24, Math.round(rect.h * 0.4 * k)))
      const data = this.ctx.getImageData(sx, sy, sw, sh).data
      let sum = 0
      let count = 0
      for (let i = 0; i < sw * sh; i++) {
        const o = i * 4
        sum += relativeLuminance(data[o], data[o + 1], data[o + 2])
        count += 1
      }
      const luminance = count ? sum / count : 0
      const decision = decideInk(luminance)
      this.cb.onInk({
        luminance,
        ink: decision.ink,
        ratio: decision.ratio,
        withBlack: decision.withBlack,
        withWhite: decision.withWhite,
        at: performance.now(),
      })
    } catch {
      /* tainted canvas or zero size */
    }
  }

  private loop = (ts: number) => {
    if (this.disposed) return
    this.raf = requestAnimationFrame(this.loop)
    if (!this.visible || document.hidden) return
    const p = this.params
    const animating = p.animated && !p.paused
    const dt = this.lastTs > 0 ? ts - this.lastTs : 0
    this.lastTs = ts
    if (animating) {
      this.simTime += Math.min(0.1, Math.max(0, dt) / 1000)
      this.paint()
      this.dirty = false
      if (dt > 0 && dt < 250) {
        this.history.push(dt)
        if (this.history.length > 48) this.history.shift()
      }
    } else if (this.dirty || this.frames === 0) {
      this.paint()
      this.dirty = false
    }
    if (ts - this.lastInkAt > 420) {
      this.lastInkAt = ts
      this.sampleInk()
    }
    if (ts - this.lastStatsAt > 200) {
      this.lastStatsAt = ts
      const hist = this.history.slice(-48)
      const frameMs = hist.length ? hist.reduce((a, b) => a + b, 0) / hist.length : 0
      this.cb.onStats({
        kind: "canvas2d",
        fps: frameMs > 0 ? 1000 / frameMs : 0,
        frameMs,
        workMs: this.workMs,
        renderWidth: this.canvas.width,
        renderHeight: this.canvas.height,
        canvasWidth: this.canvas.width,
        canvasHeight: this.canvas.height,
        frames: this.frames,
        guardLevel: 0,
        guardScale: 1,
        blurLevels: 1,
        stages: { capture: 0.3, upload: 0.2, shader: this.workMs * 0.6, composite: this.workMs * 0.4, present: 0.1 },
        animating,
        history: hist,
      })
    }
  }
}

export function createSimEngine(canvas: HTMLCanvasElement, callbacks: SimEngineCallbacks): SimEngine {
  try {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    })
    if (gl) {
      try {
        return new WebGLSimEngine(canvas, gl, callbacks)
      } catch (error) {
        gl.getExtension("WEBGL_lose_context")?.loseContext()
        callbacks.onGuard({
          t: 0,
          layer: "INFO",
          tone: "warn",
          level: 0,
          text: `WebGL2 初始化失败（${(error as Error).message}）→ 回退 Canvas2D`,
        })
      }
    }
  } catch {
    /* fall through */
  }
  const ctx = canvas.getContext("2d")
  if (ctx) return new Canvas2DEngine(canvas, ctx, callbacks)
  // Last resort: a no-op engine so the page never crashes on locked-down browsers.
  return {
    kind: "canvas2d",
    setParams() {},
    setPanel() {},
    setPointer() {},
    setWallpaperImage() {},
    wake() {},
    dispose() {},
  }
}
