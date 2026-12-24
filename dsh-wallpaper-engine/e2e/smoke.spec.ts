import path from "node:path"
import { expect, test, type Page } from "@playwright/test"


/** Build a minimal Wallpaper Engine scene.pkg (PKGV table + one scene.json entry). */
function makePkg(sceneTitle: string): Buffer {
  const scene = JSON.stringify({
    title: sceneTitle,
    general: { orthogonalprojection: { width: 1280, height: 720 } },
    camera: { center: "0 0 0", eye: "0 0 100", up: "0 1 0" },
    objects: [],
  })
  const name = Buffer.from("scene.json", "utf8")
  const data = Buffer.from(scene, "utf8")
  const magic = Buffer.from("PKGV0005", "latin1")
  const header = Buffer.alloc(4 + magic.length + 4 + 4 + name.length + 4 + 4)
  let p = 0
  header.writeUInt32LE(magic.length, p); p += 4
  magic.copy(header, p); p += magic.length
  header.writeUInt32LE(1, p); p += 4
  header.writeUInt32LE(name.length, p); p += 4
  name.copy(header, p); p += name.length
  header.writeUInt32LE(0, p); p += 4
  header.writeUInt32LE(data.length, p)
  return Buffer.concat([header, data])
}


const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
)

function collectErrors(page: Page): string[] {
  const errors: string[] = []
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`)
  })
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`))
  return errors
}

test("首页加载：标题、版本号与核心区块", async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1, name: "DSH Wallpaper Engine" })).toBeVisible()
  await expect(page.getByTestId("hero-version")).toHaveText("v1.1.0")
  await expect(page.getByTestId("footer-version")).toContainText("版本 v1.1.0")
  await expect(page.getByRole("heading", { name: "它解决什么问题" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "核心能力概览" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "三种壁纸项目，三种处理方式" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "三段代码接入" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "与 elysia395/dsh-wallpaper-engine 的关系" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "三步上手" })).toBeVisible()
  await page.waitForTimeout(400)
  expect(errors).toEqual([])
})

