export interface PipelineNode {
  id: string
  index: string
  title: string
  mono: string
  summary: string
  devDetail: string
  sources: string[]
}

export const PIPELINE_NODES: PipelineNode[] = [
  {
    id: "scan",
    index: "01",
    title: "Steam / WE 库扫描",
    mono: "SCAN",
    summary:
      "从注册表与 libraryfolders.vdf 合并所有 Steam 库，扫描 workshop 431960 下每个项目的 project.json，提取标题、类型、主文件、预览图与标签。",
    devDetail:
      "steamRoots(): reg query HKCU\\Software\\Valve\\Steam /v SteamPath + 三个默认路径 + 每个库 libraryfolders.vdf 的 \"path\"；cleanPath/normKey 去重。scanLibrary(): 只接受纯数字 workshop id，按标题 localeCompare('zh-Hans-CN') 排序，20 s 缓存。",
    sources: ["src/host/wallpaper-engine.js steamRoots() / scanLibrary() / readProject()", "src/host/run.js"],
  },
  {
    id: "state",
    index: "02",
    title: "配置与进程状态",
    mono: "STATE",
    summary:
      "解析 WE 安装目录 config.json 的 selectedwallpapers 与 recents，匹配库项目得到当前壁纸；用 tasklist 检查 wallpaper64 / wallpaper32 / steam 是否运行。",
    devDetail:
      "readWeConfig() 选第一个带 general 的用户键；selected 取首个能命中库项目的显示器文件。weState() 聚合 installed / installRoot / roots / running / steamRunning / current / items / monitors / recent / configMtime，GET /we?force=1 跳过缓存。",
    sources: ["src/host/wallpaper-engine.js weInstallRoot() / readWeConfig() / weState()"],
  },
  {
    id: "route",
    index: "03",
    title: "三类项目分流",
    mono: "ROUTE",
    summary:
      "视频 → Range 媒体流；网页 → 沙箱镜像；场景 → WebWallGL 场景包；应用 / 其他 → 预览图说明，不进入壁纸渲染链路。",
    devDetail:
      "projectType() 归一化 video / scene / web / app / other；主文件缺失时 scene 回退 scene.pkg、web 回退 index.html。视频走 streamFile()（206/416 语义）；网页走 openWebRoot()+serveWebFile()；场景走 wwglScenes()/wwglManifest()/wwglEntry()。",
    sources: ["src/host/wallpaper-engine.js projectType()", "src/host/wallpaper.js streamFile()", "src/host/web-frame.js", "src/host/webwallgl.js"],
  },
  {
    id: "content",
    index: "04",
    title: "内容管线",
    mono: "MEDIA / WEB / SCENE",
    summary:
      "视频直读媒体；网页在 opaque-origin iframe 里运行并注入垫片；场景由 WebWallGL 解码纹理、翻译着色器、模拟粒子并在 WebGL2 实时渲染。",
    devDetail:
      "WebWallGL 客户端：wwgl-codec（LZ4/TEX/DXT/JPEG）、wwgl-shader（HLSL/Cg→GLSL ES 3.00）、wwgl-scene（场景构建与 preflight unsupported）、wwgl-particle（最多 4000 粒子，sprite/spritetrail/rope 近似）、wwgl-render（WebGL2、MSAA renderbuffer+blit）、wwgl-player（apiBase 默认 /wallpaper-engine，DPR 1.5，1600×900 预算）。",
    sources: ["src/client/wwgl-codec.js · wwgl-shader.js · wwgl-scene.js · wwgl-particle.js · wwgl-render.js · wwgl-player.js"],
  },
  {
    id: "apply",
    index: "05",
    title: "属性、预设与应用",
    mono: "PROPS + APPLY",
    summary:
      "对齐 / 位置 / 翻转 / 倍速 / 音量 / 静音驱动壁纸呈现；网页壁纸属性来自 project.json；applyWeWallpaper() 让正在运行的 WE 切换壁纸。",
    devDetail:
      "wp 默认 { fit: cover, panX: 50, panY: 50, flipX: false, flipY: false, rate: 1, volume: 0, muted: true }；预设最多 24 条，只存参数不含壁纸，导入接受 { wp: {...} } 或直接参数对象。applyWeWallpaper() 只接受数字 id 且必须命中本地扫描结果，调用 wallpaper64.exe -control openWallpaper -file <filePath>。",
    sources: ["src/host/routes.js", "src/host/web-frame.js webProperties()", "src/host/wallpaper-engine.js applyWeWallpaper()"],
  },
]

export type MatrixFilter = "all" | "scan" | "media" | "web" | "scene" | "props" | "audio" | "elysia"

