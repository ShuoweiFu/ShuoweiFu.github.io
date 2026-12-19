export type DocBlock =
  | { kind: "p"; text: string }
  | { kind: "code"; lang?: string; title?: string; code: string }
  | { kind: "table"; head: string[]; rows: string[][]; note?: string }
  | { kind: "list"; ordered?: boolean; items: string[] }
  | { kind: "callout"; tone?: "info" | "warn" | "danger"; title?: string; text: string }
  | { kind: "faq"; items: { q: string; a: string[] }[] }

export interface DocSection {
  id: string
  title: string
  mono: string
  /** "dev" sections are collapsed in user mode (and hidden entirely when `devOnly`) */
  dev?: boolean
  devOnly?: boolean
  blocks: DocBlock[]
}

export const DOC_SECTIONS: DocSection[] = [
  {
    id: "quickstart",
    title: "快速开始",
    mono: "DOC.01 / QUICKSTART",
    blocks: [
      {
        kind: "p",
        text:
          "DSH Theme Engine（`dsh-theme-engine`）是 DeepSeek Harness（DSH）桌面端的主题引擎插件：把桌面实时画面采集成背景，经液态玻璃着色器渲染，结合自适应墨色、硬件档位、双后端与五层性能守卫，并提供壁纸引擎、灵动岛与插件管理。它**不是聊天插件**：不注册 agent 工具、不向提示词塞任何内容、不消耗 token。",
      },
      {
        kind: "table",
        head: ["项", "要求"],
        rows: [
          ["系统", "Windows 11，或 Windows 10 build **20348+**"],
          ["宿主", "**DSH 桌面版**（DeepSeek Harness Desktop）"],
          ["运行时", "Node.js **≥ 20**（仅开发 / 构建需要；安装包已带原生助手）"],
          ["显示器", "只映射**主显示器**（副屏不拼接）"],
        ],
      },
      { kind: "p", text: "三种安装来源最终都交给同一个插件安装器：" },
      {
        kind: "code",
        lang: "powershell",
        title: "1) Release 包",
        code: 'plugin_manager install_bundle target="<下载的 .tgz>"',
      },
      {
        kind: "code",
        lang: "powershell",
        title: "2) 源码",
        code:
          'git clone https://github.com/ShuoweiFu/DSH-Theme-Engine.git\nplugin_manager install_bundle target="<clone 出来的绝对路径>"',
      },
      {
        kind: "code",
        lang: "powershell",
        title: "3) npm（内容和 Release 相同）",
        code: 'npm pack dsh-theme-engine\nplugin_manager install_bundle target="<npm pack 生成的 .tgz>"',
      },
      {
        kind: "callout",
        tone: "info",
        title: "安装后",
        text:
          "刷新 DSH 页面，左侧边栏会出现一行 **主题引擎**。点它，设置页会整页铺在右侧主工作区——不是塞进窄边栏的表单，也不是 DSH 系统设置里的折叠块。刷新后 activePanelId 不持久化，会回到会话页。",
      },
      {
        kind: "table",
        head: ["改动", "生效方式"],
        rows: [
          ["`client/src/*.js`", "先 `npm run build:client`，再 **Ctrl+R** 刷新页面"],
          ["`client/client.js`", "直接 **Ctrl+R**"],
          ["`index.js`、`host/*`", "**重启 DSH**；否则新的宿主路由不存在"],
          ["`tools/*.cpp`", "重新构建对应 `.exe`，再重启 DSH"],
        ],
      },
      {
        kind: "p",
        text:
          "更新：打开 **主题引擎 → 插件管理 → 更新与下载**，会同时查询 **npm、git tag、GitHub Releases** 三个渠道，并给出各自的下载入口。结果缓存 10 分钟，可手动强制刷新；安装新版本仍然走 `plugin_manager install_bundle`。",
      },
    ],
  },
  {
    id: "architecture",
    title: "架构与目录结构",
    mono: "DOC.02 / ARCHITECTURE",
    dev: true,
    blocks: [
      {
        kind: "p",
        text:
          "插件由两半组成：**宿主**（`index.js` + `host/*.js`，跑在 DSH 的 Node 侧，负责路由、抓屏调度、壁纸扫描、诊断与状态缓存）与**客户端**（`client/src/*.js` 按 `prologue` + `01` → `22` + `epilogue` 拼接成 `client/client.js`，由 DSH 的 `exports[\"./client\"]` 加载进渲染进程）。仓库零第三方运行时依赖。",
      },
      {
        kind: "table",
        head: ["路径", "作用"],
        rows: [
          ["`index.js`", "宿主入口：`/liquid-glass/*` 路由、抓屏调度、状态缓存、流看门狗、更新检查"],
          ["`host/helper.js`", "常驻捕获助手：spawn、行协议、探针、流发布、暗帧闸门、统计"],
          ["`host/wallpaper.js`", "壁纸探测、WE 识别、MIME、Range 文件流"],
          ["`host/wallpaper-engine.js`", "Steam / WE 库扫描、当前壁纸、预览、文件浏览器、elysia 检测"],
          ["`host/web-frame.js`", "网页壁纸只读镜像、沙箱垫片、日志环形缓冲"],
          ["`host/webwallgl.js`", "WebWallGL 场景包桥：条目表、manifest、按条目读取 scene.pkg"],
          ["`host/audio.js`", "Electron loopback 安装、`lg-audio.exe` 启停、128 bins SSE"],
          ["`host/elysia-compat.js`", "elysia395 配置只读视图（不写回、不导入对方模块）"],
          ["`host/island.js`", "灵动岛控制面：事件归约、仲裁、状态与配置路由"],
          ["`host/diagnostics.js`", "诊断日志格式化与落盘"],
          ["`host/update-check.js`", "npm / git / GitHub 三渠道版本检查"],
          ["`host/paths.js`", "缓存目录、TTL、各脚本与助手路径"],
          ["`host/scripts.js`", "PowerShell 兜底脚本（抓屏、探测、合成、门卫等）"],
          ["`host/run.js`", "`run` / `runPowerShellFile` 进程帮助函数"],
          ["`client/src/`", "前端源码，按 `_prologue` + `01` → `22` + `_epilogue` 顺序拼接"],
          ["`client/client.js`", "构建产物；DSH 通过 `exports[\"./client\"]` 加载"],
          ["`tools/capture/lg-capture.cpp`", "原生捕获 / 合成助手（WGC + GDI+）"],
          ["`tools/audio/lg-audio.cpp`", "原生系统音频 / FFT 助手（WASAPI）"],
          ["`bin/*.exe`", "预编译助手，随插件分发"],
          ["`docs/DETAIL.md`", "更深的合成原理、屏幕空间映射、着色器参数、模块数据形状"],
          ["`locale/*.json`", "中 / 英主字典（各 216+ 键），客户端另有 de / es / fr / ja / pt / ru 覆盖包"],
          ["`tests/`", "`node:test` 回归测试（版本、冷却、MIME、灵动岛、语言、WebWallGL、超分、claude-style）"],
          ["`scripts/`", "`build-client.mjs` / `build-capture.mjs` / `build-audio.mjs`"],
          ["`.github/workflows/ci.yml`", "Windows CI：测试、bundle 同步、语法检查、干净 PATH 下运行助手"],
        ],
      },
      {
        kind: "p",
        text:
          "**版本号**：按 `v.<年>.<月>.<日>.<时><分><秒>`（西安授时，UTC+8）递增，写进 UI、文档与 GitHub Release。`package.json` 的 `version` 必须是合法 semver，所以使用同日日期加时间作为预发布号（例如 `26.12.13-195053`）；展示时再加 `v.` 前缀并把连字符换成点号。",
      },
      {
        kind: "list",
        items: [
          "客户端源码片段：`01-bootstrap`（默认值 / 档位）、`03-settings`（归一化）、`04-capture`、`05-ink` / `15-ink-regions`（墨色）、`06-guard`（黑帧与守护）、`07-styles`、`08-shaders`、`09-webgpu`、`10-webgl`、`10a-upscale`、`11-ui`、`12-apply`、`13-we`、`14-audio`、`16-island`、`17`–`21-wwgl-*`（WebWallGL）、`22-claude-style`",
          "CI（Windows runner）：`npm test` → `npm run check` → `node --check` 检查 `index.js`、`host/*.js`、`scripts/*.mjs` → 最小 PATH 下运行 `bin/lg-capture.exe version` → `npm pack --dry-run`",
        ],
      },
    ],
  },
  {
    id: "routes",
    title: "路由表与原生助手",
    mono: "DOC.03 / ROUTES + HELPERS",
    dev: true,
    blocks: [
      {
        kind: "p",
        text:
          "所有路由挂在 DSH 的 webServer 上，前缀 `/liquid-glass`。它们为客户端和管理页服务，也可以用来写自己的诊断脚本。以下为 README 路由表，源码 `index.js` 中另有 `/capture/stop`、`/we/apply`、`/wwgl/*` 等路由。",
      },
      {
        kind: "table",
        head: ["方法", "路径", "作用"],
        rows: [
          ["GET", "`/state`", "当前壁纸状态、摘要、抓屏统计、`appsBehind`、流状态、elysia 检测"],
          ["GET", "`/wallpaper`", "壁纸字节；图片整文件，视频 / 动态图走 Range"],
          ["GET", "`/gate`", "z-order 门卫诊断（保留）"],
          ["GET", "`/log?msg=`", "客户端把 `ready:` / `hw:` / `perf:` / `overlay:` 写进宿主诊断"],
          ["POST", "`/log/export`", "生成并写入诊断日志（请求体上限 4 MB）"],
          ["GET", "`/update?force=1`", "查询 npm / git / GitHub 三个更新渠道"],
          ["GET", "`/we?force=1`", "Wallpaper Engine 库、安装、运行、当前壁纸快照"],
          ["GET", "`/we/preview?id=`", "某个项目的预览图 / 预览视频"],
          ["GET", "`/fs?path=`", "文件浏览器：盘符、目录、媒体文件"],
          ["GET", "`/media?path=`", "本地媒体文件；视频 / 音频走 Range"],
          ["GET", "`/web/open?dir=`", "打开一个 workshop 文件夹作为网页壁纸根"],
          ["GET", "`/web/props?dir=`", "读网页壁纸 `project.json` 的属性 schema"],
          ["GET", "`/web/*`", "只读镜像已打开文件夹内的文件"],
          ["GET", "`/web-logs`", "沙箱页面回传的日志"],
          ["GET", "`/audio/loopback`", "尝试安装 Electron display-media loopback 处理器"],
          ["GET", "`/audio`", "loopback 与宿主进程信息"],
          ["GET", "`/audio/spectrum`", "启动（如未运行）并返回 128 bins 快照"],
          ["GET", "`/audio/stream`", "SSE 推送频谱帧（`data: {\"bins\":[...]}`，空闲时 `event: idle`）"],
          ["GET", "`/audio/stop`", "停止 `lg-audio.exe`"],
          ["GET", "`/island/state?wait=1&since=`", "灵动岛状态快照；`wait=1` 时挂起最多 10 s，有变更立即返回"],
          ["GET", "`/island/health?trace=1`", "元监控：心跳延迟、待审批 / 提问数、降级原因；`trace=1` 附带最近归约轨迹"],
          ["GET", "`/island/capabilities`", "原生子能力清单与已加载插件的健康度投影"],
          ["GET / POST / DELETE", "`/island/config`", "读取 / 合并 / 重置 `~/.dsh/dsh-island-config.json`；写入需 `x-island-token`"],
          ["POST", "`/island/jump`", "请求把某个会话调到前台；需 `x-island-token`"],
          ["POST", "`/island/jump/ack`", "呈现端确认已消费跳转请求"],
        ],
        note: "源码中另有：GET `/log`（同上）、POST `/capture/stop`（切换网页壁纸或 elysia 时显式停流）、POST `/we/apply`（让 WE 本体播放场景）、GET `/wwgl/scenes`、`/wwgl/manifest`、`/wwgl/entry`（WebWallGL 包表与条目）。",
      },
      {
        kind: "callout",
        tone: "danger",
        title: "安全提示",
        text:
          "壁纸接口监听本机地址，但**没有额外鉴权**。同一台机器上能访问该端口的人也能取到壁纸、文件浏览结果或音频频谱。只在可信环境启用；不要把 DSH 的 webServer 暴露到局域网。灵动岛写接口要求 `x-island-token` 或 Bearer，并用 `timingSafeEqual` 比较、校验 Origin 与 sec-fetch-site。",
      },
      { kind: "p", text: "### 常驻捕获助手 `bin/lg-capture.exe`" },
      {
        kind: "p",
        text:
          "源码 `tools/capture/lg-capture.cpp`，以 `--serve` 模式常驻，通过 stdin 收换行分隔的命令；宿主按「大小 + mtime」把它复制成 `%TEMP%\\dsh-liquid-glass\\lg-capture-<size>-<mtime>.exe` 再启动，重编不会被运行中的进程锁住。",
      },
      {
        kind: "table",
        head: ["命令", "作用"],
        rows: [
          ["`probe`", "枚举窗口几何，返回轻量指纹；不触发任何窗口渲染"],
          ["`<0|1> <out.jpg>`", "抓一帧；`1` 表示同时合成 DSH 下方的应用窗口"],
          ["`stream <fps> <behind> <force> <stage>`", "启动后台捕获循环"],
          ["`fps <1-30>`", "原地调整捕获帧率，不重建 WGC 会话，不会闪边框"],
          ["`stop`", "停止捕获循环"],
        ],
      },
      {
        kind: "code",
        lang: "text",
        title: "回退链",
        code:
          "常驻助手 --serve\n  ↓ 启动失败 / 超时 / 连续错误\n一次性 lg-capture.exe\n  ↓ 仍失败\nPowerShell 合成脚本（较慢，但总在）",
      },
      {
        kind: "list",
        items: [
          "流式引擎连续 12 帧合成失败或连续 5 次编码失败 → stdout 推 `{\"event\":\"error\"}` → 宿主立即降回按需捕获",
          "流失败后指数冷却：**30 s → 60 s → 2 min → 4 min → 8 min → 10 min**；冷却期内 `/state` 直接走按需捕获",
          "看门狗每 1.1 秒用 `probe` 检查声称在流式的助手；连续 3 次不应答就停流并回退",
          "宿主按页面自报的 `perf:` 调捕获帧率：窗口暂停 2 fps、掉帧到目标 60% 以下 4 fps、正常 8 fps（只改 `std::atomic<int> fps`）",
          "遮挡合成：WGC 抓 Progman 作底图 → 按 z-order 从最底层往上找 DSH 下方可见且重叠的普通窗口 → 跳过外壳类 / 同进程 / 同标题 / 过小窗口 → 预乘 alpha 合成 → 缩到长边 1600 px、JPEG q82、stage 文件成功后 `rename()` 覆盖",
          "无边框捕获：QI `IGraphicsCaptureSession3` → `put_IsBorderRequired(false)`（Windows 11 / 10 20348+）",
        ],
      },
      { kind: "p", text: "### 原生音频助手 `bin/lg-audio.exe`" },
      {
        kind: "p",
        text:
          "源码 `tools/audio/lg-audio.cpp`。通过 **WASAPI loopback** 采集系统混音，做 FFT 后按行输出 **128 个频段值**（0–1）。宿主把它并入 SSE `/audio/stream` 推给页面；新版 SSE 不可用时退回 16 ms 轮询 `/audio/spectrum`；`lg-audio.exe` 缺失时再退回 Chromium 的 `getDisplayMedia`。",
      },
      { kind: "p", text: "### 静态链接" },
      {
        kind: "p",
        text:
          "两个助手都用 `-static -static-libgcc -static-libstdc++` 编译，保证没有 MSYS2 的机器也能直接运行，避免回退到慢速 PowerShell 合成。构建脚本依次寻找 MSYS2 UCRT64 的 `clang++`、PATH 上的 `clang++` / `g++`，也可用 `LG_CLANG` 显式指定。原生助手使用 GCC（MinGW-w64）构建并静态链接 libstdc++ / libgcc，适用 GCC Runtime Library Exception（见仓库 `LICENSE` 与 `NOTICE`）。",
      },
    ],
  },
  {
    id: "usage",
    title: "配置与使用",
    mono: "DOC.04 / CONFIGURATION",
    blocks: [
      {
        kind: "table",
        head: ["标签", "内容"],
        rows: [
          ["**液态玻璃背景**", "外观组（同步壁纸、模糊、饱和、着色、霜面、压暗、流动）+ 五种颜色模式 + 渲染与状态（显卡、智能预设、后端、帧率、动态分辨率、遮挡合成、文字颜色）+ 实时指标（模式、FPS、分辨率、累计帧、ms、gap、版本）"],
          ["**壁纸引擎**", "状态行、玻璃开关、玻璃外观折叠区、搜索 / 类型筛选 / 刷新、WE 库网格、属性面板、网页壁纸自有属性、本地文件、预设、声音面板"],
          ["**elysia395 兼容**", "检测结果、插件名、profile 路径、重启提示；只读展示配置；接管与迁移仍在完善"],
          ["**灵动岛**", "独立开关；材质（自动 / 液态 / 磨砂，透明度、模糊、饱和、亮度、高光、颗粒六参数）；布局（居中 / 左 / 右、尺寸 0.85–1.25、动画完整 / 减弱 / 关闭）；专注计时（启用、被动停留阈值、自动再来、严格模式）"],
          ["**插件管理**", "版本、GitHub / npm 直达、诊断日志导出与复制、三渠道更新检查、壁纸状态与刷新、恢复默认"],
        ],
      },
      { kind: "p", text: "### 外观滑条（默认值来自 `client/src/01-bootstrap.js`）" },
      {
        kind: "table",
        head: ["控件", "范围", "默认", "作用"],
        rows: [
          ["背景模糊", "0–48 px", "10 px", "唯一控制模糊半径的滑条；0 = 清晰原图"],
          ["背景饱和", "1.0–2.4", "1.4", "提高壁纸色彩浓度"],
          ["玻璃着色", "0–100%", "55%", "色温与整体偏白 / 偏冷，不负责厚度"],
          ["霜面浓度", "0–100%", "34%", "**唯一**控制玻璃厚度的滑条；越高越像磨砂玻璃"],
          ["壁纸压暗", "0–60%", "8%", "压暗背景，提升文字可读性"],
          ["液态流动", "0–1.5", "0.9", "折射、色散、焦散的流动强度；0 = 按需渲染"],
          ["文字颜色", "自动 / 深色 / 浅色", "自动", "自动模式按背景亮度决定黑白"],
          ["颜色模式", "五种", "跟随主题", "见下表"],
          ["自定义颜色", "`#rrggbb`", "`#8ab4ff`", "自定义模式下的玻璃基色"],
          ["按壁纸自动深浅", "开 / 关", "开", "自动 / 智能模式下按亮度切换明暗"],
        ],
      },
      { kind: "p", text: "### 五种颜色模式" },
      {
        kind: "table",
        head: ["模式", "行为"],
        rows: [
          ["**跟随主题**", "玻璃底色跟随 DSH 的浅色 / 深色主题"],
          ["**浅色**", "强制浅色玻璃，文字同步取反"],
          ["**深色**", "强制深色玻璃，文字同步取反"],
          ["**自定义颜色**", "用一个 `#rrggbb` 基色混出四层表面色，透明度曲线不变"],
          ["**智能取色**", "从当前壁纸取主色：图片用 `createImageBitmap` 采样，视频 seek 到约 30% 抓一帧，场景壁纸采样实时捕获图；网页壁纸改用预览图"],
        ],
        note: "自动 / 智能模式下亮度 ≥ 0.54 切浅色，≤ 0.46 切深色，中间迟滞带避免闪烁；切换模式有 240 ms 数值插值。每个模块、每种模式各存一份：moduleValues[module].modeValues[mode]。",
      },
      { kind: "p", text: "### 自适应文字" },
      {
        kind: "list",
        items: [
          "`measureInk()` 把壁纸缩到 24×24，测量平均亮度 `lum`、聊天文字所在列亮度 `content` 与全图标准差 `busy`；列采样读取真实侧边栏宽度（`[data-sidebar-scrollport]`）",
          "`decideInk()` 按 sRGB 合成「壁纸亮度 × (1 − α) + 霜面色 × α」，比较黑 / 白候选 WCAG 对比度，**目标 7:1**",
          "霜面不够时自动值只会增加厚度；用户滑条是下限，不会被自动逻辑调低",
          "token 层以 **4.5:1** 再验证实际霜面 + 壁纸组合，不达标继续加厚或换墨色",
          "**手动选择永远优先**；光标取墨色反色（CSS `caret-color`）",
        ],
      },
      { kind: "p", text: "### 壁纸格式与本地文件" },
      {
        kind: "table",
        head: ["类别", "扩展名"],
        rows: [
          ["图片", "`png` `jpg` `jpeg` `webp` `bmp` `avif`"],
          ["动态图", "`gif` `apng`"],
          ["视频", "`mp4` `webm` `mkv` `mov` `m4v`"],
          ["音频（播放列表 / 分析）", "`mp3` `flac` `wav` `ogg` `m4a` `aac` `opus`"],
        ],
        note: "文件浏览器从盘符根目录开始，每个目录最多列出 400 个文件；属性面板：对齐（覆盖 / 包含 / 拉伸 / 逐像素）、位置 X/Y 0–100、翻转 X/Y、播放速度 0.25–2.00×、音量 0–1、静音、恢复默认；预设最多 24 条，导入接受 `{ \"wp\": { ... } }` 或直接一个参数对象。",
      },
      { kind: "p", text: "### 性能档位与五层保护" },
      {
        kind: "table",
        head: ["显卡特征", "默认档", "后端", "帧率", "动态分辨率", "遮挡合成"],
        rows: [
          ["Intel Iris Xe / UHD / HD、AMD Radeon Graphics / Vega、Apple M、Mali、Adreno、PowerVR；未知 / 虚拟机 / 软件渲染", "核显保命", "WebGL", "30", "是", "是"],
          ["GTX 10 / 16、RTX 20 / 30、RX 5000–7000、Arc A", "独显均衡", "WebGL", "60", "是", "是"],
          ["RTX 40 / 50、RTX A、RX 9000、Arc B", "火神狂暴", "WebGPU（回落 WebGL）", "144", "否", "是"],
        ],
        note: "手动可选帧率 24 / 30 / 40 / 48 / 60 / 90 / 120 / 144 / 无限制；手动帧率超过安全档或核显超过 40 FPS 时面板显示 ⚠。智能预设只写性能参数，不改壁纸与观感。",
      },
      {
        kind: "table",
        head: ["层", "机制"],
        rows: [
          ["1. 生命周期熔断", "窗口隐藏 / 失焦 → 立刻停 rAF；回来等 300 ms 防抖再恢复"],
          ["2. 帧率上限", "按档位限制 30 / 60 / 144，或手动指定"],
          ["3. 动态分辨率", "连续 10 个慢帧 → 1.0 → 0.8 → 0.65 → 0.5；连续 300 个流畅帧升回；默认从 0.8 起步；目标帧率 ≤ 40 时 0.8 即上限"],
          ["4. 按需渲染（WebGL）", "液态流动 ≤ 0.02 时，1.5 秒后完全挂起；移动 / 点击 / 滚轮 / 拖动立即唤醒。WebGPU 尚未接入"],
          ["5. 逃生舱", "`webglcontextlost` → 冻结 GPU，切静态半透明遮罩 + 提示条；10 分钟内第二次 → 自动关闭插件，可重试"],
        ],
        note: "证据式回滚：手动帧率超出安全档后，运行中连续 5 秒超预算（max(30, 1000 / fps × 1.4)）会自动回落到本机安全档并在面板提示。",
      },
      { kind: "p", text: "### 设置存储、恢复与清理" },
      {
        kind: "list",
        items: [
          "主键：`localStorage[\"dsh-liquid-glass.settings.v3\"]`；旧版键 `dsh-liquid-glass.settings.v2` 只在新版本从未写入 v3 时作为迁移来源",
          "灵动岛相关：`dsh-liquid-glass.island.focus.v1`（专注进度与轮次）、`dsh-liquid-glass.island.weather.v1`（天气缓存）",
          "宿主配置文件：`~/.dsh/dsh-island-config.json`（删除即恢复默认）、`~/.dsh/dsh-island-usage.json`（用量，保留 30 天）",
          "临时目录：`%TEMP%\\dsh-liquid-glass`（`wallpaper.jpg`、`gate.ps1`、复制出的 `lg-capture-<size>-<mtime>.exe` 等）",
          "“恢复默认”把整份设置重置为 `DEFAULT_SETTINGS`；不删除壁纸文件，也不调用 WE",
        ],
      },
      {
        kind: "code",
        lang: "text",
        title: "设置结构（v3）",
        code:
          "settings\n├─ enabled / wallpaper / source / renderMode / fps / autoScale / behind\n├─ module                 // glass | wallpaper | elysia\n├─ moduleValues\n│  ├─ glass      { blur, saturation, flow, colorMode, customColor, ink, modeValues }\n│  ├─ wallpaper  { ... }\n│  └─ elysia     { ... }\n│     └─ modeValues { auto | light | dark | custom | intelligent }\n│        └─ { tint, veil, dim, ink, customColor, autoInvert }\n├─ wp                     // fit / panX / panY / flipX / flipY / rate / volume / muted\n├─ wpPresets              // 最多 24 条\n├─ wpProps                // 每个网页壁纸自己的属性\n├─ audio                  // enabled / list / rate / volume / reactive\n├─ island                 // 灵动岛总开关\n├─ islandMaterial         // mode(auto|liquid|frost) / opacity / blur / saturation / brightness / highlight / grain\n├─ islandLayout           // position(center|left|right) / size(0.85-1.25) / animation(full|reduced|off)\n└─ islandFocus            // enabled / idleMinutes / autoRepeatMinutes / strict",
      },
      { kind: "p", text: "### 更新与回滚 · 卸载与清理" },
      {
        kind: "list",
        items: [
          "更新：插件管理 → 更新与下载，同时查询 npm / git tag / GitHub Releases；结果缓存 10 分钟，`/liquid-glass/update?force=1` 强制刷新；装包仍走 `plugin_manager install_bundle`",
          "回滚：用旧版本重新打包（`git checkout v.<旧tag>` 后 `npm pack`，或 `npm pack dsh-theme-engine@<版本>`）再执行 `plugin_manager install_bundle`，然后重启 DSH",
          "卸载：在 DSH 的插件管理里移除 bundle 并重启；按需删除 `%TEMP%\\dsh-liquid-glass` 与 `~/.dsh/dsh-island-*.json`",
          "卸载后可在页面控制台执行 `localStorage.removeItem(\"dsh-liquid-glass.settings.v3\")` 清掉残留设置（同时移除 `v2` 旧键）",
        ],
      },
    ],
  },
  {
    id: "develop",
    title: "开发与构建",
    mono: "DOC.05 / BUILD",
    dev: true,
    blocks: [
      {
        kind: "code",
        lang: "powershell",
        title: "命令",
        code:
          "npm run build:client   # client/src/*.js → client/client.js（零第三方依赖）\nnpm run build:capture  # tools/capture/lg-capture.cpp → bin/lg-capture.exe\nnpm run build:audio    # tools/audio/lg-audio.cpp → bin/lg-audio.exe\nnpm test               # node:test：版本解析、流冷却、MIME、灵动岛、语言、WebWallGL、超分…\nnpm run check          # 校验 client/client.js 与源码同步\nnpm pack --dry-run     # 检查发布包内容",
      },
      {
        kind: "list",
        items: [
          "原生助手需要 C++ 编译器：脚本依次找 MSYS2 UCRT64 的 `clang++`、PATH 上的 `clang++` / `g++`；也可用 `LG_CLANG` 显式指定",
          "编译参数带 `-static -static-libgcc -static-libstdc++`，保证没有 MSYS2 的机器也能直接跑",
          "`npm run build` 等价于 `npm run build:client`；`npm run check` 即 `node scripts/build-client.mjs --check`",
          "改 `client/src/*.js` 后要 `npm run build:client` 再 Ctrl+R；改 `index.js` / `host/*` 要重启 DSH；改 `tools/*.cpp` 要重编 `.exe` 再重启",
        ],
      },
      {
        kind: "code",
        lang: "text",
        title: "CI（Windows runner）",
        code:
          "1. npm test\n2. npm run check（客户端产物与源码同步）\n3. node --check 检查 index.js、host/*.js、scripts/*.mjs\n4. 在最小 PATH 下运行 bin/lg-capture.exe version\n5. npm pack --dry-run 检查发布清单",
      },
    ],
  },
  {
    id: "faq",
    title: "常见问题排查（FAQ）",
    mono: "DOC.06 / FAQ",
    blocks: [
      {
        kind: "faq",
        items: [
          {
            q: "装好了，但侧边栏没有「主题引擎」",
            a: [
              "确认安装后**刷新过页面**；`sidebar.panellist` 的注册需要页面重新加载",
              "确认包里的 `cordis.patch.yml` 被安装器应用；源码安装时目标路径必须是包含 `package.json` 的目录",
              "打开 DSH 的插件管理，确认 `dsh-theme-engine` 已在 bundle 列表里",
              "如果只有宿主没起来，`/liquid-glass/state` 会 404；重启 DSH，让 `index.js` 的新路由挂上",
            ],
          },
          {
            q: "玻璃是黑的 / 完全看不到壁纸",
            a: [
              "先确认总开关和「同步桌面壁纸」都开着",
              "看「背景来源」：真实桌面需要抓屏权限；壁纸本体模式对视频 / 静态文件不截图（WE 场景壁纸除外）",
              "打开诊断日志，检查 `capture.engine`、`capture.error`、`captureFallback`；显示 `powershell` 说明 `bin/lg-capture.exe` 没跑起来",
              "如果 `webglcontextlost` 连续出现两次，插件会主动关闭自己；提示条或侧边栏可以重试",
              "远程桌面 / 虚拟机可能没有可用 WebGL；此时进入静态半透明遮罩，而不是黑屏",
            ],
          },
          {
            q: "壁纸看起来有一层雾 / 发白",
            a: [
              "降低「霜面浓度」，它才是控制厚度的旋钮；「玻璃着色」只调色温",
              "壁纸引擎标签里如果关了「启用液态玻璃」，玻璃会退回中性参数（饱和 1、模糊 0、流动 0），看起来更「生」",
              "检查是否同时开了其他会盖住背景的插件或 DSH 内置遮罩",
              "深色 / 浅色模式下分别保存了一份参数，切模式时看到的可能不是同一组值",
            ],
          },
          {
            q: "视频壁纸循环时黑一下",
            a: [
              "这是解码器回到 0:00 时的近黑帧。插件在三处拦它：引擎按住暗帧、宿主拒收突然变暗的合成帧、客户端用「上一张已接受帧」比较",
              "如果仍然出现，导出日志，重点看 `capture.lum`、`capture.refused`、`blackframe:`",
              "暗色壁纸本身不会被误杀：规则只在「上一帧亮、这一帧突然暗」时触发，最多连拒 2 帧",
            ],
          },
          {
            q: "没有声音 / 律动不动",
            a: [
              "本地播放列表：确认「播放本地音频」打开，点一次「试听」解除浏览器自动播放限制",
              "系统音频：需要浏览器授权共享；取消授权会显示「已取消系统音频授权」",
              "网页壁纸（如音域回响）的音频需要 `bin/lg-audio.exe`；缺失时退回 `getDisplayMedia`。看诊断日志里的 `audio.spectrum`",
              "确认「音频律动」开关是开的；它只影响 shader 的 `uBeat`，不影响播放本身",
            ],
          },
          {
            q: "Wallpaper Engine 显示未检测到",
            a: [
              "确认 WE 是通过 Steam 安装的，且 `steamapps/workshop/content/431960` 存在",
              "插件会读注册表 `HKCU\\Software\\Valve\\Steam\\SteamPath` 和 `libraryfolders.vdf`；如果 Steam 库在移动硬盘上，确认盘符可访问",
              "没装 WE 也能用：本地文件、属性面板和预设都在，只是没有库网格",
            ],
          },
          {
            q: "核显发热 / 掉帧",
            a: [
              "智能预设选「核显保命档」，帧率 30，打开动态分辨率",
              "把「背景模糊」和「液态流动」降低，或者把流动设为 0 使用按需渲染",
              "关闭「合成被遮挡的窗口」可以省掉每次抓取的窗口合成开销",
              "不要把核显帧率开到 40 以上：没有独显的机器，多出来的帧主要是热量",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "devstate",
    title: "开发者附录：状态 JSON · 路由响应 · 事件流",
    mono: "DOC.DEV / STATE + EVENTS",
    devOnly: true,
    blocks: [
      {
        kind: "p",
        text: "以下示例用于说明响应形状，**数值为示意**；字段以仓库源码为准（来源已在每段标题标注）。",
      },
      {
        kind: "code",
        lang: "json",
        title: "GET /liquid-glass/state?source=desktop —— 来源 index.js:578",
        code:
          '{\n  "ok": true,\n  "available": true,\n  "name": "wallpaper.jpg",\n  "mtime": 1797136800000,\n  "bytes": 482113,\n  "digest": "a3f1c9e2b7d4",\n  "source": "desktop",\n  "kind": "image",\n  "appsBehind": true,\n  "apps": ["Code", "Chrome"],\n  "captureSize": [1600, 900],\n  "captureBehind": true,\n  "captureEngine": "wgc-stream",\n  "captureMs": 32,\n  "stateTtlMs": 700,\n  "streaming": true,\n  "live": true,\n  "streamFps": 8,\n  "streamFrames": 142,\n  "streamDropped": 0,\n  "streamFailures": 0,\n  "streamCooldownMs": 0,\n  "borderless": true,\n  "captureError": null,\n  "captureHelper": "lg-capture.exe",\n  "captureFallback": null,\n  "captureLastFallback": null,\n  "captureLastFallbackAt": 0,\n  "clientReady": "ready:26.12.13-195053",\n  "clientHardware": "hw:tier=igpu;renderer=Intel(R) Iris(R) Xe",\n  "clientBench": null,\n  "bench": 0,\n  "elysia": { "installed": false }\n}',
      },
      {
        kind: "code",
        lang: "json",
        title: "GET /liquid-glass/island/state —— 来源 host/island.js",
        code:
          '{\n  "rev": 128,\n  "serverNow": 1797136800123,\n  "heartbeatAt": 1797136799500,\n  "sessions": [\n    {\n      "sessionId": "s_01",\n      "status": "awaiting_approval",\n      "displayStatus": "awaiting_approval",\n      "priority": 1002.4,\n      "pendingApprovals": 1,\n      "activeSubagents": 0,\n      "usage": { "uncachedInput": 1200, "cacheRead": 8400, "cacheWrite": 300, "output": 640 }\n    }\n  ],\n  "usageWindows": { "today": { "peak": {}, "offPeak": {} }, "rolling7d": {}, "rolling30d": {} },\n  "system": { "cpu": 0.14, "memory": { "used": 0, "total": 0 }, "gpu": null, "temp": null },\n  "pricing": null,\n  "token": "<same-origin only>"\n}',
      },
      {
        kind: "code",
        lang: "text",
        title: "SSE GET /liquid-glass/audio/stream —— 来源 host/audio.js:253",
        code:
          'data: {"bins":[0.012,0.041,0.118, ... 128 个频段], "frames": 9021}\n\n: keep-alive\n\nevent: idle\ndata: {}\n\n',
      },
      {
        kind: "code",
        lang: "text",
        title: "捕获助手行协议输出 —— 来源 host/helper.js · tools/capture/lg-capture.cpp",
        code:
          '{"event":"frame","file":"wallpaper.stage.jpg","digest":"…","ms":31.8,"lum":0.412,"fingerprint":"…"}\n{"event":"error","code":"compose-failed","streak":12}',
      },
      {
        kind: "list",
        items: [
          "错误事件 `{\"event\":\"error\"}`：流式引擎连续 12 帧合成失败或连续 5 次编码失败时输出 → 宿主立即降回按需捕获，并进入指数冷却 30 s → 60 s → 2 min → 4 min → 8 min → 10 min",
          "看门狗：每 1.1 s 用 `probe` 检查声称流式的助手，连续 3 次不应答 → 停流并回退（`host/helper.js`）",
          "回退原因：`captureFallback` / `captureLastFallback` 记录当前与最近一次回退引擎（stream → once → powershell）；诊断日志里 `capture.engine`、`capture.error`、`captureFallback` 可直接定位",
          "暗帧闸门：宿主侧上一帧亮度 > 0.12、这一帧 < 0.05 时丢弃并继续供上一张，连续两次后第三次相信；客户端 `isBlackSwap()`（`client/src/06-guard.js`）最多连拒 2 帧",
          "灵动岛健康：`/island/health` 暴露心跳延迟、待审批 / 提问数与 `degradedReasons` / `lastReducerError`；`?trace=1` 返回最近 50 条 `{sessionId, eventType, beforeStatus, afterStatus, durationUs}` 归约轨迹",
          "事件来源：`session/created`、`session/disposed`、`session/event`（`turn/start`、`step/start`、`tool/call`、`tool/result`、`assistant/message`、`approval/asked`、`approval/decided`、`turn/end`、`user/message`）、`agent/status`、`agent/error`、`subagent/start`、`subagent/end`（`host/island.js`）",
          "客户端上报：`/log?msg=` 接收 `ready:` / `hw:` / `perf:` / `overlay:` / `bench:` 前缀（`index.js` · `client/src/06-guard.js`）",
        ],
      },
    ],
  },
]