test("顶部导航可依次切换五个主路由并回到首页", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto("/")
  const nav = page.locator('header nav[aria-label="主导航"]')
  const steps: [string, RegExp, string][] = [
    ["交互演示", /交互演示：壁纸中枢/, "#/demo"],
    ["对比 elysia395", /对比 elysia395/, "#/compare"],
    ["特性与架构", /特性与架构/, "#/features"],
    ["技术文档", /技术文档/, "#/docs"],
    ["更新日志", /更新日志/, "#/changelog"],
  ]
  for (const [name, heading, hash] of steps) {
    await nav.getByRole("link", { name, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(hash))
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible()
  }
  await nav.getByRole("link", { name: "首页", exact: true }).click()
  await expect(page).toHaveURL(/#\/$/)
  await expect(page.getByRole("heading", { level: 1, name: "DSH Wallpaper Engine" })).toBeVisible()
})

test("模式切换持久化；开发者模式展开开发面板，?mode=dev 可直达", async ({ page }) => {
  await page.goto("/")
  const html = page.locator("html")
  await expect(html).toHaveAttribute("data-mode", "user")

  await page.getByTestId("mode-dev").click()
  await expect(html).toHaveAttribute("data-mode", "dev")
  await page.reload()
  await expect(html).toHaveAttribute("data-mode", "dev")

  await page.goto("/#/demo")
  await expect(page.getByTestId("pg-stage")).toBeVisible()
  await expect(page.getByTestId("pg-dev-panels")).toBeVisible()
  await expect(page.getByTestId("pg-state-json")).toContainText("dsh-wallpaper-engine@1.1.0")
  await expect(page.getByTestId("pg-guard-log")).toBeVisible()

  await page.getByTestId("mode-user").click()
  await expect(html).toHaveAttribute("data-mode", "user")
  await expect(page.getByTestId("pg-dev-panels")).toHaveCount(0)
  await expect(page.getByTestId("pg-stage")).toBeVisible()

  await page.goto("/#/features?mode=dev")
  await expect(html).toHaveAttribute("data-mode", "dev")
  await expect(page.getByRole("columnheader", { name: "开发者备注" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "模块与提取来源" })).toBeVisible()
})

test("交互演示：库筛选、应用项目、属性面板、预设与导入导出可操作", async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto("/#/demo")
  await expect(page.getByTestId("pg-stage")).toBeVisible()
  await expect(page.getByTestId("pg-preview")).toBeVisible()
  await expect(page.getByTestId("pg-item-2481001")).toBeVisible()

  // search filters the library
  await page.getByTestId("pg-search").fill("深海")
  await expect(page.getByTestId("pg-item-2481002")).toBeVisible()
  await expect(page.getByTestId("pg-item-2481001")).toHaveCount(0)
  await page.getByTestId("pg-search").fill("")

  // type filter (场景)
  await page.getByTestId("pg-filter").getByRole("button", { name: "场景", exact: true }).click()
  await expect(page.getByTestId("pg-item-2481002")).toBeVisible()
  await expect(page.getByTestId("pg-item-2481001")).toHaveCount(0)
  await page.getByTestId("pg-filter").getByRole("button", { name: "全部", exact: true }).click()

  // select a scene item and apply it as current wallpaper
  await page.getByTestId("pg-item-2481002").click()
  await expect(page.getByTestId("pg-stage")).toContainText("深海光柱")
  await page.getByTestId("pg-apply").click()
  await expect(page.getByTestId("pg-stage")).toContainText("当前壁纸")

  // fit / pan / flip
  await page.getByTestId("pg-fit").click()
  await page.getByRole("option", { name: /contain/ }).click()
  await expect(page.getByTestId("pg-props-summary")).toContainText("fit=contain")
  const panThumb = page.locator('[data-testid="pg-panx"] [role="slider"]')
  await panThumb.focus()
  await page.keyboard.press("ArrowRight")
  await expect(page.getByTestId("pg-props-summary")).toContainText("pan=51/50")
  await page.getByTestId("pg-flipx").click()
  await expect(page.getByTestId("pg-props-summary")).toContainText("flip=X/-")

  // pause / resume preview
  const pause = page.getByTestId("pg-pause")
  await pause.click()
  await expect(pause).toContainText("恢复预览")
  await pause.click()
  await expect(pause).toContainText("暂停预览")

  // presets: save, export, import
  await page.getByTestId("pg-preset-name").fill("收藏A")
  await page.getByTestId("pg-preset-save").click()
  await expect(page.getByTestId("pg-preset-list")).toContainText("收藏A")
  await page.getByTestId("pg-export").click()
  await expect(page.getByTestId("pg-export-text")).toHaveValue(/"wp"/)
  await page
    .getByTestId("pg-import")
    .fill('{"wp":{"fit":"stretch","panX":20,"panY":80,"flipX":true,"rate":1.5}}')
  await page.getByTestId("pg-import-btn").click()
  await expect(page.getByTestId("pg-props-summary")).toContainText("fit=stretch")
  await expect(page.getByTestId("pg-props-summary")).toContainText("pan=20/80")
  await expect(page.getByTestId("pg-props-summary")).toContainText("flip=X/-")
  await expect(page.getByTestId("pg-props-summary")).toContainText("rate=1.50×")

  // reset
  await page.getByTestId("pg-reset").click()
  await expect(page.getByTestId("pg-props-summary")).toContainText("fit=cover")
  await expect(page.getByTestId("pg-props-summary")).toContainText("pan=50/50")

  await page.waitForTimeout(400)
  expect(errors).toEqual([])
})

test("对比页：逐项对比表覆盖来源、场景渲染、玻璃与许可", async ({ page }) => {
  await page.goto("/#/compare")
  await expect(page.getByRole("heading", { level: 1, name: "对比 elysia395" })).toBeVisible()
  const table = page.getByTestId("compare-table")
  await expect(table).toBeVisible()
  await expect(table.getByRole("columnheader", { name: /DSH-Wallpaper-Engine/ })).toBeVisible()
  await expect(table.getByRole("columnheader", { name: /elysia395/ })).toBeVisible()
  await expect(table).toContainText("wallpaper-engine-glass")
  await expect(table).toContainText("WebWallGL")
  await expect(table).toContainText("MIT")
  await expect(page.getByRole("heading", { name: "本仓库明确不做的部分" })).toBeVisible()
})

