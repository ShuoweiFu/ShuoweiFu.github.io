import type { LucideIcon } from "lucide-react"
import { AppWindow, Boxes, Droplets, PanelsTopLeft, Settings2 } from "lucide-react"

export type EntryId = "glass" | "wallpaper" | "elysia" | "island" | "manager"

export interface EntryInfo {
  id: EntryId
  index: string
  name: string
  mono: string
  kind: "背景模块" | "叠加层" | "工具"
  availability: string
  summary: string
  userPoints: string[]
  devPoints: string[]
  sources: string[]
  icon: LucideIcon
}

export const ENTRIES: EntryInfo[] = [
  {
    id: "glass",
    index: "01",
    name: "液态玻璃背景",
    mono: "GLASS PIPELINE",
    kind: "背景模块",
    availability: "一直存在 · 默认模块",
    summary: "内置桌面捕获 + 液态玻璃着色器。玻璃不是把壁纸拉伸进窗口，而是让每个像素声明「我是桌面上的哪个像素」。",
    userPoints: [
      "真实桌面按屏幕坐标 1:1 映射；DSH 下方压着的浏览器、编辑器、播放器也会合成进来",
      "13-tap 泊松高斯模糊，叠加域扭曲、指针涟漪、色散、焦散与扫光",
      "背景模糊、饱和、玻璃着色、霜面浓度、壁纸压暗、液态流动六条外观滑条，外加五种颜色模式",
      "文字颜色按背景亮度自动切换，目标 WCAG 7:1；手动选择永远优先",
      "提供真实桌面 / 壁纸本体两种背景来源，抓屏不可用时退回壁纸文件",
    ],
    devPoints: [
      "来源 source=desktop | wallpaper；纹理上传长边 ≤ 2048，4K 壁纸先缩放",
      "屏幕空间映射 uWin / uScreen / uScale / uDpr；动态分辨率降级不跳位",
      "背景模糊 = 0 时释放模糊目标、直接采样原纹理；GPU 模式强制关闭 #root backdrop-filter",
      "参数存于 settings.moduleValues.glass，顶层字段始终镜像当前模块 + 颜色模式",
      "黑帧三道闸门：引擎按住暗帧、宿主拒收突然变暗的合成帧（>0.12 → <0.05）、客户端 isBlackSwap 最多连拒 2 帧",
    ],
    sources: ["client/src/10-webgl.js", "client/src/09-webgpu.js", "client/src/08-shaders.js", "client/src/12-apply.js", "host/helper.js"],
    icon: Droplets,
  },
  {
    id: "wallpaper",
    index: "02",
    name: "壁纸引擎",
    mono: "WALLPAPER HUB",
    kind: "背景模块",
    availability: "一直存在 · 没装 WE 时是简化形态",
    summary: "读取 Wallpaper Engine / Steam 库或本地文件：视频流式播放，网页壁纸在沙箱里渲染，场景交给内置 WebWallGL 引擎实时渲染。",
    userPoints: [
      "自动扫描 Steam 库与 Wallpaper Engine 创意工坊（AppID 431960），显示缩略图、搜索与类型筛选",
      "视频壁纸走 HTTP Range 流式读取，不经过 WE 重播；场景与网页项目走各自的处理路径",
      "属性面板：对齐方式（覆盖/包含/拉伸/逐像素）、位置 X/Y、翻转、倍速 0.25–2.00×、音量、静音",
      "预设最多 24 条，支持导出 JSON 与粘贴导入；只存参数，不存壁纸本身",
      "本地文件浏览器从盘符根目录开始，支持图片、动态图、视频与音频；没装 WE 时界面自动精简",
    ],
    devPoints: [
      "来源 source=we | file | web；项目类型 video / web / scene / other",
      "网页壁纸：sandbox=\"allow-scripts allow-pointer-lock\"（不带 allow-same-origin），宿主只读镜像一个 workshop 文件夹",
      "场景壁纸：host/webwallgl.js 按条目流式读取 scene.pkg，客户端解码 TEX/DXT/LZ4/JPEG 并翻译 HLSL 风格着色器（精简子集）",
      "网页壁纸自有属性：/web/props 读取 project.json 的 general.properties，postMessage 调用 applyUserProperties",
      "关闭「启用液态玻璃」时渲染器仍画壁纸，但玻璃参数降到中性（饱和 1、模糊 0、流动 0）",
    ],
    sources: ["host/wallpaper-engine.js", "host/wallpaper.js", "host/web-frame.js", "host/webwallgl.js", "client/src/13-we.js", "client/src/19-wwgl-scene.js"],
    icon: AppWindow,
  },
  {
    id: "elysia",
    index: "03",
    name: "elysia395 壁纸引擎兼容",
    mono: "ELYSIA COMPAT",
    kind: "背景模块",
    availability: "检测到 elysia395/dsh-wallpaper-engine 才出现",
    summary: "兼容 elysia395 的 DSH 壁纸插件。装了两个可以共存，但同一时间只有一个背景模块在供背景。",
    userPoints: [
      "只有检测到 elysia395 插件安装后才出现第三个背景标签",
      "兼容页只读展示 elysia395 当前的设置值与配置文件，不会写回；要改请打开它自己的面板",
      "切换背景标签时自动把背景来源指向对应模块，互斥由界面直接保证",
      "接管与迁移仍在完善中",
    ],
    devPoints: [
      "宿主读取 profile 依赖与 node_modules，通过 /state 的 elysia 字段下发检测结果",
      "host/elysia-compat.js 只读 config.json（上限 4 MB），不导入 elysia 的任何模块",
      "未知键保留原名并落入「其他」分组，缺失键直接消失；旧版配置按当前结构展示",
      "参数桶 settings.moduleValues.elysia 与 glass / wallpaper 同构",
    ],
    sources: ["host/elysia-compat.js", "host/wallpaper-engine.js", "client/src/12-apply.js"],
    icon: Boxes,
  },
  {
    id: "island",
    index: "04",
    name: "灵动岛",
    mono: "DYNAMIC ISLAND",
    kind: "叠加层",
    availability: "一直存在 · 独立开关，不参与背景三选一",
    summary: "叠加在 Harness 之上的独立投影层。宿主把 DSH 事件流归约成 IslandState，Web 呈现端只读状态并回写用户决策。",
    userPoints: [
      "会话状态：空闲、思考中、工具运行中、等待审批、等待回答、已完成、失败、已取消；子代理折叠为父会话引用",
      "审批与提问与主窗口共用同一份 pending 对象：允许一次 / 拒绝，或选择、填写答案，主窗口卡片同步撤下",
      "控制台卡片：时钟与农历、峰时 / 谷时、API 余额、已用、天气与日历、用量（今天 / 7 天 / 30 天）与系统资源",
      "峰谷时按北京时间判定：周六、周日全天谷时；工作日默认 00:30–08:30 谷时，其余峰时",
      "材质：自动 / 液态 / 磨砂，六参数（不透明度、模糊、饱和、亮度、高光、颗粒）；深色墨玻璃固定浅色文字",
      "布局（居中 / 左 / 右、尺寸 85%–125%、动画完整 / 减弱 / 关闭）与专注计时（被动停留阈值、自动再来、严格模式）",
      "步骤卡片把工具调用翻译成人话，编辑 / 写入步骤可展开逐行 LCS diff；系统探针只稳定提供 CPU、内存、负载与进程",
    ],
    devPoints: [
      "host/island.js 订阅 session/created、session/disposed、session/event、agent/status、agent/error、subagent/start、subagent/end",
      "仲裁 priority = 1000·审批 + 120·失败 + 25·exp(−Δt/300000) + 8·log(1+子代理) + 15·当前工作区",
      "GET /liquid-glass/island/state?wait=1&since= 长轮询最多 10 s；/island/health?trace=1 暴露心跳与最近 50 条归约轨迹",
      "写接口 /island/config（POST / DELETE）、/island/jump、/island/jump/ack 需要 x-island-token 或 Bearer",
      "settings.islandMaterial / islandLayout / islandFocus 在 03-settings.js 归一化；islandPeakNow 与宿主 isPeakNow 同为 Asia/Shanghai",
      "运行中说明：目前是 Web 呈现端，macOS 菜单栏、Windows 置顶浮层与手机端尚未提供原生命令",
    ],
    sources: ["host/island.js", "client/src/16-island.js", "client/src/03-settings.js", "tests/island.test.mjs"],
    icon: PanelsTopLeft,
  },
  {
    id: "manager",
    index: "05",
    name: "插件管理",
    mono: "PLUGIN MANAGER",
    kind: "工具",
    availability: "一直存在 · 纯视图状态，不改写背景来源",
    summary: "插件自管理页：版本、三渠道更新、诊断日志、壁纸状态与恢复默认。",
    userPoints: [
      "显示当前版本，提供 GitHub 仓库与 npm 包直达链接",
      "更新检查同时查询 npm、git tag、GitHub Releases 三个渠道，给出各自下载入口；结果缓存 10 分钟，可手动强制刷新",
      "一键导出诊断日志：生成 dsh-theme-engine-log-<日期>-<时间>.txt 写到下载目录，并显示完整路径与「复制日志」",
      "壁纸状态查看与刷新；恢复默认会把设置重置为 DEFAULT_SETTINGS，但不会删除壁纸文件，也不调用 WE",
    ],
    devPoints: [
      "GET /liquid-glass/update?force=1 绕过 10 分钟缓存；host/update-check.js 负责三渠道聚合",
      "POST /liquid-glass/log/export（请求体上限 4 MB）→ host/diagnostics.js 落盘；路由缺失时客户端退化为仅含页面快照的下载",
      "日志区块：版本、机器、路径、抓屏、Wallpaper Engine、elysia、音频、客户端报告、页面快照",
      "安装新版本仍走 plugin_manager install_bundle；重启 DSH 后 index.js / host/* 的新路由才挂上",
    ],
    sources: ["host/update-check.js", "host/diagnostics.js", "client/src/12-apply.js", "index.js"],
    icon: Settings2,
  },
]