export const MATRIX_FILTERS: { id: MatrixFilter; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "scan", label: "库扫描" },
  { id: "media", label: "视频 / 媒体" },
  { id: "web", label: "网页壁纸" },
  { id: "scene", label: "场景 WebWallGL" },
  { id: "props", label: "属性与预设" },
  { id: "audio", label: "音频" },
  { id: "elysia", label: "elysia 兼容" },
]

export interface MatrixRow {
  id: string
  name: string
  value: string
  module: string
  devNote: string
  filter: Exclude<MatrixFilter, "all">
}

export const FEATURE_MATRIX: MatrixRow[] = [
  { id: "steam", name: "Steam 库根发现", value: "多处安装的 Wallpaper Engine 都能被找到", module: "库扫描", devNote: "注册表 SteamPath + 默认路径 + libraryfolders.vdf path，normKey 去重", filter: "scan" },
  { id: "workshop", name: "工坊项目扫描", value: "自动列出本机所有壁纸与缩略图", module: "库扫描", devNote: "workshop/content/431960/<id>/project.json；预览图路径存在性校验；tags 最多 8 个", filter: "scan" },
  { id: "current", name: "当前壁纸识别", value: "知道桌面上正在播哪一张", module: "库扫描", devNote: "config.json selectedwallpapers 首个命中本地库的显示器文件；recent 最多 16 条", filter: "scan" },
  { id: "process", name: "进程状态", value: "没开 WE 时给出明确提示而不是空转", module: "库扫描", devNote: "tasklist /FI IMAGENAME eq wallpaper64.exe 等，5 s 超时", filter: "scan" },
  { id: "range", name: "Range 媒体流", value: "视频秒开、可拖进度、不整文件下载", module: "视频", devNote: "streamFile(): bytes=start-end、bytes=-N 后缀、越界 416、accept-ranges: bytes", filter: "media" },
  { id: "mime", name: "MIME 嗅探", value: "没有扩展名也能正确解码图片 / 音频 / 视频", module: "视频", devNote: "mimeOf() 读头部魔数（JPEG/PNG/GIF/WebP/WAV/Ogg/FLAC/MP3/MP4/HEIC/AVIF）再退回扩展名", filter: "media" },
  { id: "browser", name: "本地文件浏览器", value: "不装 WE 也能挑本地图片 / 视频当壁纸", module: "视频", devNote: "listDirectory(): 盘符根 → 逐级目录，只列媒体扩展名，单目录最多 400 文件", filter: "media" },
  { id: "weapply", name: "让 WE 切换壁纸", value: "场景壁纸仍可用原版 WE 播放", module: "应用", devNote: "wallpaper64.exe -control openWallpaper -file <filePath>；id 仅来自自身扫描", filter: "media" },
  { id: "mirror", name: "单文件夹镜像", value: "网页壁纸能离线加载自己的资源", module: "网页", devNote: "openWebRoot() 校验位于 workshop 且含 index.html；一次只开放一个目录", filter: "web" },
  { id: "opaque", name: "opaque-origin 沙箱", value: "第三方网页碰不到主页面与磁盘", module: "网页", devNote: "iframe 不带 allow-same-origin；宿主只读；越界 403；未知类型 octet-stream + nosniff", filter: "web" },
  { id: "shim", name: "运行时垫片", value: "依赖 localStorage 的网页壁纸不再白屏", module: "网页", devNote: "注入内存版 localStorage/sessionStorage、错误与 unhandledrejection 转发 __log", filter: "web" },
  { id: "webprops", name: "网页属性 schema", value: "网页壁纸自己的开关 / 滑条也能在面板里调", module: "网页", devNote: "webProperties(): project.json general.properties → bool/slider/combo/color/text，按 order 排序", filter: "web" },
  { id: "pkg", name: "scene.pkg 按条目读取", value: "1 GB+ 场景包也能秒开", module: "场景", devNote: "PKGV* 表解析 + 按 offset 定位读取；表 ≤64 MB、条目 ≤512 MB、scene.json ≤16 MB", filter: "scene" },
  { id: "loose", name: "散装场景目录", value: "未打包的工程目录也能直接渲染", module: "场景", devNote: "readLooseTable() 遍历 scene.json 所在目录；realpath 限制在项目根内", filter: "scene" },
  { id: "codec", name: "纹理与压缩解码", value: "支持 WE 私有纹理格式", module: "场景", devNote: "LZ4 字面量/匹配、TEXV/TEXB、RGBA mip、DXT、JPEG；超限纹理按 maxTextureSide 降采样", filter: "scene" },
  { id: "shader", name: "着色器翻译", value: "HLSL/Cg 风格特效在浏览器 WebGL2 跑起来", module: "场景", devNote: "HLSL_TYPES 映射、mul 交换操作数保持列向量语义、#define lerp/frac/saturate/atan2 等", filter: "scene" },
  { id: "particles", name: "粒子系统", value: "场景里的粒子 / 拖尾 / 绳索近似呈现", module: "场景", devNote: "maxCount 钳到 4000；不支持的 operator / renderer 记入 unsupported", filter: "scene" },
  { id: "msaa", name: "WebGL2 MSAA", value: "高质量场景边缘更干净", module: "场景", devNote: "renderbufferStorageMultisample + MAX_SAMPLES + blitFramebuffer；player msaa 默认 1", filter: "scene" },
  { id: "wp", name: "属性面板语义", value: "对齐 / 平移 / 翻转 / 倍速 / 音量 / 静音即时生效", module: "属性", devNote: "wp 默认值见 site.ts WP_PARAMS；muted 只切属性不重载视频", filter: "props" },
  { id: "presets", name: "预设导入导出", value: "一组参数可以存下来、带走、粘贴回来", module: "属性", devNote: "最多 24 条；接受 { wp: {...} } 或直接对象；只存参数不含壁纸", filter: "props" },
  { id: "loopback", name: "Electron loopback", value: "音频响应型网页壁纸拿到系统声音", module: "音频", devNote: "setDisplayMediaRequestHandler: video=screen 源, audio='loopback', useSystemPicker=false", filter: "audio" },
  { id: "spectrum", name: "128-bin 频谱推送", value: "频谱可视化低延迟更新", module: "音频", devNote: "lg-audio.exe 输出 128 个 0..1 值；SSE 推送，400 ms 心跳 event: idle；有 250 ms 新鲜度判断", filter: "audio" },
  { id: "yuyu-audio", name: "音频响应壁纸音频桥（含音域回响）", value: "音频响应网页壁纸拿到 128 段频谱，没授权也能用合成谱动起来", module: "音域回响", devNote: "we-audio.js createWebWallpaperBridge：/audio/stream SSE → 16 ms 轮询 → getDisplayMedia + AnalyserNode(fftSize 256) → 垫片合成谱", filter: "audio" },
  { id: "yuyu-scheme", name: "网页壁纸自有明暗开关", value: "壁纸自带浅色 / 深色开关时，玻璃与文字跟随它切换", module: "音域回响", devNote: "detectYuyuScheme 读 light/day/bright 布尔属性；resolveWallpaperScheme 亮度迟滞 0.42/0.5；paneModeForScheme / inkForScheme 取反", filter: "audio" },
  { id: "webprops-panel", name: "网页壁纸自有属性面板", value: "网页壁纸 project.json 里的开关 / 滑条 / 颜色都能直接调", module: "网页", devNote: "/web/props 或上传文件夹 project.json → bool/slider/combo/color/text → postMessage props → applyUserProperties", filter: "web" },
  { id: "compat", name: "elysia 只读检测", value: "装了 elysia395 插件时能展示其配置", module: "兼容", devNote: "profile manifest 与 node_modules 双路径探测；elysiaSettingsSnapshot 仅 readFile + stat", filter: "elysia" },
  { id: "normalize", name: "配置归一化", value: "未知版本字段也能安全展示", module: "兼容", devNote: "normalizeElysiaConfig: settings 命名空间或旧版根对象；按 look/playback/glass/library/other 分组", filter: "elysia" },
]