test("特性页：管线节点可点选、特性矩阵可筛选、WebWallGL 边界可见", async ({ page }) => {
  await page.goto("/#/features")
  await expect(page.getByRole("heading", { level: 1, name: "特性与架构" })).toBeVisible()
  await expect(page.locator('[data-testid^="pipeline-node-"]')).toHaveCount(5)
  await page.getByTestId("pipeline-node-content").click()
  await expect(page.getByText("WebWallGL", { exact: false }).first()).toBeVisible()

  await page.getByRole("button", { name: "场景 WebWallGL", exact: true }).click()
  await expect(page.getByRole("table").first()).toContainText("scene.pkg 按条目读取")

  await expect(page.getByText("puppet / 骨骼模型")).toBeVisible()
  await expect(page.getByText("/wwgl/manifest?id=", { exact: false }).first()).toBeVisible()
  // user mode: no module map
  await expect(page.getByRole("heading", { name: "模块与提取来源" })).toHaveCount(0)
})

test("主题切换持久化，且用户/开发者模式下的文档差异明显", async ({ page }) => {
  await page.goto("/")
  const html = page.locator("html")
  const initialDark = await html.evaluate((el) => el.classList.contains("dark"))
  await page.getByTestId("theme-toggle").click()
  await expect
    .poll(async () => html.evaluate((el) => el.classList.contains("dark")))
    .toBe(!initialDark)
  await page.reload()
  expect(await html.evaluate((el) => el.classList.contains("dark"))).toBe(!initialDark)

  await page.goto("/#/docs?mode=user")
  await expect(page.getByTestId("doc-section-quickstart")).toBeVisible()
  await expect(page.getByTestId("doc-section-devstate")).toHaveCount(0)
  await expect(page.getByText("host/helper.js", { exact: true })).toHaveCount(0)

  await page.getByTestId("mode-dev").click()
  await expect(page.getByTestId("doc-section-architecture")).toBeVisible()
  await expect(page.getByTestId("doc-section-architecture")).toContainText("src/host/routes.js")
  await expect(page.getByTestId("doc-section-devstate")).toBeVisible()
  await expect(page.getByTestId("doc-section-devstate")).toContainText("unsupported")
  await expect(page.getByTestId("doc-section-devstate")).toContainText("/wwgl/manifest")
})

test("移动端 390px 视口下所有主路由无横向溢出，菜单可用", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const route of ["/", "/demo", "/compare", "/features", "/docs", "/changelog"]) {
    await page.goto(`/#${route === "/" ? "/" : route}`)
    await page.waitForTimeout(route === "/demo" ? 600 : 300)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    expect(overflow, `route ${route} overflows horizontally by ${overflow}px`).toBeLessThanOrEqual(1)
  }

  await page.goto("/#/")
  const toggle = page.getByTestId("mobile-nav-toggle")
  await toggle.click()
  const menu = page.getByTestId("mobile-nav")
  await expect(menu).toBeVisible()
  await menu.getByRole("link", { name: /技术文档/ }).click()
  await expect(page.getByRole("heading", { level: 1, name: "技术文档" })).toBeVisible()
  await expect(menu).toHaveCount(0)
})