export type MatrixFilter = "all" | "glass" | "wallpaper" | "elysia" | "island" | "manager" | "appearance" | "performance" | "audio"

export const MATRIX_FILTERS: { id: MatrixFilter; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "glass", label: "液态玻璃背景" },
  { id: "wallpaper", label: "壁纸引擎" },
  { id: "elysia", label: "elysia395 兼容" },
  { id: "island", label: "灵动岛" },
  { id: "manager", label: "插件管理" },
  { id: "appearance", label: "外观" },
  { id: "performance", label: "性能" },
  { id: "audio", label: "声音" },
]

export interface FeatureRow {
  id: string
  name: string
  value: string
  entry: EntryId | "appearance" | "performance" | "audio"
  tags: MatrixFilter[]
  devNote: string
}

export const FEATURE_MATRIX: FeatureRow[] = [
  {
    id: "desktop-map",
    name: "真实桌面映射",
    value: "桌面图标与被遮住的应用窗口按屏幕坐标 1:1 对齐，不乱位、不缩放、不镜像",
    entry: "glass",
    tags: ["glass", "appearance"],
    devNote: "uWin / uScreen / uScale / uDpr 把片元换算回桌面物理像素",
  },
  {
    id: "glass-shader",
    name: "液态玻璃着色",
    value: "13-tap 泊松高斯模糊、域扭曲、指针涟漪、色散、焦散与扫光",
    entry: "glass",
    tags: ["glass", "appearance"],
    devNote: "域扭曲 0.05×flow；涟漪 0.012×flow（静止 2.5 s 跳过）；色散 0.004；焦散 0.22×flow；扫光 0.03×flow",
  },
  {
    id: "dual-backend",
    name: "WebGL / WebGPU 双后端",
    value: "默认 WebGL，WebGPU 可切换；初始化失败自动回落，接口对上层透明",
    entry: "glass",
    tags: ["glass", "performance"],
    devNote: "client/src/10-webgl.js · client/src/09-webgpu.js；同一组 start/stop/setParams/…/stats 接口",
  },
  {
    id: "adaptive-ink",
    name: "自适应墨色",
    value: "自动在深色 / 浅色文字之间切换，亮壁纸暗字、暗壁纸亮字，手动选择永远优先",
    entry: "appearance",
    tags: ["appearance", "glass", "wallpaper"],
    devNote: "measureInk 把壁纸缩到 24×24；decideInk 目标 7:1；token 层按 4.5:1 复核；采样值 0.02 量化",
  },
  {
    id: "color-modes",
    name: "五种颜色模式",
    value: "跟随主题 / 浅色 / 深色 / 自定义颜色 / 智能取色，每模块每模式各存一份",
    entry: "appearance",
    tags: ["appearance", "glass", "wallpaper"],
    devNote: "moduleValues[module].modeValues[mode]；auto / intelligent 亮度 ≥ 0.54 切浅、≤ 0.46 切深（迟滞带）",
  },
  {
    id: "appearance-sliders",
    name: "外观旋钮",
    value: "背景模糊、饱和、玻璃着色、霜面浓度、壁纸压暗、液态流动",
    entry: "appearance",
    tags: ["appearance", "glass", "wallpaper"],
    devNote: "默认：模糊 10 px、饱和 1.4、着色 55%、霜面 34%、压暗 8%、流动 0.9（01-bootstrap.js）",
  },
  {
    id: "color-anim",
    name: "模式切换过渡",
    value: "切换颜色模式时玻璃底色平滑过渡，不闪一下",
    entry: "appearance",
    tags: ["appearance"],
    devNote: "240 ms rAF 数值插值（tint / veil / dim / base，easeOutCubic）；拖滑条立即取消动画",
  },
  {
    id: "we-scan",
    name: "Wallpaper Engine 库扫描",
    value: "自动找到本机 WE 壁纸：缩略图网格、搜索、类型筛选、当前壁纸标记",
    entry: "wallpaper",
    tags: ["wallpaper"],
    devNote: "注册表 HKCU\\Software\\Valve\\Steam + libraryfolders.vdf → steamapps/workshop/content/431960；tasklist 检查 wallpaper64.exe",
  },
  {
    id: "we-video",
    name: "视频壁纸流式读取",
    value: "视频壁纸直接播放，不经过 WE 重播；切换时 420 ms 交叉淡入",
    entry: "wallpaper",
    tags: ["wallpaper"],
    devNote: "HTTP Range；隐藏 <video muted loop playsInline> 用 requestVideoFrameCallback 跟随帧时钟，110 ms 定时器兜底",
  },
  {
    id: "web-wallpaper",
    name: "网页壁纸沙箱",
    value: "HTML 网页壁纸在隔离沙箱里本地渲染，不执行桌面程序",
    entry: "wallpaper",
    tags: ["wallpaper"],
    devNote: "sandbox=\"allow-scripts allow-pointer-lock\"，不带 allow-same-origin；宿主只读镜像单个 workshop 文件夹",
  },
  {
    id: "webwallgl",
    name: "场景壁纸 WebWallGL",
    value: "内置场景引擎直接解析 scene.pkg 并实时渲染，不依赖 WE 本体",
    entry: "wallpaper",
    tags: ["wallpaper"],
    devNote: "WebGL2 精简子集：TEX/DXT/LZ4/JPEG 解码与 HLSL 风格着色器翻译；不支持的图层跳过并提示",
  },
  {
    id: "we-properties",
    name: "壁纸属性面板",
    value: "对齐、位置、翻转、倍速、音量、静音与预设导入导出",
    entry: "wallpaper",
    tags: ["wallpaper"],
    devNote: "uFit / uPan / uFlip 在片元着色器直接算 UV；静音只切 muted 不重载视频；预设上限 24 条",
  },
  {
    id: "web-props",
    name: "网页壁纸自有属性",
    value: "壁纸在 project.json 里声明的开关、滑条、下拉与颜色会出现在设置页",
    entry: "wallpaper",
    tags: ["wallpaper"],
    devNote: "/web/props 读 general.properties → postMessage → wallpaperPropertyListener.applyUserProperties",
  },
  {
    id: "local-files",
    name: "本地文件浏览",
    value: "从盘符根目录逐级选图片、动态图、视频，直接作为玻璃背景",
    entry: "wallpaper",
    tags: ["wallpaper"],
    devNote: "/fs 每目录最多 400 项；/media 支持 Range；扩展名白名单见 README",
  },
  {
    id: "elysia-compat",
    name: "elysia395 兼容",
    value: "装了 elysia395 壁纸插件才出现第三个背景标签，两者共存但不抢背景",
    entry: "elysia",
    tags: ["elysia"],
    devNote: "host/elysia-compat.js 只读 config.json；/state.elysia 下发检测结果；接管与迁移仍在完善",
  },
  {
    id: "island-reducer",
    name: "灵动岛会话状态归约",
    value: "所有 DSH 会话的状态、审批、提问与子代理汇总成一个胶囊，需要你时排在最前",
    entry: "island",
    tags: ["island"],
    devNote: "host/island.js；priority = 1000·审批 + 120·失败 + 25·最近活跃 + 8·子代理 + 15·当前工作区",
  },
  {
    id: "island-approval",
    name: "审批与提问回写",
    value: "在灵动岛上允许一次 / 拒绝或回答问题，主窗口卡片同步撤下",
    entry: "island",
    tags: ["island"],
    devNote: "调用主 UI 已发布的 PendingApproval / PendingQuestion.answer；不注册第二个 waterfall",
  },
  {
    id: "island-material",
    name: "灵动岛材质",
    value: "自动 / 液态 / 磨砂三种材质，六参数自由调；深色墨玻璃固定浅色文字",
    entry: "island",
    tags: ["island", "appearance"],
    devNote: "settings.islandMaterial { mode, opacity, blur, saturation, brightness, highlight, grain }；根节点 data-material",
  },
  {
    id: "island-layout",
    name: "灵动岛布局与动画",
    value: "居中 / 左 / 右停靠，85%–125% 尺寸，动画完整 / 减弱 / 关闭",
    entry: "island",
    tags: ["island", "appearance"],
    devNote: "settings.islandLayout；--island-scale 纯视觉缩放；reduced 压到 80 ms，off 移除一切 transition",
  },
  {
    id: "island-focus",
    name: "专注计时",
    value: "长时间被动停留后提醒离开屏幕；可自动再来，严格模式整屏遮罩",
    entry: "island",
    tags: ["island"],
    devNote: "只在 visibilityState=visible 且 hasFocus 时计时；localStorage dsh-liquid-glass.island.focus.v1",
  },
  {
    id: "island-pricing",
    name: "峰谷时定价判定",
    value: "周六、周日全天谷时；工作日按北京时间 00:30–08:30 谷时、其余峰时",
    entry: "island",
    tags: ["island"],
    devNote: "DEEPSEEK_DEFAULT_PEAK_WINDOWS；isPeakNow / islandPeakNow 同用 Asia/Shanghai；周末规则优先于自定义窗口",
  },
  {
    id: "island-console",
    name: "灵动岛控制台卡片",
    value: "时钟与农历、API 余额、已用、天气与日历、系统资源、用量与能力清单",
    entry: "island",
    tags: ["island"],
    devNote: "usageWindows today/rolling7d/rolling30d 落盘 ~/.dsh/dsh-island-usage.json；默认 pricing=null 不编造金额",
  },
  {
    id: "audio",
    name: "声音与律动",
    value: "本地播放列表或系统音频；低音落下时液面起伏、高光呼吸",
    entry: "audio",
    tags: ["audio", "glass"],
    devNote: "audioBeat = RMS×2.1 + 低频×0.95 快攻慢放包络 → uBeat；lg-audio.exe WASAPI loopback 128 bins SSE",
  },
  {
    id: "guards",
    name: "五层性能保护",
    value: "从停帧到逃生舱逐级兜底，核显不卡死、不黑屏",
    entry: "performance",
    tags: ["performance", "glass"],
    devNote: "生命周期熔断 / 帧率上限 / 动态分辨率 / 按需渲染 / 逃生舱 + 连续 5 s 超预算证据式回滚",
  },
  {
    id: "occlusion",
    name: "被遮挡窗口合成",
    value: "DSH 后面压着的浏览器、编辑器会真实透出来；桌面静止时零编码、零重绘",
    entry: "glass",
    tags: ["glass", "performance"],
    devNote: "Windows.Graphics.Capture 自下而上按 z-order 合成；16×16 亮度指纹只发布变化；流失败指数冷却 30 s → 10 min",
  },
  {
    id: "fsr1",
    name: "FSR1 超分与 SSAA",
    value: "低分辨率渲染再放大，核显也能跑高分辨率；FSR1 与 SSAA 二选一",
    entry: "performance",
    tags: ["performance", "glass"],
    devNote: "client/src/10a-upscale.js；12-tap EASU + RCAS（MIT 移植）；内部分辨率 50–100%",
  },
  {
    id: "claude-style",
    name: "与 dsh-claude-style 共存",
    value: "两个皮肤同时开启互不修改，壁纸协议标记由适配层同步",
    entry: "glass",
    tags: ["glass"],
    devNote: "client/src/22-claude-style.js 只读 body[data-dsh-claude-style]，条件满足才写 body[data-we-wallpaper]",
  },
  {
    id: "locales",
    name: "八种语言",
    value: "界面跟随 DSH locale，中文、英文、德文、西班牙文、法文、日文、葡萄牙文、俄文",
    entry: "appearance",
    tags: ["appearance"],
    devNote: "client/src/02-locale*.js 与 locale/*.json；八套字典共享同一键序",
  },
  {
    id: "manager",
    name: "插件管理",
    value: "版本、三渠道更新、诊断日志导出、壁纸状态与恢复默认",
    entry: "manager",
    tags: ["manager"],
    devNote: "host/update-check.js（缓存 10 分钟）· host/diagnostics.js · POST /liquid-glass/log/export",
  },
]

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
    id: "capture",
    index: "01",
    title: "背景来源",
    mono: "CAPTURE",
    summary: "抓取真实桌面并合成被遮挡窗口、读取壁纸文件，或镜像网页 / 渲染场景。",
    devDetail:
      "lg-capture.exe --serve 以行协议常驻：probe 枚举窗口几何，stream 启动后台捕获循环；宿主每 1.1 s 用 probe 比较窗口指纹，只发布变化帧。流失败走指数冷却 30 s → 60 s → 2 min → 4 min → 8 min → 10 min。",
    sources: ["host/helper.js", "host/wallpaper-engine.js", "host/web-frame.js", "host/webwallgl.js", "tools/capture/lg-capture.cpp"],
  },
  {
    id: "upload",
    index: "02",
    title: "纹理上传",
    mono: "UPLOAD",
    summary: "把背景画面控制在 2048 px 长边以内并上传为 GPU 纹理。",
    devDetail:
      "长边 ≤ 2048 避免核显显存被单张 4K 图吃满；上传前按渲染帧率节流；换壁纸时旧纹理先拷进快照，420 ms 交叉淡入后释放。客户端轮询空闲 1.1 s / 流式 0.22 s，只在 digest 变化时重传。",
    sources: ["client/src/10-webgl.js", "client/src/09-webgpu.js", "host/helper.js"],
  },
  {
    id: "shader",
    index: "03",
    title: "模糊与主着色器",
    mono: "SHADER",
    summary: "13-tap 泊松高斯模糊后，叠加液态扭曲、涟漪、色散、焦散与扫光。",
    devDetail:
      "模糊放在引擎自己的 FBO：13-tap 泊松高斯 1–4 次 ping-pong；背景模糊 = 0 直接采样原纹理。主片元着色器按 uWin / uScreen / uScale / uDpr 做屏幕空间映射；WebGPU 用 WGSL 重写同一套管线并带独立模糊前置通道。",
    sources: ["client/src/08-shaders.js", "client/src/10-webgl.js", "client/src/09-webgpu.js"],
  },
  {
    id: "ink",
    index: "04",
    title: "自适应墨色",
    mono: "ADAPTIVE INK",
    summary: "根据玻璃区域亮度决定深色或浅色文字，并在 token 层复核对比度。",
    devDetail:
      "measureInk 缩到 24×24 测 lum / content / busy；decideInk 按 sRGB 合成壁纸与霜面，比较黑 / 白 WCAG 对比度（目标 7:1），霜面不足时只加厚不调低用户滑条；token 层按 4.5:1 再验证一次。手动墨色优先。",
    sources: ["client/src/05-ink.js", "client/src/15-ink-regions.js", "client/src/12-apply.js"],
  },
  {
    id: "present",
    index: "05",
    title: "全屏画布呈现",
    mono: "PRESENT",
    summary: "结果画在全屏 canvas 上，通过主题 token 覆盖让 DSH 面板透出玻璃。",
    devDetail:
      "全屏 canvas z-index -2；theme.overrideTokens() 调整 --dsw-alias-bg-base / bg-layer-1 / bg-layer-2 / bg-overlay / sidebar-fill / border-l1 / border-l2；与 dsh-claude-style 共存时由适配层同步 body[data-we-wallpaper]。",
    sources: ["client/src/07-styles.js", "client/src/12-apply.js", "client/src/22-claude-style.js"],
  },
]