export const MODULES: { path: string; role: string; origin: string }[] = [
  { path: "src/host/wallpaper-engine.js", role: "Steam/WE 库扫描、配置解析、apply、媒体与目录浏览、elysia 检测", origin: "host/wallpaper-engine.js" },
  { path: "src/host/wallpaper.js", role: "detectWallpaper、MIME/kind、Range streamFile", origin: "host/wallpaper.js" },
  { path: "src/host/web-frame.js", role: "网页壁纸镜像、垫片、属性 schema、日志", origin: "host/web-frame.js" },
  { path: "src/host/webwallgl.js", role: "PKGV 包表、manifest、按条目读取", origin: "host/webwallgl.js" },
  { path: "src/host/elysia-compat.js", role: "elysia395 配置只读归一化", origin: "host/elysia-compat.js" },
  { path: "src/host/audio.js", role: "loopback 应答与 128-bin 频谱 SSE", origin: "host/audio.js" },
  { path: "src/host/routes.js", role: "壁纸宿主路由表与 registerWallpaperHost()", origin: "index.js 壁纸路由块（整理为 Fetch 路由表）" },
  { path: "src/client/wwgl-*.js", role: "WebWallGL 解码 / 着色器 / 场景 / 粒子 / 渲染 / 播放器", origin: "client/src/17–21-wwgl-*.js" },
  { path: "src/client/we-client.js", role: "宿主路由的轻量 fetch 客户端", origin: "新：封装 13-we.js 的路由调用" },
  { path: "examples/server.mjs", role: "独立 Node 宿主示例（npm run host）", origin: "新" },
]
