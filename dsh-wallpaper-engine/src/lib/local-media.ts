/**
 * Browser-local storage and scene-package helpers for the interactive demo.
 *
 * - Uploaded wallpapers (video / web folder / scene.pkg / loose scene folder)
 *   are stored in IndexedDB (`dsh-we-local`) so they survive a refresh on this
 *   machine.
 * - Web wallpapers and scene packages are served back to the page through the
 *   service worker (`public/sw.js`) under the virtual prefix `./__local/`.
 * - The scene.pkg table parser mirrors DSH-Wallpaper-Engine host/webwallgl.js
 *   (PKGV magic, little-endian entries, positional slices from the Blob).
 */

export const LOCAL_DB_NAME = "dsh-we-local"
const DB_VERSION = 1

export type UploadKind = "video" | "web" | "scene"

export interface WebPropOption {
  label: string
  value: unknown
}

export interface WebProp {
  key: string
  type: "bool" | "slider" | "combo" | "color" | "text"
  text: string
  order: number
  min?: number
  max?: number
  step?: number
  value: unknown
  options?: WebPropOption[]
}

export interface LocalUpload {
  id: string
  kind: UploadKind
  name: string
  size: number
  createdAt: number
  files: number
  sceneTitle?: string
  /** Web wallpaper package.json property schema, when the folder ships project.json. */
  webProps?: WebProp[]
}

/**
 * Parse a Wallpaper Engine project.json into the property schema used by the
 * host route /web/props (same rules as DSH-Wallpaper-Engine host/web-frame.js).
 */
export function parseWebProperties(raw: string): WebProp[] {
  try {
    const project = JSON.parse(raw) as { general?: { properties?: Record<string, unknown> }; properties?: Record<string, unknown>; title?: string }
    const source = (project?.general?.properties || project?.properties || {}) as Record<string, Record<string, unknown>>
    const props: WebProp[] = []
    for (const propKey of Object.keys(source)) {
      const meta = source[propKey]
      if (!meta || typeof meta !== "object") continue
      const type = String((meta as { type?: unknown }).type ?? "").toLowerCase()
      if (type === "text" && !String((meta as { text?: unknown }).text ?? "").trim()) continue
      const entry: WebProp = {
        key: String(propKey),
        type: "text",
        text: String((meta as { text?: unknown }).text ?? propKey),
        order: Number((meta as { order?: unknown }).order ?? (meta as { index?: unknown }).index ?? 0),
        value: null,
      }
      if (type === "slider") {
        entry.type = "slider"
        entry.min = Number((meta as { min?: unknown }).min ?? 0)
        entry.max = Number((meta as { max?: unknown }).max ?? 1)
        entry.step = Number((meta as { step?: unknown }).step ?? 0.01) || 0.01
        const value = Number((meta as { value?: unknown }).value ?? entry.min)
        entry.value = Number.isFinite(value) ? value : entry.min
      } else if (type === "bool") {
        entry.type = "bool"
        entry.value = (meta as { value?: unknown }).value === true
      } else if (type === "combo") {
        entry.type = "combo"
        entry.value = (meta as { value?: unknown }).value ?? null
        const options = (meta as { options?: unknown }).options
        entry.options = Array.isArray(options)
          ? options
              .filter((option) => option && typeof option === "object" && (option as { value?: unknown }).value !== undefined)
              .map((option) => ({ label: String((option as { label?: unknown }).label ?? (option as { value?: unknown }).value), value: (option as { value?: unknown }).value }))
          : []
      } else if (type === "color") {
        entry.type = "color"
        entry.value = String((meta as { value?: unknown }).value ?? "1 1 1")
      } else if (type === "text") {
        entry.type = "text"
        entry.value = null
      } else {
        continue
      }
      props.push(entry)
    }
    props.sort((left, right) => left.order - right.order || left.key.localeCompare(right.key))
    return props
  } catch {
    return []
  }
}

export interface PackageEntry {
  name: string
  offset: number
  size: number
}

export interface PackageRecord {
  kind: "pkg" | "dir"
  blobKey?: string
  dataStart?: number
  entries: PackageEntry[]
  sceneJson: string
  title?: string
}

export interface StoredFile {
  blob: Blob
  type: string
  size: number
}

export function fileKey(id: string, path: string): string {
  return `${id}::${path}`
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("当前浏览器不支持 IndexedDB"))
      return
    }
    const request = indexedDB.open(LOCAL_DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains("uploads")) db.createObjectStore("uploads")
      if (!db.objectStoreNames.contains("files")) db.createObjectStore("files")
      if (!db.objectStoreNames.contains("packages")) db.createObjectStore("packages")
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error("IndexedDB open failed"))
  })
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"))
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"))
  })
}

function reqResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"))
  })
}

export async function putUpload(upload: LocalUpload): Promise<void> {
  const db = await openDb()
  const tx = db.transaction("uploads", "readwrite")
  tx.objectStore("uploads").put(upload, upload.id)
  await txDone(tx)
}

export async function listUploads(): Promise<LocalUpload[]> {
  try {
    const db = await openDb()
    const tx = db.transaction("uploads", "readonly")
    const values = await reqResult(tx.objectStore("uploads").getAll() as IDBRequest<LocalUpload[]>)
    return values.sort((a, b) => b.createdAt - a.createdAt)
  } catch {
    return []
  }
}

export async function putStoredFile(id: string, path: string, blob: Blob, type?: string): Promise<void> {
  const db = await openDb()
  const tx = db.transaction("files", "readwrite")
  const stored: StoredFile = { blob, type: type || blob.type || "application/octet-stream", size: blob.size }
  tx.objectStore("files").put(stored, fileKey(id, path))
  await txDone(tx)
}

export async function getStoredFile(id: string, path: string): Promise<StoredFile | null> {
  const db = await openDb()
  const tx = db.transaction("files", "readonly")
  const value = await reqResult(tx.objectStore("files").get(fileKey(id, path)) as IDBRequest<StoredFile | undefined>)
  return value ?? null
}

export async function putPackage(id: string, record: PackageRecord): Promise<void> {
  const db = await openDb()
  const tx = db.transaction("packages", "readwrite")
  tx.objectStore("packages").put(record, id)
  await txDone(tx)
}

export async function getPackage(id: string): Promise<PackageRecord | null> {
  const db = await openDb()
  const tx = db.transaction("packages", "readonly")
  const value = await reqResult(tx.objectStore("packages").get(id) as IDBRequest<PackageRecord | undefined>)
  return value ?? null
}

export async function deleteUpload(id: string): Promise<void> {
  const db = await openDb()
  const tx = db.transaction(["uploads", "files", "packages"], "readwrite")
  tx.objectStore("uploads").delete(id)
  tx.objectStore("packages").delete(id)
  const files = tx.objectStore("files")
  const prefix = `${id}::`
  await new Promise<void>((resolve, reject) => {
    const cursorReq = files.openCursor()
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result
      if (!cursor) {
        resolve()
        return
      }
      if (typeof cursor.key === "string" && cursor.key.startsWith(prefix)) cursor.delete()
      cursor.continue()
    }
    cursorReq.onerror = () => reject(cursorReq.error ?? new Error("cursor failed"))
  })
  await txDone(tx)
}

export function makeUploadId(): string {
  return `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B"
  const units = ["B", "KB", "MB", "GB"]
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`
}

export function mimeForPath(name: string, fallback?: string): string {
  const lower = String(name).toLowerCase()
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html; charset=utf-8"
  if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "text/javascript; charset=utf-8"
  if (lower.endsWith(".css")) return "text/css; charset=utf-8"
  if (lower.endsWith(".json")) return "application/json; charset=utf-8"
  if (lower.endsWith(".txt")) return "text/plain; charset=utf-8"
  if (lower.endsWith(".svg")) return "image/svg+xml"
  if (lower.endsWith(".png")) return "image/png"
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg"
  if (lower.endsWith(".webp")) return "image/webp"
  if (lower.endsWith(".gif")) return "image/gif"
  if (lower.endsWith(".mp4")) return "video/mp4"
  if (lower.endsWith(".webm")) return "video/webm"
  if (lower.endsWith(".mp3")) return "audio/mpeg"
  if (lower.endsWith(".ogg")) return "audio/ogg"
  if (lower.endsWith(".wav")) return "audio/wav"
  if (lower.endsWith(".woff2")) return "font/woff2"
  if (lower.endsWith(".wasm")) return "application/wasm"
  if (fallback) return fallback
  return "application/octet-stream"
}

/* ───────────────────────── scene.pkg parser (browser port) ───────────────────────── */

const MAX_TABLE = 64 * 1024 * 1024
const MAX_ENTRY = 512 * 1024 * 1024
const MAX_SCENE = 16 * 1024 * 1024

interface ParsedTable {
  dataStart: number
  entries: Map<string, PackageEntry>
  order: PackageEntry[]
}