test("本地上传与缓存：网页文件夹 / 场景文件夹 / scene.pkg / 视频写入本机缓存，刷新后仍在", async ({ page }) => {
  await page.goto("/#/demo")
  await expect(page.getByTestId("pg-stage")).toBeVisible()

  // 1) web wallpaper folder (index.html + style.css) → Service Worker virtual path in sandboxed iframe
  await page.getByTestId("pg-upload-web-dir").setInputFiles(path.resolve(import.meta.dirname, "fixtures/web-wallpaper"))
  await expect(page.getByTestId("pg-upload-list")).toContainText("web-wallpaper")
  await expect(page.getByTestId("pg-iframe")).toBeVisible()
  // project.json preview → cached local thumbnail
  await expect(page.locator('[data-testid="pg-library"] img').first()).toHaveAttribute("src", /^blob:/)
  const frame = page.frameLocator('[data-testid="pg-iframe"]')
  await expect(frame.locator("#fixture-title")).toHaveText("Local Web Wallpaper OK")
  await expect(frame.locator("body")).toHaveAttribute("data-storage", "true")
  await expect(frame.locator("body")).toHaveAttribute("data-props", "true")

  // 2) loose scene folder (scene.json + materials) → manifest served from IndexedDB via SW
  await page.getByTestId("pg-upload-scene-dir").setInputFiles(path.resolve(import.meta.dirname, "fixtures/scene-folder"))
  await expect(page.getByTestId("pg-upload-list")).toContainText("scene-folder")
  await expect(page.getByTestId("pg-scene-host")).toBeVisible()
  await page.waitForFunction(() => Boolean(navigator.serviceWorker?.controller))
  const rows = await page.locator('[data-testid^="pg-upload-row-"]').evaluateAll((els) =>
    els.map((el) => ({ id: (el.getAttribute("data-testid") || "").replace("pg-upload-row-", ""), text: el.textContent || "" })),
  )
  const sceneFolderId = rows.find((row) => row.text.includes("scene-folder"))?.id
  expect(sceneFolderId).toBeTruthy()
  const looseManifest = await page.evaluate(async (id) => {
    const response = await fetch(new URL(`__local/package/${id}/wwgl/manifest?id=local`, document.baseURI))
    return response.json()
  }, sceneFolderId)
  expect(looseManifest.ok).toBe(true)
  expect(looseManifest.title).toBe("Fixture Loose Scene")
  expect(looseManifest.entries.some((entry: { path: string }) => entry.path === "materials/note.txt")).toBe(true)

  // 3) scene.pkg upload → PKGV table parsed in the browser, manifest + entry served by SW
  await page.getByTestId("pg-upload-scene-pkg").setInputFiles({
    name: "fixture-scene.pkg",
    mimeType: "application/octet-stream",
    buffer: makePkg("Fixture Pkg Scene"),
  })
  await expect(page.getByTestId("pg-upload-list")).toContainText("fixture-scene.pkg")
  const rows2 = await page.locator('[data-testid^="pg-upload-row-"]').evaluateAll((els) =>
    els.map((el) => ({ id: (el.getAttribute("data-testid") || "").replace("pg-upload-row-", ""), text: el.textContent || "" })),
  )
  const pkgId = rows2.find((row) => row.text.includes("fixture-scene.pkg"))?.id
  expect(pkgId).toBeTruthy()
  const pkgManifest = await page.evaluate(async (id) => {
    const response = await fetch(new URL(`__local/package/${id}/wwgl/manifest?id=local`, document.baseURI))
    return response.json()
  }, pkgId)
  expect(pkgManifest.ok).toBe(true)
  expect(pkgManifest.scene.title).toBe("Fixture Pkg Scene")
  const entryBytes = await page.evaluate(async (id) => {
    const response = await fetch(new URL(`__local/package/${id}/wwgl/entry?id=local&path=scene.json`, document.baseURI))
    return response.text()
  }, pkgId)
  expect(entryBytes).toContain("Fixture Pkg Scene")

  // 4) video upload → IndexedDB blob → <video> element
  await page.getByTestId("pg-upload-video").setInputFiles({
    name: "clip.webm",
    mimeType: "video/webm",
    buffer: Buffer.from("fake-webm-bytes-for-cache-test"),
  })
  await expect(page.getByTestId("pg-upload-list")).toContainText("clip.webm")
  await expect(page.getByTestId("pg-video")).toBeVisible()

  // 5) reload: all four uploads survive in IndexedDB (persisted on this machine)
  await page.reload({ waitUntil: "load" })
  const list = page.getByTestId("pg-upload-list")
  await expect(list).toContainText("web-wallpaper")
  await expect(list).toContainText("scene-folder")
  await expect(list).toContainText("fixture-scene.pkg")
  await expect(list).toContainText("clip.webm")

  await page.getByTestId("pg-source").getByRole("button", { name: /本地上传/ }).click()
  await expect(page.locator('[data-testid^="pg-item-"]')).toHaveCount(4)

  // cached web wallpaper still renders after reload
  await page.locator('[data-testid^="pg-item-"]', { hasText: "web-wallpaper" }).click()
  await expect(page.frameLocator('[data-testid="pg-iframe"]').locator("#fixture-title")).toHaveText("Local Web Wallpaper OK")

  // delete one cached upload
  await page.getByTestId("pg-upload-delete-" + sceneFolderId).click()
  await expect(list).not.toContainText("scene-folder")
})

