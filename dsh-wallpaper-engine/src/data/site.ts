export const ENGINE = {
  name: "dsh-wallpaper-engine",
  title: "DSH Wallpaper Engine",
  version: "1.1.0",
  versionDisplay: "v1.1.0",
  license: "Apache-2.0",
  description:
    "Wallpaper engine core extracted from DSH-Theme-Engine: Steam / Wallpaper Engine library bridge, video / web / scene project handling, opaque-origin web wallpaper sandbox, WebWallGL scene package reader and WebGL2 renderer, media streaming, audio loopback and read-only elysia395 compatibility.",
  repoUrl: "https://github.com/ShuoweiFu/DSH-Wallpaper-Engine",
  sourceRepoUrl: "https://github.com/ShuoweiFu/DSH-Theme-Engine",
  sourceVersionDisplay: "v.26.12.13.195053",
  elysiaRepoUrl: "https://github.com/elysia395/dsh-wallpaper-engine",
  extractedAt: "2026-12-19",
} as const

export const LIBRARY = ENGINE
export const VERSION = ENGINE.version
export const VERSION_DISPLAY = ENGINE.versionDisplay
export const LICENSE = ENGINE.license
export const GITHUB_URL = ENGINE.repoUrl
export const SOURCE_GITHUB_URL = ENGINE.sourceRepoUrl
export const ELYSIA_URL = ENGINE.elysiaRepoUrl

export interface NavItem {
  to: string
  label: string
  mono: string
}

export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "首页", mono: "HOME" },
  { to: "/demo", label: "交互演示", mono: "DEMO" },
  { to: "/compare", label: "对比 elysia395", mono: "COMPARE" },
  { to: "/features", label: "特性与架构", mono: "FEATURES" },
  { to: "/docs", label: "技术文档", mono: "DOCS" },
  { to: "/changelog", label: "更新日志", mono: "CHANGELOG" },
]

export const HERO = {
  eyebrow: "SYS.00 / WALLPAPER ENGINE CORE FOR WEB UI",
  title: "DSH Wallpaper Engine",
  tagline: "把 Wallpaper Engine 壁纸带进任何 Web 界面。",
  subtitle:
    "从 DSH Theme Engine 提取的壁纸引擎核心：Steam / Wallpaper Engine 库扫描与切换、视频 / 网页 / 场景三类项目分流、opaque-origin 网页壁纸沙箱、WebWallGL 场景读取与 WebGL2 渲染、Range 媒体流、128-bin 音频频谱与只读 elysia395 兼容视图。",
  cloneCommand: "git clone https://github.com/ShuoweiFu/DSH-Wallpaper-Engine.git",
  snippet: `import { registerWallpaperHost } from "./src/host/routes.js";

const dispose = registerWallpaperHost(ctx.webServer, {
  basePath: "/wallpaper-engine", // 默认；DSH Theme Engine 用 /liquid-glass
});

// GET /wallpaper-engine/we → 库状态与当前壁纸
// POST /wallpaper-engine/we/apply { id } → 让 WE 切换壁纸
// GET /wallpaper-engine/wwgl/scenes → 可交给 WebWallGL 的场景项目`,
}

export interface ProblemItem {
  id: string
  index: string
  label: string
  title: string
  body: string
  answer: string
  metric: string
  metricLabel: string
  source: string
}

