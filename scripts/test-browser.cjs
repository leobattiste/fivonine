const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { chromium } = require("playwright-core");
const ts = require("typescript");

// Deliberately separate from `npm test`: this suite starts a local Next server and Chromium.
if (process.env.NODE_TEST_CONTEXT) {
  require("node:test").test("local browser suite", { skip: "Run npm run test:browser explicitly (requires Chromium)." }, () => {});
}

const root = path.resolve(__dirname, "..");
const results = [];
const output = process.env.LAUNCH_BROWSER_OUTPUT || path.join(os.tmpdir(), "fivonine-launch-browser");
const PORT = Number(process.env.LAUNCH_BROWSER_PORT || 3139);
const base = `http://127.0.0.1:${PORT}`;
const slug = "ede-marie-peye-operasyon-li";
let server;

function importTs(file) {
  const filename = path.resolve(root, file);
  const module = { exports: {} };
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, esModuleInterop: true } });
  const localRequire = (name) => name.startsWith(".") ? importTs(path.relative(root, path.resolve(path.dirname(filename), `${name}.ts`))) : require(name);
  new Function("require", "module", "exports", outputText)(localRequire, module, module.exports);
  return module.exports;
}

async function check(name, fn) {
  if (process.env.LAUNCH_BROWSER_MATCH && !name.includes(process.env.LAUNCH_BROWSER_MATCH)) return;
  const started = Date.now();
  try {
    await fn();
    results.push({ name, status: "passed", durationMs: Date.now() - started });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, status: "failed", durationMs: Date.now() - started, error: error.message });
    console.error(`FAIL ${name}: ${error.message}`);
  }
}

async function stopServer() {
  if (!server) return;
  const child = server;
  server = undefined;
  if (child.exitCode !== null) return;
  try { process.kill(-child.pid, "SIGTERM"); } catch {}
  await Promise.race([new Promise((resolve) => child.once("exit", resolve)), new Promise((resolve) => setTimeout(resolve, 5000))]);
  if (child.exitCode === null) { try { process.kill(-child.pid, "SIGKILL"); } catch {} }
}