test("本机 Wallpaper Engine 联动：连接本地宿主、读取实时库、真实 POST /we/apply", async ({ page }) => {
  let appliedId = ""
  await page.route("http://127.0.0.1:18787/wallpaper-engine/**", async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const cors = {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
    }
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: cors })
      return
    }
    if (url.pathname.endsWith("/we/apply")) {
      const body = JSON.parse(request.postData() || "{}")
      appliedId = body.id
      await route.fulfill({
        status: 200,
        headers: { ...cors, "content-type": "application/json" },
        body: JSON.stringify({ ok: true, id: body.id, title: "极光 · 蓝调（本机）" }),
      })
      return
    }
    if (url.pathname.endsWith("/we")) {
      await route.fulfill({
        status: 200,
        headers: { ...cors, "content-type": "application/json" },
        body: JSON.stringify({
          ok: true,
          installed: true,
          running: true,
          current: { id: "9002", title: "纸墨山水（本机）", type: "web", file: "index.html", dir: "D:/Steam/431960/9002", filePath: "D:/Steam/431960/9002/index.html" },
          items: [
            { id: "9001", title: "极光 · 蓝调（本机）", type: "video", file: "loop.mp4", filePath: "D:/Steam/431960/9001/loop.mp4", dir: "D:/Steam/431960/9001", size: 25165824, tags: ["4K"] },
            { id: "9002", title: "纸墨山水（本机）", type: "web", file: "index.html", dir: "D:/Steam/431960/9002", filePath: "D:/Steam/431960/9002/index.html", size: 1048576, tags: ["Web"] },
            { id: "9003", title: "深海光柱（本机）", type: "scene", file: "scene.pkg", filePath: "D:/Steam/431960/9003/scene.pkg", dir: "D:/Steam/431960/9003", size: 1073741824, tags: ["Scene"] },
            { id: "9004", title: "应用（本机）", type: "app", file: "tool.exe", filePath: "D:/Steam/431960/9004/tool.exe", dir: "D:/Steam/431960/9004" },
          ],
        }),
      })
      return
    }
    if (url.pathname.endsWith("/web/open")) {
      await route.fulfill({
        status: 200,
        headers: { ...cors, "content-type": "application/json" },
        body: JSON.stringify({ ok: true, url: "/wallpaper-engine/web/index.html" }),
      })
      return
    }
    if (url.pathname.includes("/web/")) {
      await route.fulfill({ status: 200, headers: { ...cors, "content-type": "text/html" }, body: "<!doctype html><h1>bridge web</h1>" })
      return
    }
    if (url.pathname.endsWith("/we/preview")) {
      await route.fulfill({ status: 200, headers: { ...cors, "content-type": "image/png" }, body: TINY_PNG })
      return
    }
    await route.fulfill({ status: 404, headers: cors, body: "not found" })
  })

  await page.context().grantPermissions(["clipboard-read", "clipboard-write"])
  await page.goto("/#/demo")
  await expect(page.getByTestId("pg-bridge-url")).toHaveValue("http://127.0.0.1:18787/wallpaper-engine")

  // one-click copy for `npm run host` (and the master-folder alias)
  await page.getByTestId("pg-copy-host").getByRole("button").click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe("npm run host")
  await page.getByTestId("pg-copy-wallpaper-host").getByRole("button").click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe("npm run wallpaper:host")

  await page.getByTestId("pg-bridge-connect").click()
  await expect(page.getByTestId("pg-bridge-status")).toContainText("已连接")
  await expect(page.getByTestId("pg-bridge-status")).toContainText("4 项")
  await expect(page.getByTestId("pg-source").getByRole("button", { name: /本机 WE/ })).toContainText("(4)")
  await expect(page.getByTestId("pg-item-9001")).toBeVisible()
  await expect(page.getByTestId("pg-item-9002")).toBeVisible()
  // real thumbnails are fetched via CORS /we/preview into blob URLs
  await expect(page.getByTestId("pg-item-9001").locator("img")).toHaveAttribute("src", /^blob:/)

  // bridge video item renders a real <video> bound to /media
  await page.getByTestId("pg-item-9001").click()
  await expect(page.getByTestId("pg-video")).toHaveAttribute("src", /127\.0\.0\.1:18787\/wallpaper-engine\/media\?path=/)
  await page.getByTestId("pg-apply").click()
  await expect.poll(() => appliedId).toBe("9001")
  await expect(page.getByTestId("pg-current")).toBeVisible()

  // bridge web item asks the host to mirror its folder and loads it in a sandboxed iframe
  await page.getByTestId("pg-item-9002").click()
  await expect(page.getByTestId("pg-iframe")).toHaveAttribute("src", /127\.0\.0\.1:18787\/wallpaper-engine\/web\/index\.html/)
  await expect(page.frameLocator('[data-testid="pg-iframe"]').locator("h1")).toHaveText("bridge web")

  // user click must open the system-audio picker immediately (never swallowed by the host helper)
  await page.evaluate(() => {
    ;(window as unknown as { __gdm: number }).__gdm = 0
    Object.defineProperty(navigator.mediaDevices, "getDisplayMedia", {
      configurable: true,
      value: async () => {
        ;(window as unknown as { __gdm: number }).__gdm += 1
        throw new DOMException("Permission denied", "NotAllowedError")
      },
    })
  })
  await page.getByTestId("pg-audio-toggle").click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { __gdm: number }).__gdm)).toBe(1)
  await expect(page.getByTestId("pg-audio-status")).toContainText("未启用系统音频")

  // disconnect returns to the simulated source
  await page.getByTestId("pg-bridge-connect").click()
  await expect(page.getByTestId("pg-bridge-status")).toContainText("未连接")
})