export const PROBLEMS: ProblemItem[] = [
  {
    id: "types",
    index: "P.01",
    label: "三种壁纸，三套处理",
    title: "视频能直接读，网页和场景却没有现成文件",
    body: "同是 Wallpaper Engine 壁纸：视频项目指向一个媒体文件，网页项目是一个文件夹，场景项目打包成 scene.pkg——不能用一条链路硬套。",
    answer: "项目分流引擎",
    metric: "3 类",
    metricLabel: "视频 Range · 网页沙箱 · 场景 WebWallGL",
    source: "src/host/wallpaper-engine.js · src/host/web-frame.js · src/client/wwgl-scene.js",
  },
  {
    id: "sandbox",
    index: "P.02",
    label: "网页壁纸不可信",
    title: "第三方 HTML 不能碰本页 DOM、Cookie 与磁盘",
    body: "网页壁纸大多是第三方脚本，还依赖 localStorage 与 WE 的属性 / 音频 API；直接放进主页面等于把整个界面交给它。",
    answer: "opaque-origin 沙箱镜像",
    metric: "1 文件夹",
    metricLabel: "无 allow-same-origin · 只读镜像 · 内存存储垫片",
    source: "src/host/web-frame.js",
  },
  {
    id: "scene",
    index: "P.03",
    label: "场景包又大又私有",
    title: "scene.pkg 超过 1 GB，还有私有 TEX 与 HLSL 风格着色器",
    body: "整包载入会撑爆内存；纹理是 TEX/DXT/LZ4 容器，着色器是 HLSL/Cg 风格，还夹带粒子、文本与效果链。",
    answer: "按条目读取 + WebWallGL 精简实时渲染",
    metric: "512 MB",
    metricLabel: "单条目上限 · 64 MB 包表 · 16 MB scene.json",
    source: "src/host/webwallgl.js · src/client/wwgl-codec.js · src/client/wwgl-shader.js",
  },
]

export interface CapabilityCard {
  index: string
  title: string
  summary: string
  mono: string
  source: string
}

export const CAPABILITIES: CapabilityCard[] = [
  {
    index: "01",
    title: "Steam / WE 库扫描",
    summary: "注册表 SteamPath + libraryfolders.vdf 合并库根，扫描 workshop 431960 的 project.json，去重排序并标记当前壁纸。",
    mono: "LIBRARY BRIDGE",
    source: "src/host/wallpaper-engine.js steamRoots() / scanLibrary()",
  },
  {
    index: "02",
    title: "三类项目分流",
    summary: "视频走 Range 流式媒体；网页走沙箱镜像；场景走 WebWallGL；应用类只显示预览图与说明。",
    mono: "PROJECT ROUTING",
    source: "src/host/wallpaper-engine.js readProject() / weState()",
  },
  {
    index: "03",
    title: "网页壁纸沙箱",
    summary: "一次只镜像一个 workshop 文件夹，路径前缀约束 + 扩展名白名单；注入内存存储、WE 属性与音频运行时垫片。",
    mono: "WEB SANDBOX",
    source: "src/host/web-frame.js openWebRoot() / serveWebFile()",
  },
  {
    index: "04",
    title: "WebWallGL 场景引擎",
    summary: "宿主按条目读取 PKGV 包表；客户端解 LZ4/TEX/DXT/JPEG，翻译 HLSL/Cg → GLSL ES 3.00，WebGL2 渲染与 MSAA。",
    mono: "WEBWALLGL",
    source: "src/host/webwallgl.js · src/client/wwgl-*.js",
  },
  {
    index: "05",
    title: "属性面板与预设",
    summary: "对齐方式、位置、翻转、倍速、音量、静音与恢复默认；网页壁纸从 project.json 生成属性 schema；预设最多 24 条。",
    mono: "PROPERTIES + PRESETS",
    source: "src/host/web-frame.js webProperties() · 宿主路由",
  },
  {
    index: "06",
    title: "Range 媒体流",
    summary: "streamFile() 支持 bytes=start-end、后缀范围 bytes=-N 与越界 416；视频、音频、动态图都能 seek。",
    mono: "HTTP RANGE",
    source: "src/host/wallpaper.js streamFile() / mimeOf()",
  },
  {
    index: "07",
    title: "音频 loopback 与频谱",
    summary: "Electron getDisplayMedia 应答为系统 loopback；可选 lg-audio.exe 输出 128 bins，经 SSE 推送并带空闲心跳。",
    mono: "AUDIO RUNTIME",
    source: "src/host/audio.js installLoopback() / streamSpectrum()",
  },
  {
    index: "08",
    title: "elysia395 只读兼容",
    summary: "检测兄弟壁纸插件并只读其 config.json 做分组快照；从不写入、不导入其模块，不写任何配置文件。",
    mono: "ELYSIA COMPAT",
    source: "src/host/elysia-compat.js · src/host/wallpaper-engine.js elysiaEngineStatus()",
  },
]

