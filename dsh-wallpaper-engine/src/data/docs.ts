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
          "**DSH Wallpaper Engine** 是从 [DSH Theme Engine](https://github.com/ShuoweiFu/DSH-Theme-Engine) 提取出来的 Wallpaper Engine 壁纸引擎核心：宿主模块负责扫描本机 Steam / Wallpaper Engine 库、处理视频 / 网页 / 场景三类项目、镜像网页壁纸并读取 scene.pkg 条目；客户端 WebWallGL 负责把场景实时渲染到 WebGL2 画布。",
      },
      {
        kind: "table",
        head: ["项", "要求"],
        rows: [
          ["Node.js", "**≥ 20**；宿主模块零 npm 依赖，示例宿主只用 `node:http`"],
          ["系统", "库扫描 / `config.json` / 切换壁纸需要 **Windows + Steam + Wallpaper Engine**（找不到时返回空数据而不抛错）"],
          ["浏览器", "网页壁纸沙箱需要现代 iframe；WebWallGL 场景渲染需要 **WebGL2**"],
          ["音频", "loopback 需 Electron 主进程；128-bin 频谱助手 `lg-audio.exe` 不在本仓库内"],
          ["许可", "**Apache-2.0**；与 [elysia395/dsh-wallpaper-engine](https://github.com/elysia395/dsh-wallpaper-engine)（MIT）是两个独立项目"],
        ],
      },
      {
        kind: "code",
        lang: "bash",
        title: "clone / test / standalone host",
        code:
          "git clone https://github.com/ShuoweiFu/DSH-Wallpaper-Engine.git\ncd DSH-Wallpaper-Engine\nnpm test          # 13 项 node:test 单元测试\nnpm run host      # 独立宿主：http://127.0.0.1:18787/wallpaper-engine/we",
      },
      {
        kind: "p",
        text: "在 DSH 插件或任何提供 `webServer.register({ kind, path, resource | handler })` 的宿主里挂载壁纸路由：",
      },
      {
        kind: "code",
        lang: "js",
        title: "mount wallpaper host routes",
        code: `import { registerWallpaperHost } from "./src/host/routes.js";

const dispose = registerWallpaperHost(ctx.webServer, {
  basePath: "/wallpaper-engine", // 默认；DSH Theme Engine 用 /liquid-glass
});

// 也可以直接调用宿主模块
import { weState, applyWeWallpaper } from "./src/host/wallpaper-engine.js";
const state = await weState();
console.log(state.installed, state.current?.title, state.items.length);`,
      },
      {
        kind: "code",
        lang: "html",
        title: "WebWallGL client scripts",
        code: `<script src="./src/client/wwgl-codec.js"></script>
<script src="./src/client/wwgl-shader.js"></script>
<script src="./src/client/wwgl-scene.js"></script>
<script src="./src/client/wwgl-particle.js"></script>
<script src="./src/client/wwgl-render.js"></script>
<script src="./src/client/wwgl-player.js"></script>
<script>
  const player = new window.__DSH_WWGL.Player(container, { apiBase: "/wallpaper-engine" });
  await player.load(sceneId);
</script>`,
      },
      {
        kind: "callout",
        tone: "warn",
        title: "交互演示如何联动本机 / 上传本地壁纸",
        text:
          "站点的 `#/demo` 提供两条真实链路：① 在本机运行 `DSH-Wallpaper-Engine` 的 `npm run host`（默认 `http://127.0.0.1:18787/wallpaper-engine`，宿主返回 CORS 头并应答 OPTIONS），在页面「连接本机 Wallpaper Engine」点连接即可读取真实 WE 库、预览视频 / WebWallGL 场景 / 网页沙箱镜像，并真实调用 `POST /we/apply`；② 直接上传视频、网页（单 HTML 或文件夹）、场景（scene.pkg 或含 scene.json 的文件夹），文件写入本机浏览器 IndexedDB（`dsh-we-local`）刷新后仍在，网页与场景通过 Service Worker 的 `./__local/` 虚拟路径由真实 WebWallGL 引擎加载。浏览器出于安全不能直接读取本机 Steam / 磁盘，所以本机联动需要这个本地宿主。",
      },
      {
        kind: "callout",
        tone: "info",
        title: "默认前缀",
        text:
          "提取后的独立路由默认前缀是 `/wallpaper-engine`，WebWallGL 的 `apiBase` / `baseUrl` 默认值同步改为 `/wallpaper-engine`。接入 DSH Theme Engine 时传 `basePath: \"/liquid-glass\"` 并把 `apiBase` 设为 `/liquid-glass`。",
      },
    ],
  },
  {
    id: "routes",
    title: "宿主路由",
    mono: "DOC.02 / HOST ROUTES",
    blocks: [
      {
        kind: "p",
        text:
          "`src/host/routes.js` 导出 `wallpaperHostRoutes(options)`（路由表）与 `registerWallpaperHost(webServer, options)`（注册并返回 disposer）。GET 路由使用 DSH 的 `resource(request) -> Response`；`POST /we/apply` 使用 node 风格 `handler(req, res)`，因为 resource 路由在 DSH 里只处理 GET/HEAD。",
      },
      {
        kind: "table",
        head: ["路由（默认前缀 /wallpaper-engine）", "方法", "作用"],
        rows: [
          ["`/we`", "GET", "库状态：installed / installRoot / roots / running / steamRunning / current / items / monitors / recent；`?force=1` 跳过 20 s 缓存"],
          ["`/we/apply`", "POST `{ id }`", "`wallpaper64.exe -control openWallpaper -file <filePath>`；id 必须是数字且命中本地扫描结果"],
          ["`/we/preview?id=`", "GET", "项目预览图 / 动态图（Range 支持）"],
          ["`/elysia`", "GET", "只读 elysia395 检测结果与配置快照"],
          ["`/wwgl/scenes`", "GET", "可交给 WebWallGL 的场景项目列表"],
          ["`/wwgl/manifest?id=`", "GET", "`scene.json` + 包条目表"],
          ["`/wwgl/entry?id=&path=`", "GET", "单个包条目；支持 `offset` / `length` 局部读取"],
          ["`/fs?path=`", "GET", "媒体文件浏览器；空路径返回盘符根"],
          ["`/media?path=`", "GET", "本地媒体文件：视频 / 音频 / 动态图 Range 流"],
          ["`/web/open?dir=`", "GET", "打开并镜像一个 workshop 网页壁纸文件夹"],
          ["`/web/props?dir=`", "GET", "网页壁纸 project.json 的属性 schema"],
          ["`/web-logs`", "GET", "沙箱页面转发的日志（最多 160 条）"],
          ["`/web/…`", "GET", "镜像目录静态资源；HTML 注入垫片；越界 403、过大 413"],
          ["`/audio/loopback` `/audio` `/audio/spectrum` `/audio/stream` `/audio/stop`", "GET", "音频 loopback 状态、128-bin 频谱启动 / SSE 推送 / 停止"],
          ["`/capture/state` `/capture/frame.jpg` `/capture/stop`", "GET", "WGC 实时捕获：启动流、取最新一帧（桌面 + 锚点窗口下方所有可见普通窗口）、停止；`?target=foreground`（默认，当前前台窗口）/ `auto` / `dsh` / `hwnd:0x…` / `title:…` / `class:…`；lg-capture.exe 复制自 DSH 插件并扩展了 target 接口"],
        ],
        note: "`/capture/*` 移植自 DSH Theme Engine 的 lg-capture.exe + host/helper.js，仅 Windows 10 1903+ 可用；本仓库把合成范围从「与 DSH 窗口重叠的窗口」扩展为「位于 anchor 窗口下方（Z 序更低）的所有可见普通窗口」。DSH 插件里把壁纸中枢与抓屏合成为 `/liquid-glass/wallpaper` 的复合路由仍不在本仓库。",
      },
      {
        kind: "code",
        lang: "js",
        title: "client helper (src/client/we-client.js)",
        code: `import { createWeClient } from "./src/client/we-client.js";
const client = createWeClient({ apiBase: "/wallpaper-engine" });
const state = await client.state();           // GET /we
await client.apply(state.items[0].id);        // POST /we/apply
client.previewUrl(state.items[0].id);         // /we/preview?id=...
const manifest = await client.wwglManifest(id); // /wwgl/manifest?id=...`,
      },
    ],
  },
  {
    id: "project-types",
    title: "三类壁纸项目",
    mono: "DOC.03 / PROJECT TYPES",
    blocks: [
      {
        kind: "table",
        head: ["类型", "处理方式"],
        rows: [
          ["**video**", "从 `project.json` 解析主文件，`streamFile()` 提供 HTTP Range 206；渲染端直接 seek，不经过 Wallpaper Engine 进程"],
          ["**web**", "`openWebRoot(dir)` 校验后镜像一个文件夹到无 `allow-same-origin` 的沙箱 iframe；HTML 注入存储 / 错误 / WE 运行时垫片"],
          ["**scene**", "宿主解析 `scene.pkg`（或散装 `scene.json` 目录）包表并按条目读取；客户端 WebWallGL 解码、翻译着色器并在 WebGL2 渲染"],
          ["**app / other**", "有预览图则只展示预览图并说明无法直接应用；无预览图时提示"],
        ],
      },
      {
        kind: "list",
        items: [
          "`projectType()` 把 `project.json` 的 `type` 归一化为 `video / scene / web / app / other`。",
          "主文件缺失时的回退：scene → `scene.pkg`，web → `index.html`，其余视为无效项目。",
          "Steam 库根来自注册表 `HKCU\\Software\\Valve\\Steam` 的 `SteamPath`、三个默认安装路径，以及各库 `steamapps/libraryfolders.vdf` 的 `path`；按规范化路径与 workshop id 双向去重。",
          "预览图只接受 workshop 目录内真实存在的文件；标签按逗号拆分并截断到 8 个。",
        ],
      },
      {
        kind: "callout",
        tone: "warn",
        title: "安装目录没有 Wallpaper Engine 时",
        text:
          "所有探测函数返回 `null` / 空列表：`/we` 返回 `installed: false` 与空 `items`，`/we/apply` 返回错误；`/fs` 与 `/media` 仍可用于本地图片 / 视频，`/wwgl/scenes` 返回空列表。",
      },
    ],
  },
  {
    id: "web-sandbox",
    title: "网页壁纸沙箱",
    mono: "DOC.04 / WEB SANDBOX",
    blocks: [
      {
        kind: "p",
        text:
          "网页壁纸是第三方 HTML 文件夹，宿主不能直接把它交给主页面。`web-frame.js` 只开放**一个** workshop 文件夹，并把它映射到 `${base}/web/` 前缀路由：",
      },
      {
        kind: "list",
        ordered: true,
        items: [
          "`openWebRoot(dir)`：要求目录真实存在、含 `index.html`，且位于某个 Steam 库的 `steamapps/workshop/content/431960` 之内；否则返回 `not-a-folder / no-index / outside-library`。",
          "`serveWebFile(relative)`：解码路径后 `resolve()` 折叠 `..`，结果必须仍在当前镜像根前缀内（越界 403）；单文件上限 96 MB（413）。",
          "扩展名白名单（HTML / JS / CSS / 图片 / 音视频 / Live2D 的 atlas·skel·moc3 / 字体 / wasm 等）；未知类型以 `application/octet-stream` + `nosniff` 返回并记日志。",
          "HTML 响应注入垫片：`localStorage` / `sessionStorage` 内存实现、`error` 与 `unhandledrejection` 转发到 `__log`、WE 的 `wallpaperPropertyListener` 等运行时接口与默认属性。",
          "属性 schema 由 `GET /web/props?dir=` 从 `project.json` 的 `general.properties` 读取：`bool / slider / combo / color / text`，按 `order` 排序；修改值经 `postMessage` 调用页面自己的 `applyUserProperties`。",
          "页面把错误与日志写回 `__log`（内存保留最多 160 条），可通过 `GET /web-logs` 取回用于诊断。",
        ],
      },
      {
        kind: "code",
        lang: "js",
        title: "client usage",
        code: `const opened = await fetch(base + "/web/open?dir=" + encodeURIComponent(item.dir)).then(r => r.json());
// opened.url → /wallpaper-engine/web/index.html
const iframe = document.createElement("iframe");
iframe.setAttribute("sandbox", "allow-scripts allow-pointer-lock"); // 不带 allow-same-origin
iframe.src = opened.url;
const { props } = await fetch(base + "/web/props?dir=" + encodeURIComponent(item.dir)).then(r => r.json());
iframe.contentWindow.postMessage({ type: "applyUserProperties", properties: { ... } }, "*");`,
      },
    ],
  },
  {
    id: "yuyu",
    title: "音频响应网页壁纸（含音域回响）",
    mono: "DOC.04B / AUDIO ECHO",
    blocks: [
      {
        kind: "p",
        text:
          "**所有音频响应型网页壁纸**（代表是音域回响，Wallpaper Engine workshop id `3747222633`）都会在沙箱 iframe 里调用 `wallpaperRegisterAudioListener(cb)`，期待引擎送入 **128 段频谱**；自带浅色 / 深色开关的壁纸还会在 `project.json` 里声明 `light / day / bright` 布尔属性。DSH-Wallpaper-Engine 的 `src/client/we-audio.js` 与本站 `#/demo` 对任意网页壁纸一视同仁，不按壁纸 id 写死。",
      },
      {
        kind: "list",
        ordered: true,
        items: [
          "**垫片**（宿主 `web-frame.js` 注入，或本地上传网页由 Service Worker 注入）提供 `wallpaperRegisterAudioListener` 与 WE 运行时占位；页面注册监听后向父页面发送 `{ __lg: \"frame\", kind: \"audio\" }`。",
          "**父页面控制器** `createWebWallpaperBridge(iframe, { baseUrl })` 收到请求后按优先级推送 `{ __lg: \"audio\", bins }`：① 本机宿主 `/audio/spectrum` 探测 + `/audio/stream` SSE（宿主带 `lg-audio.exe` 时有效，900 ms 无帧自动放弃）；② 用户在页面手势中点击「启用系统音频」后通过 `getDisplayMedia({ video: true, audio: true })` + `AnalyserNode`（`fftSize = 256` → 128 bins，16 ms 推送）；③ 都不可用时垫片内置**合成频谱**持续驱动，壁纸不会停在静止帧。",
          "**自有属性面板**：`GET /web/props?dir=`（或本地上传文件夹里的 `project.json`）生成 `bool / slider / combo / color / text` 控件，修改后 `postMessage({ __lg: \"props\", props })` 送进页面并由垫片调用 `wallpaperPropertyListener.applyUserProperties`。",
          "**明暗方案**：`detectYuyuScheme()` / `resolveWallpaperScheme({ id, props, previewLum, previous })` 读取 `light|day|bright` 布尔开关（没有该属性时用预览亮度 0.42 / 0.5 迟滞）；`paneModeForScheme()` 让玻璃跟随画面明暗，`inkForScheme()` 取反得到墨色。",
        ],
      },
      {
        kind: "code",
        lang: "js",
        title: "src/client/we-audio.js",
        code: `import { createWebWallpaperBridge, resolveWallpaperScheme } from "./src/client/we-audio.js";

const bridge = createWebWallpaperBridge(iframe, {
  baseUrl: "http://127.0.0.1:18787/wallpaper-engine",
  onState: (s) => console.log("audio", s.state, s.detail)
});
bridge.postProps({ isLight: true });       // 壁纸自有属性
await bridge.startAudio();                 // 从用户点击调用，可弹出系统音频授权
const scheme = resolveWallpaperScheme({ id: "3747222633", props: { isLight: true } });
// → { scheme: "light", source: "prop:isLight=true", yuyu: true }`,
      },
      {
        kind: "callout",
        tone: "info",
        title: "在交互演示里体验",
        text:
          "选任意网页壁纸（本机 WE 或「本地上传」的网页文件夹），属性面板顶部会出现「音频响应网页壁纸 · 音频与自有属性」：可切换它自带的明暗开关、调整其他属性；未启用系统音频时用合成谱驱动，点「启用系统音频」后改为真实系统音频的 128 段频谱。",
      },
    ],
  },
  {
    id: "webwallgl",
    title: "WebWallGL 场景引擎",
    mono: "DOC.05 / WEBWALLGL",
    blocks: [
      {
        kind: "p",
        text:
          "场景壁纸由宿主宿主与浏览器两端协作：宿主解析包表并只读请求的条目，浏览器解码并渲染。整个引擎是**精简子集**，不是 Wallpaper Engine 的完整实现。",
      },
      {
        kind: "table",
        head: ["宿主接口", "说明"],
        rows: [
          ["`wwglScenes(force)`", "从 `weState()` 里筛出 `type === 'scene'` 且有主文件的项目"],
          ["`wwglManifest(id)`", "返回 `{ id, title, filePath, size, scene, entries }`；`entries` 每项 `{ path, size, type }`"],
          ["`wwglEntry(id, path)`", "读取整个条目"],
          ["`wwglEntryRange(id, path, offset, length)`", "读取条目片段；`.mdl` probe 只取头部字节"],
        ],
      },
      {
        kind: "table",
        head: ["客户端脚本（按顺序加载）", "职责"],
        rows: [
          ["`wwgl-codec.js`", "`lz4()`、`parseTex()`：LZ4 块与 TEXV/TEXB 纹理容器、DXT / RGBA mip / JPEG 解码"],
          ["`wwgl-shader.js`", "HLSL/Cg → GLSL ES 3.00 翻译：类型映射、`mul(a,b) => (b)*(a)`、`lerp / frac / saturate / atan2` 等内建"],
          ["`wwgl-scene.js`", "`buildScene()`：场景 JSON 解析、资源依赖、SceneScript 字段求值、`unsupported` preflight"],
          ["`wwgl-particle.js`", "`ParticleSystem`：CPU 模拟，最大 4000 粒子，sprite / spritetrail / rope 近似"],
          ["`wwgl-render.js`", "`Renderer`：WebGL2 绘制、效果链、纹理与文本、相机与确定性 camera shake、MSAA renderbuffer + blit"],
          ["`wwgl-player.js`", "`Player`：生命周期、DPR 上限 1.5、1600×900 像素预算、指针与音频钩子、apiBase 配置"],
        ],
      },
      {
        kind: "callout",
        tone: "warn",
        title: "能力边界与安全",
        text:
          "支持常见图像层、文本、粒子、常用材质与效果链；puppet / 骨骼模型、完整 SceneScript 生命周期与全部效果语义不保证。不支持的图层 / 着色器会记录到 `unsupported` 并跳过。场景脚本在页面环境运行，不是安全沙箱，只应加载可信 workshop 场景。",
      },
    ],
  },
  {
    id: "properties",
    title: "属性、预设与本地媒体",
    mono: "DOC.06 / PROPERTIES + MEDIA",
    blocks: [
      {
        kind: "table",
        head: ["属性", "取值", "默认", "作用"],
        rows: [
          ["`fit`", "cover / contain / stretch / pixel", "cover", "对齐方式；逐像素只放大不插值"],
          ["`panX` / `panY`", "0–100", "50", "任意对齐方式下平移，50/50 居中"],
          ["`flipX` / `flipY`", "开 / 关", "关", "水平 / 垂直镜像"],
          ["`rate`", "0.25–2.00×", "1", "视频与动态图倍速"],
          ["`volume`", "0–1", "0", "壁纸自带音轨音量"],
          ["`muted`", "开 / 关", "开", "只切 muted，不重新加载视频"],
        ],
      },
      {
        kind: "list",
        items: [
          "预设最多 24 条；只保存参数（`wp`），不保存壁纸文件；导入既接受 `{ \"wp\": { ... } }` 也接受直接参数对象。",
          "`listDirectory(target)` 空路径返回本机盘符根；每个目录最多列出 400 个受支持媒体文件（图片 / 动态图 / 视频 / 音频）。",
          "`streamFile()`：`bytes=start-end`、`bytes=-N` 后缀范围、越界返回 416 与 `content-range: bytes */total`；响应头 `accept-ranges: bytes`。",
          "`applyWeWallpaper(id)`：只接受数字 id，必须命中自己扫描到的项目且文件仍存在，然后调用 WE 控制通道切换。",
        ],
      },
    ],
  },
  {
    id: "elysia",
    title: "与 elysia395 兼容",
    mono: "DOC.07 / ELYSIA COMPAT",
    blocks: [
      {
        kind: "p",
        text:
          "DSH Theme Engine 把 [elysia395/dsh-wallpaper-engine](https://github.com/elysia395/dsh-wallpaper-engine) 视为互斥的背景模块：检测到它时只读其 `config.json` 做兼容展示，不导入其模块、不写任何文件。本仓库原样保留这一能力：",
      },
      {
        kind: "list",
        items: [
          "`elysiaEngineStatus()`：在 `DSH_PROFILE_DIR`、`~/.dsh/profiles/desktop|web|$DSH_PROFILE` 的 `package.json` 依赖 / `dsh.profile.bundles` 与 `node_modules` 目录里找名称匹配 `wallpaper|elysia` 且不是 `dsh-theme-engine` 的插件。",
          "`elysiaSettingsSnapshot(status)` / `normalizeElysiaConfig()`：只读 `DSH_WE_DATA_DIR/config.json` 或 `~/.dsh-wallpaper-engine/config.json`，兼容 `settings` 命名空间与旧版根对象，按 look / playback / glass / library / other 分组输出。",
          "`GET /elysia` 返回检测结果与快照；只使用 `readFile` / `stat`，没有任何写入路径。",
          "完整区别（形态、玻璃、吉祥物、场景渲染、音频、许可等）见「对比 elysia395」页与仓库 `docs/DIFFERENCES.md`。",
        ],
      },
      {
        kind: "callout",
        tone: "info",
        title: "一句话选择",
        text: "需要一键安装、带液态玻璃与吉祥物的完整 DSH 壁纸插件 → elysia395/dsh-wallpaper-engine；需要可嵌入、可审计、与 DSH Theme Engine 同源的壁纸引擎核心与宿主路由 → 本仓库。",
      },
    ],
  },
  {
    id: "architecture",
    title: "架构与提取映射（开发者）",
    mono: "DOC.08 / ARCHITECTURE",
    dev: true,
    blocks: [
      {
        kind: "table",
        head: ["本仓库文件", "职责", "DSH-Theme-Engine 来源"],
        rows: [
          ["`src/host/wallpaper-engine.js`", "库扫描 / 配置 / apply / 目录 / elysia 检测", "`host/wallpaper-engine.js`"],
          ["`src/host/wallpaper.js`", "detectWallpaper / MIME / Range streamFile", "`host/wallpaper.js`"],
          ["`src/host/web-frame.js`", "网页镜像 / 垫片 / 属性 / 日志", "`host/web-frame.js`"],
          ["`src/host/webwallgl.js`", "PKGV 包表与条目读取", "`host/webwallgl.js`"],
          ["`src/host/elysia-compat.js`", "只读 elysia 配置快照", "`host/elysia-compat.js`"],
          ["`src/host/audio.js`", "loopback + 128-bin 频谱", "`host/audio.js`"],
          ["`src/host/routes.js`", "Fetch 风格路由表 + POST 处理器", "`index.js` 壁纸路由块"],
          ["`src/client/wwgl-*.js`", "WebWallGL 引擎与 Player", "`client/src/17–21-wwgl-*.js`"],
          ["`src/client/we-client.js`", "路由 fetch 客户端", "新（封装 `13-we.js` 调用）"],
          ["`examples/server.mjs`", "独立 Node 宿主", "新"],
        ],
      },
      {
        kind: "code",
        lang: "bash",
        title: "standalone host",
        code: "npm run host\n# GET http://127.0.0.1:18787/wallpaper-engine/we\n# GET http://127.0.0.1:18787/wallpaper-engine/wwgl/scenes\n# GET http://127.0.0.1:18787/wallpaper-engine/elysia",
      },
    ],
  },
  {
    id: "devstate",
    title: "开发者附录：响应示例与事件",
    mono: "DOC.09 / DEV APPENDIX",
    dev: true,
    devOnly: true,
    blocks: [
      {
        kind: "p",
        text: "`GET /wallpaper-engine/we` 返回形状（截断示例）：",
      },
      {
        kind: "code",
        lang: "json",
        title: "/we",
        code: `{
  "ok": true,
  "installed": true,
  "installRoot": "D:\\\\Steam\\\\steamapps\\\\common\\\\wallpaper_engine",
  "roots": ["D:\\\\Steam"],
  "running": true,
  "steamRunning": true,
  "current": { "id": "2481001", "title": "极光 · 蓝调", "type": "video", "filePath": "...", "preview": "...", "tags": [] },
  "items": [
    { "id": "2481001", "title": "极光 · 蓝调", "type": "video", "file": "loop.mp4", "filePath": "...", "size": 24115200, "mtime": 1790000000000, "preview": "...", "tags": ["Abstract"] }
  ],
  "monitors": [{ "monitor": "0", "file": "..." }],
  "recent": ["极光 · 蓝调"],
  "configMtime": 1790000000000
}`,
      },
      {
        kind: "code",
        lang: "json",
        title: "/wwgl/manifest",
        code: `{
  "ok": true,
  "id": "2481002",
  "title": "深海光柱",
  "filePath": "...\\\\scene.pkg",
  "size": 1288490188,
  "scene": { "general": { "orthogonalprojection": { "width": 1920, "height": 1080 } }, "objects": [] },
  "entries": [
    { "path": "scene.json", "size": 18420, "type": "application/json; charset=utf-8" },
    { "path": "materials/particle/particle.tex", "size": 1048576, "type": "application/octet-stream" }
  ]
}`,
      },
      {
        kind: "code",
        lang: "json",
        title: "/wwgl/scenes",
        code: `{ "ok": true, "total": 12, "items": [{ "id": "2481002", "title": "深海光柱", "dir": "...", "file": "scene.pkg", "size": 1288490188, "mtime": 1790000000000, "preview": "...", "tags": [] }] }`,
      },
      {
        kind: "table",
        head: ["客户端 preflight 报告（unsupported）", "触发条件"],
        rows: [
          ["`camera path ...`", "相机图层声明了 `path` 路径动画"],
          ["`bloom`", "scene.general 开启 bloom 效果"],
          ["`maxcount 9999`", "粒子 maxcount 超过 4000 上限被钳制"],
          ["`operator remapvalue`", "不支持的粒子 operator"],
          ["`spritetrail`", "粒子 renderer 仅做近似处理"],
        ],
      },
      {
        kind: "code",
        lang: "js",
        title: "WWGL Player",
        code: `const player = new window.__DSH_WWGL.Player(container, {
  apiBase: "/wallpaper-engine",
  maxDpr: 1.5,
  maxPixels: 1600 * 900,
  maxSide: 1920,
  targetFps: 60,
  autoQuality: true,
  msaa: 1
});`,
      },
      {
        kind: "callout",
        tone: "info",
        title: "页面数据说明",
        text:
          "本站交互演示为前端模拟（Simulated）：库项目、预览与属性效果在浏览器内实时计算，不连接本机 Wallpaper Engine；真实宿主行为请以 DSH-Wallpaper-Engine 仓库源码与示例宿主为准。",
      },
    ],
  },
  {
    id: "faq",
    title: "常见问题",
    mono: "DOC.10 / FAQ",
    blocks: [
      {
        kind: "faq",
        items: [
          {
            q: "它和 elysia395/dsh-wallpaper-engine 是同一个项目吗？",
            a: [
              "不是。本仓库从 DSH Theme Engine 的内置壁纸中枢提取，Apache-2.0；elysia395/dsh-wallpaper-engine 是独立开发的完整 DSH 插件，MIT。两者没有代码依赖。",
              "区别的完整对比见本站「对比 elysia395」页与仓库 docs/DIFFERENCES.md。",
            ],
          },
          {
            q: "为什么安装包不是一个可以直接安装的 DSH 插件？",
            a: [
              "本仓库定位是引擎核心：宿主模块 + 路由表 + 客户端 WebWallGL + 示例宿主。它没有带 cordis.patch.yml、设置面板 React UI 与打包后的 bin/ 二进制。",
              "你可以把它嵌入 DSH Theme Engine 或自己的 DSH 插件；需要开箱即用的完整插件时请用 elysia395/dsh-wallpaper-engine。",
            ],
          },
          {
            q: "没有安装 Wallpaper Engine 还能用吗？",
            a: ["可以。`/fs` 与 `/media` 仍可浏览和流式读取本地图片 / 视频；`/we` 返回 installed: false 和空库。WebWallGL 需要本地有场景项目才能加载。"],
          },
          {
            q: "WebWallGL 支持所有 Wallpaper Engine 场景吗？",
            a: [
              "不保证。它是精简子集：常见图像层、文本、粒子、常用材质与效果链可以工作；puppet/骨骼模型、完整 SceneScript 生命周期与全部效果语义不保证。",
              "不支持的图层 / 着色器会记录到 unsupported 列表并跳过，只有整个场景加载失败才回退。",
            ],
          },
          {
            q: "网页壁纸能访问我的主页面或本地文件吗？",
            a: ["不能。网页壁纸运行在不带 allow-same-origin 的沙箱 iframe 中，通过 opaque origin 隔离；它只能读取宿主镜像的那一个 workshop 文件夹，并且 localStorage 被替换为内存垫片。"],
          },
          {
            q: "为什么提到 lg-audio.exe？仓库里没有它。",
            a: ["128-bin 频谱路径在原宿主里调用打包的 lg-audio.exe；提取仓库不带二进制。缺失时 /audio/spectrum 返回错误状态，Electron 的 getDisplayMedia loopback 应答路径仍可用。"],
          },
        ],
      },
    ],
  },
]
