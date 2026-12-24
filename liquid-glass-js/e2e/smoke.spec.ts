import { expect, test, type Page } from "@playwright/test"

/**
 * Collect console errors / uncaught exceptions for a clean-console assertion.
 * The demo proactively probes the optional local WGC host (127.0.0.1:18787);
 * a refused/CORS-blocked probe is expected when `npm run host` is not running.
 */
function collectErrors(page: Page): string[] {
  const errors: string[] = []
  const localHostNoise = (text: string, url = "") =>
    /127\.0\.0\.1:\d+\/wallpaper-engine\/capture/.test(text) ||
    /127\.0\.0\.1:\d+\/wallpaper-engine\/capture/.test(url) ||
    /\/(nope|old)-host\/capture\/(state|frame\.jpg)/.test(url)
  page.on("console", (msg) => {
    if (msg.type() !== "error") return
    const text = msg.text()
    if (localHostNoise(text, msg.location().url)) return
    errors.push(`console.error: ${text}`)
  })
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`))
  return errors
}

const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
)

test("首页加载：标题、版本号与核心区块", async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1, name: "liquid-glass-js" })).toBeVisible()
  await expect(page.getByTestId("hero-version")).toHaveText("v1.1.0")
  await expect(page.getByTestId("footer-version")).toContainText("版本 v1.1.0")
  await expect(page.getByRole("heading", { name: "它解决什么问题" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "核心能力概览" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "三段代码接入" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "三步上手" })).toBeVisible()
  await page.waitForTimeout(400)
  expect(errors).toEqual([])
})

test("顶部导航可依次切换五个主路由并回到首页", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 })
  await page.goto("/")
  const nav = page.locator('header nav[aria-label="主导航"]')
  const steps: [string, RegExp, string][] = [
    ["交互演示", /交互演示：液态玻璃/, "#/demo"],
    ["特性与管线", /特性与渲染管线/, "#/features"],
    ["原理实验", /原理实验/, "#/lab"],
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
  await expect(page.getByRole("heading", { level: 1, name: "liquid-glass-js" })).toBeVisible()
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
  await expect(page.getByTestId("playground-stage")).toBeVisible()
  await expect(page.locator('[data-testid="playground-stage"] canvas[data-liquid-glass]').first()).toBeAttached()
  await expect(page.getByTestId("pg-dev-panels")).toBeVisible()
  await expect(page.getByRole("heading", { name: "管线阶段条" })).toBeVisible()
  await expect(page.getByTestId("pg-guard-log")).toBeVisible()
  await expect(page.getByTestId("pg-state-json")).toContainText("liquid-glass-js@1.1.0")

  await page.getByTestId("mode-user").click()
  await expect(html).toHaveAttribute("data-mode", "user")
  await expect(page.getByTestId("pg-dev-panels")).toHaveCount(0)
  await expect(page.getByTestId("playground-stage")).toBeVisible()

  // deep link with ?mode=dev inside the hash
  await page.goto("/#/features?mode=dev")
  await expect(html).toHaveAttribute("data-mode", "dev")
  await expect(page.getByRole("columnheader", { name: "开发者备注" })).toBeVisible()
})

test("交互演示：真实渲染器 canvas 出现，壁纸/滑条/超分与 SSAA 互斥/暂停可操作", async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto("/#/demo")
  await expect(page.getByTestId("playground-stage")).toBeVisible()
  const canvas = page.locator('[data-testid="playground-stage"] canvas[data-liquid-glass]').first()
  await expect(canvas).toBeAttached()
  // full-page glass canvas + adaptive ink tokens drive the whole page
  await expect(page.locator("html")).toHaveAttribute("data-we-wallpaper", "on")
  await expect(page.locator("html")).toHaveAttribute("data-we-ink", /dark|light/)
  const fullPage = await page.evaluate(() => {
    const stage = document.querySelector('[data-testid="playground-stage"]')!.getBoundingClientRect()
    return {
      w: Math.round(stage.width),
      h: Math.round(stage.height),
      vw: window.innerWidth,
      vh: window.innerHeight,
      pos: getComputedStyle(document.querySelector('[data-testid="playground-stage"]')!).position,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      fg: getComputedStyle(document.documentElement).getPropertyValue("--foreground").trim(),
      mainBg: getComputedStyle(document.querySelector("main")!).backgroundColor,
      mainBlur: getComputedStyle(document.querySelector("main")!).backdropFilter,
    }
  })
  expect(fullPage.pos).toBe("fixed")
  expect(fullPage.w).toBe(fullPage.vw)
  expect(fullPage.h).toBe(fullPage.vh)
  expect(fullPage.bodyBg).toBe("rgba(0, 0, 0, 0)")
  // no frosted sheet under the UI: main is transparent and has no backdrop blur
  expect(fullPage.mainBg).toBe("rgba(0, 0, 0, 0)")
  expect(fullPage.mainBlur).toBe("none")
  expect(fullPage.fg.length).toBeGreaterThan(0)
  await expect(page.getByTestId("pg-fps-chip")).toBeVisible()
  await expect(page.getByTestId("pg-ink-decision")).toContainText("墨")
  await expect(page.getByTestId("pg-contrast")).toContainText(":1")

  // wallpaper select
  await page.getByTestId("pg-wallpaper").click()
  await page.getByRole("option", { name: /深海/ }).click()
  await expect(page.getByTestId("pg-wallpaper")).toContainText("深海")

  // slider keyboard interaction: blur 10 px → 11 px
  const blurThumb = page.locator('[data-testid="pg-blur"] [role="slider"]')
  await blurThumb.focus()
  await page.keyboard.press("ArrowRight")
  await expect(page.getByTestId("pg-blur").locator("..")).toContainText("11 px")

  // upscale → FSR1
  await page.getByTestId("pg-upscale").click()
  await page.getByRole("option", { name: /FSR1/ }).click()
  await expect(page.getByTestId("pg-upscale")).toContainText("FSR1")

  // SSAA > 1 is mutually exclusive with the upscaler: selecting it forces upscale off
  await page.getByTestId("pg-msaa").click()
  await page.getByRole("option", { name: "2×2 SSAA" }).click()
  await expect(page.getByTestId("pg-msaa")).toContainText("2×2 SSAA")
  await expect(page.getByTestId("pg-upscale")).toContainText("关闭")

  // pause / resume
  const pause = page.getByTestId("pg-pause")
  await pause.click()
  await expect(pause).toContainText("恢复")
  await expect(page.getByTestId("pg-fps")).toHaveText("—")
  await pause.click()
  await expect(pause).toContainText("暂停")

  // hide UI: only the full-page glass canvas remains, restore via button or Esc
  await page.getByTestId("pg-hide-ui").click()
  await expect(page.locator("html")).toHaveAttribute("data-ui-hidden", "on")
  await expect(page.locator("#root")).toBeHidden()
  await expect(page.getByTestId("pg-show-ui")).toBeVisible()
  await expect(page.getByTestId("playground-stage")).toBeVisible()
  expect(await page.getByTestId("playground-stage").evaluate((el) => getComputedStyle(el).zIndex)).toBe("0")
  await page.getByTestId("pg-show-ui").click()
  await expect(page.locator("html")).not.toHaveAttribute("data-ui-hidden", "on")
  await expect(page.locator("#root")).toBeVisible()
  await page.getByTestId("pg-hide-ui").click()
  await page.keyboard.press("Escape")
  await expect(page.locator("html")).not.toHaveAttribute("data-ui-hidden", "on")

  await page.waitForTimeout(500)
  expect(errors).toEqual([])
})

test("原理实验：5 个实验渲染，自适应墨色与真实 SSAA 实验可交互", async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto("/#/lab")
  await expect(page.locator('[data-testid^="experiment-"]')).toHaveCount(5)

  // Ink lab: sampling the bright side picks dark ink, the dark side picks light ink
  const inkCanvas = page.getByTestId("ink-canvas")
  await inkCanvas.scrollIntoViewIfNeeded()
  const box = await inkCanvas.boundingBox()
  expect(box).not.toBeNull()
  if (box) {
    await page.mouse.click(box.x + box.width * 0.38, box.y + box.height * 0.5)
    await expect(page.getByTestId("ink-readout")).toContainText("深色墨")
    await page.mouse.click(box.x + box.width * 0.86, box.y + box.height * 0.45)
    await expect(page.getByTestId("ink-readout")).toContainText("浅色墨")
  }

  // Real upscaler experiment: canvas exists, SSAA factor toggle switches
  const ssaaCanvas = page.getByTestId("ssaa-canvas")
  await ssaaCanvas.scrollIntoViewIfNeeded()
  await expect(ssaaCanvas).toBeVisible()
  await page.locator('[data-testid="ssaa-factor"] button', { hasText: "4×4" }).click()
  await expect(page.getByTestId("experiment-ssaa")).toContainText("SSAA 4×4")

  // user mode: no developer collapsibles
  await expect(page.getByText("开发者视角 / DEV VIEW")).toHaveCount(0)
  await page.waitForTimeout(400)
  expect(errors).toEqual([])
})

test("原理实验：开发者模式显示开发者视角与调试信息导出", async ({ page }) => {
  await page.goto("/#/lab?mode=dev")
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dev")
  const triggers = page.getByRole("button", { name: /开发者视角 \/ DEV VIEW/ })
  await expect(triggers).toHaveCount(5)
  await triggers.first().click()
  await expect(page.getByText("Formula / 公式")).toBeVisible()
  await expect(page.getByText("对应源码 / Sources")).toBeVisible()

  // shortcuts dialog with copy-debug-info
  await page.getByTestId("dev-help").click()
  const dialog = page.getByRole("dialog")
  await expect(dialog).toBeVisible()
  await expect(dialog.getByTestId("copy-debug-info")).toBeVisible()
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
  await expect(page.getByTestId("doc-section-devstate")).toBeVisible()
  await expect(page.getByTestId("doc-section-pipeline")).toContainText("DPR_CAP")
  await expect(page.getByTestId("doc-section-devstate")).toContainText("src/webgl.js")
  await expect(page.getByTestId("doc-section-devstate")).toContainText("onFault")
})

test("移动端 390px 视口下所有主路由无横向溢出，菜单可用", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const route of ["/", "/demo", "/features", "/lab", "/docs", "/changelog"]) {
    await page.goto(`/#${route === "/" ? "/" : route}`)
    await page.waitForTimeout(route === "/lab" || route === "/demo" ? 700 : 300)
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


test("WGC 本机桌面背景：经宿主 /capture 实时透出，失败自动回退自绘壁纸", async ({ page }) => {
  const errors = collectErrors(page)
  let frameHits = 0
  await page.route("**/mock-host/capture/state*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        platform: "win32",
        streamOk: true,
        live: true,
        available: true,
        frames: 3,
        width: 16,
        height: 10,
        target: "foreground",
        targetRequested: "foreground",
      }),
    }),
  )
  await page.route("**/mock-host/capture/frame.jpg*", (route) => {
    frameHits += 1
    return route.fulfill({ status: 200, contentType: "image/png", body: TINY_PNG })
  })
  await page.route("**/nope-host/**", (route) => route.fulfill({ status: 404, body: "no host" }))
  await page.route("**/old-host/capture/state*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, platform: "win32", streamOk: true, live: true, available: true }),
    }),
  )

  await page.goto("/#/demo")
  await expect(page.getByTestId("pg-desktop-panel")).toBeVisible()

  // point the demo at a same-origin mocked WGC host (replaces the default 127.0.0.1 probe)
  await page.getByTestId("pg-host-url").fill("/mock-host")
  await expect(page.getByTestId("pg-desktop-badge")).toHaveText("实时透出", { timeout: 15_000 })
  await expect(page.getByTestId("pg-desktop-status")).toContainText("WGC 实时透出窗口下层内容")
  await page.waitForTimeout(500)
  expect(frameHits).toBeGreaterThan(1)

  // broken host → automatic fallback to self-drawn aurora + visible notice
  await page.getByTestId("pg-host-url").fill("/nope-host")
  await expect(page.getByTestId("pg-desktop-fallback")).toBeVisible({ timeout: 15_000 })
  await expect(page.getByTestId("pg-desktop-fallback")).toContainText("未连上 WGC 宿主")
  await expect(page.getByTestId("pg-desktop-fallback")).toContainText("已自动回退到自绘壁纸")
  // public-facing setup guide is expanded by default in the fallback state
  const guide = page.getByTestId("pg-host-guide")
  await expect(guide).toBeVisible()
  await expect(guide).toContainText("git clone https://github.com/ShuoweiFu/DSH-Wallpaper-Engine")
  await expect(guide).toContainText("npm run host")
  await expect(guide).toContainText("target=foreground")
  // command text must keep a readable width (icon-only copy button, no squeeze)
  const cloneBox = await guide.locator("code", { hasText: "git clone https://github.com/ShuoweiFu/DSH-Wallpaper-Engine" }).boundingBox()
  expect(cloneBox).not.toBeNull()
  expect(cloneBox!.width).toBeGreaterThan(180)
  expect(cloneBox!.height).toBeLessThan(100)
  await expect(page.getByTestId("pg-wallpaper")).toContainText("极光")

  // first WGC host build (no target interface) is rejected with update instructions
  await page.getByTestId("pg-desktop-retry").click()
  await page.getByTestId("pg-host-url").fill("/old-host")
  await expect(page.getByTestId("pg-desktop-fallback")).toContainText("宿主版本过旧", { timeout: 15_000 })
  await expect(page.getByTestId("pg-desktop-fallback")).toContainText("git pull")

  await page.waitForTimeout(400)
  expect(errors).toEqual([])
})