test("音域回响适配：本地网页壁纸自有属性 / 明暗开关 / 合成频谱驱动", async ({ page }) => {
  await page.goto("/#/demo")
  await page.getByTestId("pg-upload-web-dir").setInputFiles(path.resolve(import.meta.dirname, "fixtures/web-wallpaper"))
  await expect(page.getByTestId("pg-web-runtime")).toBeVisible()
  const frame = page.frameLocator('[data-testid="pg-iframe"]')
  await expect(frame.locator("#fixture-title")).toHaveText("Local Web Wallpaper OK")

  // project.json schema → controls; defaults are injected by the SW shim
  await expect(page.getByTestId("pg-web-props")).toContainText("WEB WALLPAPER PROPS · 4")
  const scrollBox = await page.getByTestId("pg-web-props").locator(".scrollbar-thin").evaluate((el) => {
    const style = getComputedStyle(el)
    return { overflowY: style.overflowY, maxHeight: style.maxHeight }
  })
  expect(scrollBox.overflowY).toBe("auto")
  expect(scrollBox.maxHeight).not.toBe("none")
  await expect(frame.locator("#light-value")).toHaveText("true")
  await expect(page.getByTestId("pg-yuyu-scheme")).toContainText("浅色")
  await expect(page.getByTestId("pg-yuyu-scheme")).toContainText("深色墨")

  // toggle the wallpaper's own light/day switch → posted to the page, scheme flips
  await page.getByTestId("pg-webprop-isLight").click()
  await expect(frame.locator("#light-value")).toHaveText("false")
  await expect(page.getByTestId("pg-yuyu-scheme")).toContainText("深色")
  await expect(page.getByTestId("pg-yuyu-scheme")).toContainText("浅色墨")
  await page.getByTestId("pg-webprop-isLight").click()
  await expect(frame.locator("#light-value")).toHaveText("true")

  // audio listener: before any real capture, the shim feeds the synthetic 128-bin sweep
  await expect
    .poll(async () => frame.locator("body").evaluate((el) => Boolean(el)))
    .toBe(true)
  await expect.poll(async () => page.frameLocator('[data-testid="pg-iframe"]').locator("#audio-state").textContent()).toContain("audio:128:")
  const frames = await page.frameLocator('[data-testid="pg-iframe"]').locator("body").evaluate(() => (window as unknown as { __audioFrames?: number }).__audioFrames ?? 0)
  expect(frames).toBeGreaterThan(0)
  await expect(page.getByTestId("pg-audio-status")).toContainText("合成谱")
  await expect(page.getByTestId("pg-audio-toggle")).toBeVisible()
})