export interface StepItem {
  index: string
  title: string
  body: string
  mono: string
  code?: string
}

export const STEPS: StepItem[] = [
  {
    index: "01",
    title: "挂载宿主路由",
    body: "一行 registerWallpaperHost(webServer) 把 /we、/wwgl、/web、/media、/audio、/elysia 等路由挂到兼容 webServer.register 的宿主；也可直接跑 examples/server.mjs。",
    mono: "MOUNT",
    code: 'registerWallpaperHost(ctx.webServer, { basePath: "/wallpaper-engine" });',
  },
  {
    index: "02",
    title: "扫描与分流",
    body: "宿主读取 Steam 库与 WE 配置，返回 items 列表与 current；面板按 video / web / scene / app 类型决定处理方式。",
    mono: "SCAN + ROUTE",
    code: "const client = createWeClient();\nconst state = await client.state(); // items / current / installed",
  },
  {
    index: "03",
    title: "消费壁纸",
    body: "视频用 /media 或 /we/preview 的 Range URL；网页用 /web/open + 沙箱 iframe；场景用 WebWallGL Player 加载 /wwgl/manifest。",
    mono: "CONSUME",
    code: "const player = new window.__DSH_WWGL.Player(container, {\n  apiBase: \"/wallpaper-engine\"\n});\nawait player.load(sceneId);",
  },
]

export const REQUIREMENTS = [
  { item: "Node.js", value: "≥ 20（宿主模块零 npm 依赖；示例宿主仅用 node:http）" },
  { item: "系统", value: "库扫描 / config.json / 切换壁纸需要 Windows + Steam + Wallpaper Engine" },
  { item: "浏览器", value: "网页壁纸沙箱需 modern iframe；WebWallGL 场景渲染需 WebGL2" },
  { item: "音频", value: "loopback 需 Electron 主进程；128-bin 频谱需宿主提供 lg-audio.exe（本仓库不带二进制）" },
  { item: "许可", value: `${LICENSE} · 与 elysia395/dsh-wallpaper-engine（MIT）是两个独立项目` },
]

export interface ProjectTypeRow {
  type: string
  route: string
  handling: string
  note: string
}

export const PROJECT_TYPES: ProjectTypeRow[] = [
  {
    type: "video",
    route: "/media?path= · /we/preview?id=",
    handling: "从 project.json 解析媒体文件，HTTP Range 206 流式返回，渲染端可直接 seek 到任意帧，不经过 Wallpaper Engine 进程。",
    note: "支持 mp4 / webm / mkv / mov / m4v；本地视频与图片走同一属性面板。",
  },
  {
    type: "web",
    route: "/web/open?dir= → /web/…",
    handling: "宿主只镜像一个 workshop 文件夹到无 allow-same-origin 的沙箱 iframe；注入内存存储垫片、错误转发、WE 属性与音频运行时；从 project.json 生成属性 schema。",
    note: "未知扩展名以 application/octet-stream + nosniff 返回；单文件上限 96 MB；越界路径 403。",
  },
  {
    type: "scene",
    route: "/wwgl/scenes · /wwgl/manifest · /wwgl/entry",
    handling: "宿主解析 scene.pkg 的 PKGV 表（或散装场景目录），客户端 WebWallGL 按需拉取条目、解码纹理、翻译着色器并在 WebGL2 实时渲染。",
    note: "精简子集：常见图像层、文本、粒子、常用材质与效果链；不保证 puppet/骨骼、完整 SceneScript 生命周期与全部效果语义。",
  },
  {
    type: "app / other",
    route: "/we/preview?id=",
    handling: "有预览图时只以预览图形式展示并说明无法直接应用；没有预览图时给出提示。",
    note: "不会尝试把应用程序项目塞进壁纸渲染链路。",
  },
]