async function startServer(viewer) {
  await stopServer();
  const log = fs.openSync(path.join(output, `next-${viewer || "anonymous"}.log`), "w");
  // Strip real credentials even if the parent shell has them. These are local UI fixtures.
  const env = {
    ...process.env,
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_SITE_URL: base,
    NEXT_PUBLIC_SUPABASE_URL: "",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
    APP_BACKEND_SECRET: "",
    RESEND_API_KEY: "",
    RESEND_FROM: "",
    CRON_SECRET: "",
    PUBLIC_LAUNCH: "false",
    FIVONINE_FIXTURES: "1",
    FIVONINE_FIXTURE_USER: viewer,
    FIVONINE_FIXTURE_NEW: "",
    FIVONINE_FIXTURE_EMERGENCY: "",
  };
  server = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "dev", "--hostname", "127.0.0.1", "--port", String(PORT)], { cwd: root, env, detached: true, stdio: ["ignore", log, log] });
  fs.closeSync(log);
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null) throw new Error(`Next exited (${server.exitCode}); see ${output}`);
    try {
      const response = await fetch(`${base}/en`, { signal: AbortSignal.timeout(3000) });
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Local Next server did not become ready; see ${output}`);
}

async function goto(page, route) {
  const response = await page.goto(`${base}${route}`, { waitUntil: "networkidle" });
  assert.ok(response && response.status() < 400, `${route}: HTTP ${response?.status()}`);
}

async function expectVisible(locator) {
  await locator.waitFor({ state: "visible", timeout: 15000 });
}

async function checkLayout(page, name) {
  const mosaic=page.locator('.photo-mosaic > .frame');
  if(await mosaic.count()>1){const positions=await mosaic.evaluateAll(items=>items.map(item=>Math.round(item.getBoundingClientRect().x)));assert.ok(new Set(positions).size>1,`${name}: gallery should use multiple columns`);}

  const overflow = await page.evaluate(() => ({ width: innerWidth, content: document.documentElement.scrollWidth }));
  assert.ok(overflow.content <= overflow.width + 1, `${name}: horizontal page overflow (${overflow.content}/${overflow.width})`);
  await page.screenshot({ path: path.join(output, `${name}.png`), fullPage: true });
}

async function anonymousChecks(browser, locales, translate) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const locale of locales) {
    const d = translate(locale);
    await check(`${locale}: public desktop and mobile content`, async () => {
      await goto(page, `/${locale}`);
      assert.equal(await page.locator("html").getAttribute("lang"), locale);
      await expectVisible(page.getByRole("heading", { name: d.x.home.title, exact: true }));
      const language = page.getByRole("combobox", { name: d.nav.language, exact: true });
      await expectVisible(language);
      assert.deepEqual(await language.locator("option").evaluateAll((options) => options.map((option) => option.value).sort()), ["en", "es", "fr", "ht"]);
      assert.equal(await language.inputValue(), locale);
      await checkLayout(page, `${locale}-home-desktop`);
      await goto(page, `/${locale}/campaigns/${slug}`);
      await expectVisible(page.getByRole("heading", { name: d.x.detail.support, exact: true }));
      assert.ok((await page.locator("main").innerText()).includes(d.x.detail.goalNote));
      await checkLayout(page, `${locale}-campaign-desktop`);
      await page.setViewportSize({ width: 390, height: 844 });
      await checkLayout(page, `${locale}-campaign-mobile`);
      await goto(page, `/${locale}`);
      await page.getByRole("button", { name: d.x.nav.openMenu, exact: true }).click();
      const menu = page.locator("dialog[open]");
      await expectVisible(menu.getByRole("link", { name: d.x.nav.explore, exact: true }));
      assert.equal(await menu.getByRole("link", { name: d.x.nav.fundraiser, exact: true }).getAttribute("href"), `/${locale}/create`);
      await page.getByRole("button", { name: d.x.nav.closeMenu, exact: true }).click();
      await expectVisible(language);
      assert.equal(await language.inputValue(), locale);
      await checkLayout(page, `${locale}-home-mobile`);
      await page.setViewportSize({ width: 1440, height: 1000 });
    });
    await check(`${locale}: external campaign source links and curator profile`, async () => {
      await page.setViewportSize({width:390,height:844});
      await goto(page, `/${locale}/organizations/yonkoutmen`);
      assert.equal(await page.locator('.external-card').count(),4);
      await page.locator('.external-card h3 a').first().click();
      await page.waitForURL(`**/${locale}/campaigns/external-haiti-family-support`);
      const donate=page.locator('.external-donate a.btn');
      assert.equal(await donate.getAttribute('href'),'https://gofundme.com/f/support-for-families-affected-by-haiti-and-crisis');
      assert.match(await donate.getAttribute('rel'),/noopener/);
      assert.equal(await page.locator('form').count(),0);
      await checkLayout(page,`${locale}-external-mobile`);
      await page.setViewportSize({width:1440,height:1000});
      await checkLayout(page,`${locale}-external-desktop`);
      await goto(page,`/${locale}/explore?country=DO`);
      assert.equal(await page.locator('.external-card').count(),1);
      assert.match(await page.locator('.external-card').innerText(),/Edlin Veras/);
      await goto(page,`/${locale}/explore?period=24h`);
      assert.equal(await page.locator('.external-card').count(),0);
      await goto(page,`/${locale}/admin/external`);
      assert.ok(page.url().includes('/login'));
    });
    await check(`${locale}: category, country and publication filters`, async () => {
      const x = d.x.explore;
      await goto(page, `/${locale}/explore?country=CA&status=completed&place=Nord&page=3`);
      await page.waitForURL((url) => url.searchParams.get("country") === "CA" && !url.searchParams.has("page") && !url.searchParams.has("status") && !url.searchParams.has("place"));
      await page.getByRole("button", { name: x.filters, exact: true }).click();
      const filters = page.locator("dialog.drawer[open]");
      assert.deepEqual(await filters.locator("legend").allTextContents(), [x.cause, x.location, x.period, x.sort]);
      const country = filters.getByRole("combobox", { name: x.location, exact: true });
      assert.equal(await country.locator("option").count(), 250);
      await country.selectOption("HT");
      await page.waitForURL((url) => url.searchParams.get("country") === "HT" && !url.searchParams.has("status") && !url.searchParams.has("place") && !url.searchParams.has("page"));
      const category = filters.getByRole("combobox", { name: x.cause, exact: true });
      assert.equal(await category.locator("option").count(), 25);
      await category.selectOption("medical");
      await page.waitForURL((url) => url.searchParams.get("category") === "medical" && url.searchParams.get("country") === "HT");
      await filters.getByRole("button", { name: x.past7d, exact: true }).click();
      await page.waitForURL((url) => url.searchParams.get("period") === "7d" && url.searchParams.get("category") === "medical" && url.searchParams.get("country") === "HT");
      await filters.getByRole("button", { name: x.urgent, exact: true }).click();
      await page.waitForURL((url) => url.searchParams.get("sort") === "urgent" && url.searchParams.get("period") === "7d");
      await page.setViewportSize({ width: 390, height: 844 });
      await checkLayout(page, `${locale}-filters-mobile`);
      await filters.getByRole("button", { name: x.showResults, exact: true }).click();
      await page.getByRole("button", { name: x.removeFilter(x.past7d), exact: true }).click();
      await page.waitForURL((url) => !url.searchParams.has("period") && url.searchParams.get("country") === "HT" && url.searchParams.get("category") === "medical" && url.searchParams.get("sort") === "urgent");
      await page.locator(".grid-cards").waitFor();
      assert.equal(await page.locator(".grid-cards > *").count(), 1);
      await page.getByRole("button", { name: x.clearAll, exact: true }).click();
      await page.waitForURL((url) => !url.search);
      await page.getByRole("link", { name: /Yon ane lekòl pou twa timoun/ }).waitFor();
      assert.equal(await page.locator(".fcard:not(.external-card)").count(), 6);
      assert.equal(await page.locator(".external-card").count(),4);
      await page.setViewportSize({ width: 1440, height: 1000 });
    });
    await check(`${locale}: search empty state and safety guidance`, async () => {
      await goto(page, `/${locale}/explore?q=no-such-fundraiser-987654321`);
      await expectVisible(page.getByRole("heading", { name: d.x.explore.emptyTitle, exact: true }));
      await goto(page, `/${locale}/safety`);
      await expectVisible(page.getByRole("heading", { name: d.pages.safety.title, exact: true }));
      assert.ok((await page.locator("main").innerText()).includes(d.x.pages.safety.limits));
    });
    await check(`${locale}: member routes require login`, async () => {
      for (const route of ["create", "dashboard", "my-campaigns", "my-campaigns?status=draft", "admin"]) {
        await goto(page, `/${locale}/${route}`);
        await page.waitForURL(url => url.pathname === `/${locale}/login`);
        const url = new URL(page.url());
        assert.equal(url.pathname, `/${locale}/login`);
        assert.equal(url.searchParams.get("next"), `/${locale}/${route}`);
      }
    });
    await check(`${locale}: sign-in, signup, magic-link failure UX`, async () => {
      await goto(page, `/${locale}/login`);
      await page.locator('input[name="email"]').fill("browser-test@example.invalid");
      await page.locator('input[name="password"]').fill("never-a-real-password");
      await page.locator("main form").getByRole("button", { name: d.auth.signIn, exact: true }).click();
      await expectVisible(page.getByRole("status").filter({ hasText: d.auth.notConfigured }));
      await page.getByRole("tab", { name: d.auth.signUp, exact: true }).click();
      await page.locator('input[name="name"]').fill("Local Browser Test");
      await page.locator('input[name="email"]').fill("browser-test@example.invalid");
      await page.locator('input[name="password"]').fill("short");
      assert.equal(await page.locator('input[name="password"]').evaluate((input) => input.checkValidity()), false);
      await page.locator('input[name="password"]').fill("never-a-real-password");
      await page.locator("main form").getByRole("button", { name: d.auth.signUp, exact: true }).click();
      await expectVisible(page.getByRole("status").filter({ hasText: d.auth.notConfigured }));
      await page.getByRole("tab", { name: d.auth.signIn, exact: true }).click();
      await page.getByRole("button", { name: d.auth.magic, exact: true }).click();
      await page.locator('input[name="email"]').fill("browser-test@example.invalid");
      await page.locator("main form").getByRole("button", { name: d.auth.magic, exact: true }).click();
      await expectVisible(page.getByRole("status").filter({ hasText: d.auth.notConfigured }));
    });
  }
  await check("expired callback fails locally and cannot follow an external return URL", async () => {
    await goto(page, "/es/auth/callback?code=invalid-local-test&next=https%3A%2F%2Fevil.invalid");
    assert.equal(new URL(page.url()).pathname, "/es/login");
    assert.equal(new URL(page.url()).searchParams.get("error"), "link");
    await expectVisible(page.getByText(translate("es").auth.linkError, { exact: true }));
  });
  await check("language switching keeps login return path, query, and section", async () => {
    const next = "/fr/campaigns/need-help?tab=updates#support";
    await goto(page, `/fr/login?${new URLSearchParams({ next })}#login`);
    await page.getByRole("combobox", { name: translate("fr").nav.language, exact: true }).selectOption("es");
    await page.waitForURL((url) => url.pathname === "/es/login");
    const url = new URL(page.url());
    assert.equal(url.hash, "#login");
    assert.equal(url.searchParams.get("next"), "/es/campaigns/need-help?tab=updates#support");
  });
  await check("public pages have no uncaught browser exceptions", async () => { assert.deepEqual(errors, []); });
  await page.close();
}