function parseTable(buffer: Uint8Array): ParsedTable | null {
  if (buffer.length < 12) return null
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength)
  let pointer = 0
  const magicLength = view.getUint32(pointer, true)
  pointer += 4
  if (magicLength < 4 || magicLength > 64) return null
  if (pointer + magicLength + 4 > buffer.length) return null
  let magic = ""
  for (let i = 0; i < magicLength; i += 1) magic += String.fromCharCode(buffer[pointer + i])
  if (!/^PKGV\d+/.test(magic)) throw new Error("不是 Wallpaper Engine 场景包：" + magic)
  pointer += magicLength
  const count = view.getUint32(pointer, true)
  pointer += 4
  if (count > 2_000_000) throw new Error("scene.pkg 条目数量不合理")
  const entries = new Map<string, PackageEntry>()
  const order: PackageEntry[] = []
  const decoder = new TextDecoder()
  for (let index = 0; index < count; index += 1) {
    if (pointer + 4 > buffer.length) return null
    const nameLength = view.getUint32(pointer, true)
    pointer += 4
    if (nameLength > 4096) throw new Error("scene.pkg 条目名过长")
    if (pointer + nameLength + 8 > buffer.length) return null
    const name = decoder.decode(buffer.subarray(pointer, pointer + nameLength))
    pointer += nameLength
    const offset = view.getUint32(pointer, true)
    pointer += 4
    const size = view.getUint32(pointer, true)
    pointer += 4
    const entry = { name, offset, size }
    entries.set(name.toLowerCase(), entry)
    order.push(entry)
  }
  return { dataStart: pointer, entries, order }
}

function sceneTitleOf(sceneJson: string): string | undefined {
  try {
    const parsed = JSON.parse(sceneJson)
    const title = parsed?.title ?? parsed?.project?.title ?? parsed?.general?.title
    return typeof title === "string" && title ? title : undefined
  } catch {
    return undefined
  }
}

export async function parseScenePkg(blob: Blob): Promise<PackageRecord> {
  const size = blob.size
  let length = Math.min(Math.max(size, 4096), 4 * 1024 * 1024)
  for (;;) {
    const buffer = new Uint8Array(await blob.slice(0, Math.min(length, size)).arrayBuffer())
    const parsed = parseTable(buffer)
    if (parsed) {
      for (const entry of parsed.order) {
        if (entry.size > MAX_ENTRY) throw new Error("scene.pkg 条目过大：" + entry.name)
        if (parsed.dataStart + entry.offset + entry.size > size) throw new Error("scene.pkg 条目越界：" + entry.name)
      }
      const sceneEntry = parsed.entries.get("scene.json")
      if (!sceneEntry) throw new Error("场景包缺少 scene.json")
      if (sceneEntry.size > MAX_SCENE) throw new Error("scene.json 过大")
      const start = parsed.dataStart + sceneEntry.offset
      const sceneJson = await blob.slice(start, start + sceneEntry.size).text()
      return {
        kind: "pkg",
        dataStart: parsed.dataStart,
        entries: parsed.order.map((entry) => ({ name: entry.name, offset: entry.offset, size: entry.size })),
        sceneJson,
        title: sceneTitleOf(sceneJson),
      }
    }
    if (length >= MAX_TABLE || length >= size) throw new Error("scene.pkg 包表不完整或过大")
    length = Math.min(length * 2, MAX_TABLE, size)
  }
}

/* ───────────────────────── WebWallGL script loader ───────────────────────── */

const WWGL_FILES = ["wwgl-codec.js", "wwgl-shader.js", "wwgl-scene.js", "wwgl-particle.js", "wwgl-render.js", "wwgl-player.js"]

interface WwglApi {
  Player?: new (container: HTMLElement, options?: Record<string, unknown>) => {
    load(sceneId: string): Promise<unknown>
    on(type: string, fn: (value: unknown) => void): void
    dispose(): void
    pause?(): void
    resume?(): void
    setPaused?(value: boolean): void
    measure?(): void
    resize?(): void
  }
  createPlayer?: (container: HTMLElement, options?: Record<string, unknown>) => unknown
}

declare global {
  interface Window {
    __DSH_WWGL?: WwglApi
  }
}

let wwglPromise: Promise<WwglApi> | null = null