export interface ParamRow {
  name: string
  range: string
  def: string
  note: string
}

export const WP_PARAMS: ParamRow[] = [
  { name: "fit", range: "cover / contain / stretch / pixel", def: "cover", note: "对齐方式；pixel 只放大不插值，适合像素画" },
  { name: "panX / panY", range: "0–100", def: "50 / 50", note: "任意对齐方式下平移，50/50 为居中" },
  { name: "flipX / flipY", range: "开 / 关", def: "关", note: "水平 / 垂直镜像" },
  { name: "rate", range: "0.25–2.00×", def: "1", note: "视频壁纸与动态图的播放倍率" },
  { name: "volume", range: "0–1", def: "0", note: "壁纸自带音轨音量" },
  { name: "muted", range: "开 / 关", def: "开", note: "只切 muted，不重新加载视频，所以不会闪一下" },
]

export interface RouteRow {
  method: string
  path: string
  desc: string
}

export const ROUTES: RouteRow[] = [
  { method: "GET", path: "/we", desc: "库状态：installed / installRoot / roots / running / steamRunning / current / items / monitors / recent；?force=1 跳过缓存" },
  { method: "POST", path: "/we/apply", desc: "body { id } → wallpaper64.exe -control openWallpaper -file <filePath>；id 来自自身库扫描" },
  { method: "GET", path: "/we/preview?id=", desc: "项目预览图 / 动态图（Range 支持）" },
  { method: "GET", path: "/elysia", desc: "只读 elysia395 检测结果与配置快照" },
  { method: "GET", path: "/wwgl/scenes", desc: "可交给 WebWallGL 的场景项目列表；?force=1" },
  { method: "GET", path: "/wwgl/manifest?id=", desc: "scene.json + 包条目表（path / size / type）" },
  { method: "GET", path: "/wwgl/entry?id=&path=", desc: "单个包条目；支持 offset / length 局部读取" },
  { method: "GET", path: "/fs?path=", desc: "媒体文件浏览器；空路径返回盘符根" },
  { method: "GET", path: "/media?path=", desc: "本地媒体文件：视频 / 音频 / 动态图 Range 流，图片整文件" },
  { method: "GET", path: "/web/open?dir=", desc: "打开并镜像一个 workshop 网页壁纸文件夹（需含 index.html）" },
  { method: "GET", path: "/web/props?dir=", desc: "读取网页壁纸 project.json 的属性 schema" },
  { method: "GET", path: "/web-logs", desc: "沙箱页面转发回来的日志（最多 160 条）" },
  { method: "GET", path: "/web/…", desc: "镜像目录静态资源；HTML 注入垫片；越界 403，过大 413" },
  { method: "GET", path: "/audio/loopback", desc: "安装 Electron getDisplayMedia → 系统 loopback 应答" },
  { method: "GET", path: "/audio", desc: "loopback 状态 + hostFacts()" },
  { method: "GET", path: "/audio/spectrum", desc: "启动 128-bin 频谱助手并返回状态" },
  { method: "GET", path: "/audio/stream", desc: "SSE 推送 128 段频谱；静默时 400 ms 检查并发送 event: idle" },
  { method: "GET", path: "/audio/stop", desc: "停止频谱助手" },
  { method: "GET", path: "/capture/state", desc: "启动 / 查询 WGC 实时桌面捕获流（lg-capture.exe --serve，8 fps）" },
  { method: "GET", path: "/capture/frame.jpg", desc: "最新 WGC 合成 JPEG（桌面 + 位于窗口下层的其他窗口）" },
  { method: "GET", path: "/capture/stop", desc: "停止 WGC 捕获流" },
]