test("本机大库分页：578 级列表只渲染首屏 24 项，按需加载更多缩略图", async ({ page }) => {
  const items = Array.from({ length: 60 }, (_, index) => ({
    id: String(7000 + index),
    title: `大库壁纸 ${String(index + 1).padStart(2, "0")}`,
    type: "video",
    file: `clip-${index}.mp4`,
    filePath: `D:/Steam/431960/${7000 + index}/clip-${index}.mp4`,
    dir: `D:/Steam/431960/${7000 + index}`,
    size: 1024 * 1024,
    tags: ["Library"],
  }))
  await page.route("http://127.0.0.1:18787/wallpaper-engine/**", async (route) => {
    const url = new URL(route.request().url())
    const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type" }
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: cors })
      return
    }
    if (url.pathname.endsWith("/we")) {
      await route.fulfill({
        status: 200,
        headers: { ...cors, "content-type": "application/json" },
        body: JSON.stringify({ ok: true, installed: true, running: true, current: items[0], items }),
      })
      return
    }
    await route.fulfill({ status: 404, headers: cors, body: "not found" })
  })
  await page.goto("/#/demo")
  await page.getByTestId("pg-bridge-connect").click()
  await expect(page.getByTestId("pg-bridge-status")).toContainText("60 项")
  await expect(page.locator('[data-testid^="pg-item-"]')).toHaveCount(24)
  await expect(page.getByTestId("pg-library-range")).toContainText("显示 24 / 60 项")
  await page.getByTestId("pg-load-more").click()
  await expect(page.locator('[data-testid^="pg-item-"]')).toHaveCount(48)
  await expect(page.getByTestId("pg-library-range")).toContainText("显示 48 / 60 项")
  await page.getByTestId("pg-load-more").click()
  await expect(page.locator('[data-testid^="pg-item-"]')).toHaveCount(60)
  await expect(page.getByTestId("pg-library-range")).toContainText("显示 60 / 60 项")
  await expect(page.getByTestId("pg-load-more")).toHaveCount(0)
  // filtering resets pagination to the first page
  await page.getByTestId("pg-search").fill("大库壁纸")
  await expect(page.getByTestId("pg-library-range")).toContainText("显示 24 / 60 项")
})