async function ownerChecks(browser, locales, translate) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    for (const locale of locales) await check(`${locale}: organizer compose and account layouts`, async () => {
      const d = translate(locale);
      await goto(page, `/${locale}/create`);
      await expectVisible(page.getByRole("heading", { name: d.x.form.title, exact: true }));
      await checkLayout(page, `${locale}-compose-mobile`);
      await goto(page, `/${locale}/dashboard/campaigns/c1`);
      await expectVisible(page.getByRole("textbox", { name: d.dash.updateBody }));
      assert.equal(await page.locator(".crumb").getAttribute("href"), `/${locale}/my-campaigns`);
      await checkLayout(page, `${locale}-manage-mobile`);
      await goto(page, `/${locale}/dashboard?tab=profile`);
      assert.equal(new URL(page.url()).pathname, `/${locale}/dashboard`);
      assert.equal(await page.locator(".side-nav").getByRole("link", { name: d.x.nav.fundraisers, exact: true }).count(), 0);
      await checkLayout(page, `${locale}-profile-mobile`);
    });
    for (const locale of locales) await check(`${locale}: rich story formatting and safe link editing`, async () => {
      const F = importTs("lib/dict/form.ts").formText[locale];
      const L = importTs("lib/dict/editor.ts").editorText[locale];
      await page.setViewportSize({width:390,height:844});
      await goto(page, `/${locale}/create?new=1`);
      await page.locator('.wizard-steps-mobile > summary').click();
      await page.locator('.wizard-steps-mobile li button').nth(1).click();
      const editor = page.getByRole('textbox',{name:F.ui.desc,exact:true});
      await expectVisible(editor); await editor.fill('A clear campaign story for our community.');
      await editor.press('ControlOrMeta+a');
      const root=page.locator('[data-slot=rich-text-editor]');
      await root.getByRole('button',{name:L.bold,exact:true}).click();
      await root.getByRole('button',{name:L.more,exact:true}).click();
      await root.getByRole('button',{name:L.underline,exact:true}).click();
      await root.getByRole('button',{name:L.highlight,exact:true}).click();
      await root.getByRole('button',{name:L.center,exact:true}).click();
      await root.getByRole('button',{name:L.link,exact:true}).click();
      const address=page.getByRole('textbox',{name:L.url,exact:true});
      await address.fill('javascript:alert(1)');await address.press('Enter');
      await expectVisible(page.getByRole('alert').filter({hasText:L.invalidLink}));
      await address.fill('https://example.test/support');await address.press('Enter');
      await address.waitFor({state:'detached'});
      const html=JSON.parse(await page.locator('input[name=payload]').inputValue()).story;
      for(const tag of ['strong','u','mark','a'])assert.ok(html.includes('<'+tag),tag);
      assert.ok(html.includes('text-align: center'));assert.ok(html.includes('https://example.test/support'));
      assert.equal(await page.locator('form form').count(),0);
      await checkLayout(page,`${locale}-rich-story-mobile`);
      await page.setViewportSize({width:1440,height:1000});
      await checkLayout(page,`${locale}-rich-story-desktop`);
    });
    for (const locale of locales) await check(`${locale}: standalone my campaigns navigation`, async () => {
      const d = translate(locale);
      for (const [name, width, height] of [["mobile", 390, 844], ["desktop", 1440, 1000]]) {
        await page.setViewportSize({ width, height });
        await goto(page, `/${locale}/my-campaigns`);
        await expectVisible(page.getByRole("heading", { name: d.x.nav.fundraisers, exact: true }));
        assert.equal(await page.locator("main .side-nav").count(), 0);
        assert.equal(await page.locator(".fl-controls").getByRole("link", { name: d.x.nav.share, exact: true }).getAttribute("href"), `/${locale}/create`);
        await page.getByRole("combobox", { name: d.x.explore.filters, exact: true }).selectOption("live");
        await page.waitForURL(url => url.pathname === `/${locale}/my-campaigns` && url.searchParams.get("status") === "live");
        await page.locator(".f-rows > li").nth(1).waitFor({ state: "detached", timeout: 10000 });
        assert.equal(await page.locator(".f-rows > li").count(), 1);
        await checkLayout(page, `${locale}-my-campaigns-${name}`);
        await page.getByRole("button", { name: d.x.nav.openMenu, exact: true }).click();
        const menu = page.locator("dialog[open]");
        const account = menu.getByRole("link", { name: d.x.nav.dashboard, exact: true });
        const campaigns = menu.getByRole("link", { name: d.x.nav.fundraisers, exact: true });
        assert.equal(await campaigns.getAttribute("href"), `/${locale}/my-campaigns`);
        assert.equal(await campaigns.getAttribute("aria-current"), "page");
        assert.equal(await account.getAttribute("aria-current"), null);
        const links = await menu.locator("a.drawer-row").allTextContents();
        assert.equal(links.indexOf(d.x.nav.fundraisers), links.indexOf(d.x.nav.dashboard) + 1);
        await campaigns.click();
        await page.waitForURL(url => url.pathname === `/${locale}/my-campaigns` && !url.search);
        assert.equal(await page.locator("dialog[open]").count(), 0);
      }
      for (const legacy of ["dashboard?tab=campaigns&status=draft", "fundraisers?status=draft", "dashboard/fundraisers?status=draft"]) {
        await goto(page, `/${locale}/${legacy}`);
        await page.waitForURL(url => url.pathname === `/${locale}/my-campaigns` && url.searchParams.get("status") === "draft");
        assert.equal(new URL(page.url()).pathname, `/${locale}/my-campaigns`);
        assert.equal(new URL(page.url()).searchParams.get("status"), "draft");
        assert.equal(await page.getByRole("combobox", { name: d.x.explore.filters, exact: true }).inputValue(), "draft");
      }
      await page.setViewportSize({ width: 390, height: 844 });
    });
  } finally { await page.close(); }
}