export function loadWwgl(): Promise<WwglApi> {
  if (window.__DSH_WWGL?.Player) return Promise.resolve(window.__DSH_WWGL)
  if (wwglPromise) return wwglPromise
  wwglPromise = (async () => {
    for (const file of WWGL_FILES) {
      await new Promise<void>((resolve, reject) => {
        const existing = document.querySelector<HTMLScriptElement>(`script[data-wwgl="${file}"]`)
        if (existing) {
          if (existing.dataset.loaded === "1") {
            resolve()
            return
          }
          existing.addEventListener("load", () => resolve())
          existing.addEventListener("error", () => reject(new Error(`无法加载 WebWallGL 脚本 ${file}`)))
          return
        }
        const script = document.createElement("script")
        script.src = new URL(`wwgl/${file}`, document.baseURI).href
        script.dataset.wwgl = file
        script.onload = () => {
          script.dataset.loaded = "1"
          resolve()
        }
        script.onerror = () => reject(new Error(`无法加载 WebWallGL 脚本 ${file}`))
        document.head.appendChild(script)
      })
    }
    const api = window.__DSH_WWGL
    if (!api?.Player) throw new Error("WebWallGL 初始化失败")
    return api
  })()
  return wwglPromise
}

/* ───────────────────────── Service Worker for uploaded web/scene ───────────────────────── */

let swPromise: Promise<ServiceWorkerRegistration | null> | null = null

export function registerLocalServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return Promise.resolve(null)
  if (swPromise) return swPromise
  swPromise = (async () => {
    try {
      const swUrl = new URL("sw.js", document.baseURI).href
      const scope = new URL("./", document.baseURI).pathname
      const reg = await navigator.serviceWorker.register(swUrl, { scope })
      await navigator.serviceWorker.ready
      // On the very first install the worker claims this page in `activate`;
      // wait briefly so virtual __local URLs requested right away are intercepted.
      if (!navigator.serviceWorker.controller) {
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 1500)
          navigator.serviceWorker.addEventListener(
            "controllerchange",
            () => {
              window.clearTimeout(timer)
              resolve()
            },
            { once: true },
          )
        })
      }
      return reg
    } catch (error) {
      console.warn("[demo] service worker registration failed", error)
      swPromise = null
      return null
    }
  })()
  return swPromise
}

/** Absolute URL under the site's virtual `./__local/` prefix served by the service worker. */
export function localVirtualUrl(path: string): string {
  return new URL(`__local/${path.replace(/^\/+/, "")}`, document.baseURI).href
}


/* ───────────────────────── thumbnail helpers ───────────────────────── */

/** Draw a source canvas/video frame into a 480×300 cover thumbnail Blob (JPEG). */
export function thumbnailFromCanvas(source: HTMLCanvasElement, sw = source.width, sh = source.height): Promise<Blob | null> {
  try {
    if (!sw || !sh) return Promise.resolve(null)
    const canvas = document.createElement("canvas")
    canvas.width = 480
    canvas.height = 300
    const ctx = canvas.getContext("2d")
    if (!ctx) return Promise.resolve(null)
    const scale = Math.max(480 / sw, 300 / sh)
    const dw = sw * scale
    const dh = sh * scale
    ctx.drawImage(source, (480 - dw) / 2, (300 - dh) / 2, dw, dh)
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.82))
  } catch {
    return Promise.resolve(null)
  }
}

/** Grab a frame from a video Blob as a 480×300 thumbnail. */
export function generateVideoThumbnail(blob: Blob): Promise<Blob | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob)
    const video = document.createElement("video")
    video.muted = true
    video.playsInline = true
    video.preload = "auto"
    let done = false
    let fallback = 0
    const finish = (result: Blob | null) => {
      if (done) return
      done = true
      window.clearTimeout(timer)
      window.clearTimeout(fallback)
      video.removeAttribute("src")
      try {
        video.load()
      } catch {
        /* ignore */
      }
      URL.revokeObjectURL(url)
      resolve(result)
    }
    const timer = window.setTimeout(() => finish(null), 6000)
    const capture = () => {
      if (done) return
      if (!video.videoWidth || !video.videoHeight) {
        finish(null)
        return
      }
      try {
        const canvas = document.createElement("canvas")
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        const ctx = canvas.getContext("2d")
        if (!ctx) {
          finish(null)
          return
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        void thumbnailFromCanvas(canvas, canvas.width, canvas.height).then(finish)
      } catch {
        finish(null)
      }
    }
    video.onloadeddata = () => {
      try {
        const duration = Number.isFinite(video.duration) ? video.duration : 0
        video.currentTime = duration > 0 ? Math.min(0.2, Math.max(0.01, duration * 0.1)) : 0
      } catch {
        capture()
      }
      fallback = window.setTimeout(capture, 1200)
    }
    video.onseeked = capture
    video.onerror = () => finish(null)
    video.src = url
    video.load()
  })
}