export const WEBWALLGL_SUPPORT = [
  { item: "包格式", status: "支持", detail: "PKGV* 包表按条目定位读取；散装场景目录（scene.json）同样支持" },
  { item: "纹理容器", status: "支持", detail: "LZ4、TEXV/TEXB、RGBA mip、DXT 等；超大解码纹理按 maxTextureSide 降采样" },
  { item: "着色器", status: "支持", detail: "HLSL/Cg → GLSL ES 3.00 翻译；mul / lerp / frac / saturate 等内建映射" },
  { item: "图像层 / 文本", status: "支持", detail: "常见图层、文本绘制与材质" },
  { item: "粒子", status: "部分", detail: "sprite / spritetrail / rope 近似为面向相机四边形；不支持 operator 记录到 unsupported" },
  { item: "渲染", status: "支持", detail: "WebGL2，支持 MSAA 多重采样 renderbuffer + blit 解析；DPR 1.5、1600×900 像素预算" },
  { item: "效果链", status: "部分", detail: "常用效果链；bloom、camera path 等作为 preflight unsupported 报告" },
  { item: "puppet / 骨骼模型", status: "不保证", detail: "精简子集不含完整骨骼模型；不支持的图层会被跳过" },
  { item: "SceneScript", status: "部分", detail: "常见脚本字段求值；完整生命周期不保证；脚本在页面环境运行，不是安全沙箱" },
]

export interface TierRow {
  name: string
  value: string
  note: string
}

export const HOST_LIMITS: TierRow[] = [
  { name: "scene.pkg 包表", value: "≤ 64 MB", note: "首次读取从 4 KB 起按需翻倍，超限报错而不是吞掉" },
  { name: "单条目", value: "≤ 512 MB", note: "防止损坏或恶意表项请求无界 Buffer 分配" },
  { name: "scene.json", value: "≤ 16 MB", note: "manifest 返回前单独校验" },
  { name: "散装目录文件数", value: "≤ 50,000", note: "深度上限 12；realpath 限制在项目根目录内" },
  { name: "网页壁纸单文件", value: "≤ 96 MB", note: "超出返回 413" },
  { name: "网页壁纸日志", value: "≤ 160 条", note: "单条 message 500 字符、path 240 字符" },
];

export const GUARD_LAYERS = [
  { layer: "S1", name: "路径白名单", body: "openWebRoot() 只接受 Steam 库 workshop 目录内且含 index.html 的文件夹；serveWebFile() 解析后必须仍在当前镜像根目录前缀内。", source: "src/host/web-frame.js openWebRoot() / serveWebFile()" },
  { layer: "S2", name: "opaque-origin 沙箱", body: "网页壁纸运行在不带 allow-same-origin 的 iframe 里，无法读取主页面 DOM、Cookie 与磁盘；localStorage 由内存垫片接管。", source: "src/host/web-frame.js SHIM" },
  { layer: "S3", name: "只读镜像", body: "宿主只读取 workshop 文件夹；日志接口只接收页面日志，没有任何写文件 API。", source: "src/host/web-frame.js" },
  { layer: "S4", name: "包表边界校验", body: "每个条目 offset + size 不得越过包体；包表大小、条目名长度、条目数都有硬上限；散装条目 realpath 必须在根内。", source: "src/host/webwallgl.js readTable() / readEntry()" },
  { layer: "S5", name: "切换来源约束", body: "applyWeWallpaper() 的 id 必须是数字且必须命中自己扫描到的库项目；绝不接受请求里的任意路径。", source: "src/host/wallpaper-engine.js applyWeWallpaper()" },
  { layer: "S6", name: "黑帧/循环兜底", body: "流转码范围与后缀范围均有明确 206/416 语义，避免渲染端把整包响应当作一次成功 seek。", source: "src/host/wallpaper.js streamFile()" },
]