async function run() {
  // This script has no remote base-URL override. It cannot create production accounts,
  // upload real documents, or send emails, even if production env vars are inherited.
  fs.mkdirSync(output, { recursive: true });
  const { locales, t } = importTs("lib/i18n.ts");
  const executablePath = process.env.CHROMIUM_PATH || ["/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"].find((file) => fs.existsSync(file));
  assert.ok(executablePath, "Chromium is required; set CHROMIUM_PATH to its executable.");
  const browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
  try {
    await startServer("");
    await anonymousChecks(browser, locales, t);
    await stopServer();
    await startServer("owner");
    await ownerChecks(browser, locales, t);
  } finally {
    await stopServer();
    await browser.close();
    const report = { checkedAt: new Date().toISOString(), evidence: "Local fixture UI and isolated component checks. No live Supabase Auth, Storage, email delivery, or production writes.", results };
    fs.writeFileSync(path.join(output, "report.json"), JSON.stringify(report, null, 2));
    console.log(`Browser evidence: ${output}`);
  }
  if (!results.length) throw new Error("No browser checks matched LAUNCH_BROWSER_MATCH.");
  if (results.some((result) => result.status === "failed")) process.exitCode = 1;
}

if (!process.env.NODE_TEST_CONTEXT) run().catch((error) => { console.error(error); process.exitCode = 1; });
