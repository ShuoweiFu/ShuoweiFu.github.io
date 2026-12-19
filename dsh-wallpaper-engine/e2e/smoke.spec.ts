import { expect, test, type Page } from "@playwright/test"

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
  await expect(page.getByTestId("hero-version")).toHaveText("v1.0.0")
  await expect(page.getByTestId("footer-version")).toContainText("版本 v1.0.0")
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
  await expect(page.getByTestId("pg-state-json")).toContainText("dsh-wallpaper-engine@1.0.0")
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