test("全网页壁纸与自适应墨色：选中壁纸铺满整页，decideInk/glassTokens 驱动全站变量", async ({ page }) => {
  await page.goto("/#/demo")
  const html = page.locator("html")
  await expect(html).toHaveAttribute("data-we-wallpaper", "on")
  await expect(html).toHaveAttribute("data-we-ink", /dark|light/)
  await expect(page.getByTestId("pg-page-wallpaper")).toBeVisible()
  await expect(page.getByTestId("pg-ink-panel")).toBeVisible()
  const layout = await page.evaluate(() => {
    const layer = document.querySelector('[data-testid="pg-page-wallpaper"]')!.getBoundingClientRect()
    const main = document.querySelector("main")!
    const root = document.documentElement
    return {
      layer: [Math.round(layer.width), Math.round(layer.height)],
      vw: window.innerWidth,
      vh: window.innerHeight,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      pos: getComputedStyle(document.querySelector('[data-testid="pg-page-wallpaper"]')!).position,
      mainBg: getComputedStyle(main).backgroundColor,
      mainBlur: getComputedStyle(main).backdropFilter,
      fg: getComputedStyle(root).getPropertyValue("--foreground").trim(),
      frost: getComputedStyle(root).getPropertyValue("--we-page-frost").trim(),
    }
  })
  expect(layout.pos).toBe("fixed")
  expect(layout.layer[0]).toBe(layout.vw)
  expect(layout.layer[1]).toBe(layout.vh)
  expect(layout.bodyBg).toBe("rgba(0, 0, 0, 0)")
  expect(layout.mainBg).toBe("rgba(0, 0, 0, 0)")
  expect(layout.mainBlur).toBe("none")
  expect(layout.fg.length).toBeGreaterThan(0)
  expect(layout.frost).toMatch(/^rgba?\(/)

  // dark-ish wallpaper (极光) → dark glass with light ink & target contrast
  await expect(page.getByTestId("pg-ink-mode")).toHaveText("深色玻璃")
  await expect(page.getByTestId("pg-ink-decision")).toHaveText("浅色墨")
  const ratio = Number((await page.getByTestId("pg-contrast").textContent())!.split(":")[0])
  expect(ratio).toBeGreaterThanOrEqual(7)
  await expect(html).toHaveAttribute("data-we-ink", "light")

  // bright wallpaper (纸墨山水) → light glass with dark ink, tokens flip the page
  await page.getByTestId("pg-item-2481003").click()
  await expect(page.getByTestId("pg-ink-mode")).toHaveText("浅色玻璃")
  await expect(page.getByTestId("pg-ink-decision")).toHaveText("深色墨")
  await expect(html).toHaveAttribute("data-we-ink", "dark")
  const paperRatio = Number((await page.getByTestId("pg-contrast").textContent())!.split(":")[0])
  expect(paperRatio).toBeGreaterThanOrEqual(7)

  // manual ink lock overrides auto detection
  await page.getByTestId("pg-ink-lock").click()
  await page.getByRole("option", { name: "锁定浅色墨" }).click()
  await expect(page.getByTestId("pg-ink-decision")).toHaveText("浅色墨")
  await expect(page.getByTestId("pg-ink-mode")).toHaveText("深色玻璃")
  await page.getByTestId("pg-ink-lock").click()
  await page.getByRole("option", { name: "自动检测" }).click()
  await expect(page.getByTestId("pg-ink-decision")).toHaveText("深色墨")

  // customizable dark/light glass overrides the pane polarity
  await page.getByTestId("pg-glass-lock").click()
  await page.getByRole("option", { name: "深色玻璃" }).click()
  await expect(page.getByTestId("pg-ink-mode")).toHaveText("深色玻璃")
  await expect(page.getByTestId("pg-ink-decision")).toHaveText("浅色墨")
  await page.getByTestId("pg-glass-lock").click()
  await page.getByRole("option", { name: "浅色玻璃" }).click()
  await expect(page.getByTestId("pg-ink-mode")).toHaveText("浅色玻璃")
  await expect(page.getByTestId("pg-ink-decision")).toHaveText("深色墨")
  await page.getByTestId("pg-glass-lock").click()
  await page.getByRole("option", { name: "自动" }).click()
  await expect(page.getByTestId("pg-ink-decision")).toHaveText("深色墨")

  // liquid-glass-js WebGL2 layer is mounted inside the full-page wallpaper host
  const liquid = page.getByTestId("pg-liquid-glass").locator("canvas")
  await expect(liquid).toHaveCount(1)
  const liquidBox = (await liquid.boundingBox())!
  expect(liquidBox.width).toBeGreaterThan(1000)
  expect(liquidBox.height).toBeGreaterThan(700)

  // demo thumbnails are large (2-column scrollable library, 16:9 cards)
  const demoImg = page.getByTestId("pg-item-2481001").locator("img")
  await expect(demoImg).toHaveAttribute("src", /^data:image/)
  const thumbBox = (await demoImg.boundingBox())!
  expect(thumbBox.height).toBeGreaterThan(140)
  // The card (grid row) must not be squashed by the scroll container's max-height:
  // thumbnail + meta both stay inside the card, and the card is at least as tall as the thumb.
  const cardMetrics = await page.getByTestId("pg-item-2481001").evaluate((card) => {
    const r = card.getBoundingClientRect()
    const img = card.querySelector("img")!.getBoundingClientRect()
    const meta = card.lastElementChild!.getBoundingClientRect()
    return { cardH: r.height, cardW: r.width, imgBottom: img.bottom, metaBottom: meta.bottom, cardBottom: r.bottom, overflowY: getComputedStyle(card).overflowY }
  })
  expect(cardMetrics.cardH).toBeGreaterThan(170)
  expect(cardMetrics.imgBottom).toBeLessThanOrEqual(cardMetrics.cardBottom + 1)
  expect(cardMetrics.metaBottom).toBeLessThanOrEqual(cardMetrics.cardBottom + 1)
  const library = await page.getByTestId("pg-library").evaluate((el) => {
    const style = getComputedStyle(el)
    return {
      columns: style.gridTemplateColumns.split(" ").filter(Boolean).length,
      overflowY: style.overflowY,
      maxHeight: parseFloat(style.maxHeight),
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      autoRows: style.gridAutoRows,
    }
  })
  expect(library.columns).toBe(2)
  expect(library.overflowY).toBe("auto")
  expect(library.maxHeight).toBeGreaterThan(300)
  expect(library.autoRows).toBe("max-content")
  // content really scrolls inside the capped area instead of shrinking cards
  expect(library.scrollHeight).toBeGreaterThan(library.clientHeight)

  // hide UI: only the full-page wallpaper remains, restore via button or Esc
  await page.getByTestId("pg-hide-ui").click()
  await expect(page.locator("html")).toHaveAttribute("data-ui-hidden", "on")
  await expect(page.locator("#root")).toBeHidden()
  await expect(page.getByTestId("pg-show-ui")).toBeVisible()
  await expect(page.getByTestId("pg-page-wallpaper")).toBeVisible()
  const hiddenZ = await page.getByTestId("pg-page-wallpaper").evaluate((el) => getComputedStyle(el).zIndex)
  expect(hiddenZ).toBe("0")
  await page.getByTestId("pg-show-ui").click()
  await expect(page.locator("html")).not.toHaveAttribute("data-ui-hidden", "on")
  await expect(page.locator("#root")).toBeVisible()
  await page.getByTestId("pg-hide-ui").click()
  await page.keyboard.press("Escape")
  await expect(page.locator("html")).not.toHaveAttribute("data-ui-hidden", "on")
})