export const DIFFERENCES: { dim: string; us: string; elysia: string }[] = [
  {
    dim: "来源",
    us: "提取自 ShuoweiFu/DSH-Theme-Engine（Apache-2.0）的内置壁纸中枢：host/*.js、client/src/13-we.js、17–21-wwgl-*.js",
    elysia: "独立开发并持续维护的完整 DSH 插件仓库（MIT 许可）",
  },
  {
    dim: "形态 / 分发",
    us: "壁纸引擎核心库 + 宿主路由表 + 示例宿主；不带 cordis.patch.yml 与 DSH 插件声明，需嵌入宿主或自行打包",
    elysia: "完整 DSH 插件包：npm dsh-plugin-wallpaper-engine / GitHub Releases，用插件安装器直接安装",
  },
  {
    dim: "默认角色",
    us: "被 DSH Theme Engine 等宿主作为壁纸中枢调用；也可独立挂到任意 webServer.register 兼容宿主",
    elysia: "独立插件，直接在 DSH 对话界面后渲染壁纸并接管外观",
  },
  {
    dim: "视频壁纸",
    us: "解析 project.json 指向的媒体文件，HTTP Range 流式交给渲染端，不经过 WE 重播",
    elysia: "浏览器直接播放视频，带转码、帧率上限与暂停控制",
  },
  {
    dim: "网页壁纸",
    us: "一次镜像一个 workshop 文件夹到 opaque-origin iframe，注入内存存储垫片、错误转发、属性 schema 与 WE 属性/音频运行时",
    elysia: "网页挂载、WE API 注入与沙箱隔离；效果取决于网页与浏览器能力",
  },
  {
    dim: "场景壁纸",
    us: "内置 WebWallGL 精简子集：按条目读取 scene.pkg、解码 LZ4/TEX/DXT/JPEG、HLSL→GLSL ES 3.00、CPU 粒子近似、WebGL2 + MSAA；不保证 puppet/骨骼、完整 SceneScript 生命周期与全部效果语义",
    elysia: "内置 WebWallGL 实时渲染；README 明确支持 Scene 类型且不要求 WE 后台运行，失败时有降级链回退",
  },
  {
    dim: "玻璃 / 外观",
    us: "不做外观系统：玻璃、墨色 token、超分等由宿主负责（如 DSH Theme Engine / liquid-glass-js）；只提供壁纸内容与画布",
    elysia: "自带液态玻璃（设置窗、对话区与侧栏）、配色、透明度、模糊、边框、字体；玻璃是独立子包 wallpaper-engine-glass 可单独停用",
  },
  {
    dim: "额外装饰与互动",
    us: "无",
    elysia: "吉祥物、会话头像、点击 / 拖尾特效、3D 视差、可选桌宠联动（dsh-pet-dshwe）、自定义字体与光标",
  },
  {
    dim: "壁纸库管理",
    us: "库状态、当前壁纸、类型 / 标签字段、预览图、本地文件浏览器、切换与本地媒体流",
    elysia: "壁纸库筛选、隐藏 / 恢复、自动轮播、自定义图片 / 视频上传与 WE 项目目录、外观预设整套导入导出",
  },
  {
    dim: "音频",
    us: "Electron getDisplayMedia → 系统 loopback；可选 lg-audio.exe 输出 128-bin 频谱并经 SSE 推送",
    elysia: "插件内含音频相关运行时（见其 README）",
  },
  {
    dim: "与 DSH Theme Engine 的关系",
    us: "本仓库就是 Theme Engine 壁纸中枢的提取版；Theme Engine 继续保留原实现与「elysia395 兼容」只读页签",
    elysia: "Theme Engine 检测到 elysia395 插件时把「elysia395 壁纸引擎兼容」作为互斥背景模块展示，只读其 config.json，不导入模块、不写配置",
  },
  {
    dim: "许可",
    us: "Apache-2.0",
    elysia: "MIT",
  },
]

export const FPS_OPTIONS = [24, 30, 40, 48, 60] as const
