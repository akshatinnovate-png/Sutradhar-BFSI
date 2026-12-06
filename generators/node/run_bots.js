// Real-browser sessions for the dataset: scripted bots, hard-mode mimics and LLM-agent-shaped
// harness runs, all paying through the real bank UI with Sutradhar's logger recording.
// Usage: node run_bots.js <mode> <count>   (modes: playwright puppeteer ghost agent agent-hard stagehand)
const { chromium } = require("playwright");
const puppeteer = require("puppeteer-core");
const { createCursor } = require("ghost-cursor");
const C = require("./common");

const STEALTH_UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0 Safari/537.36";

async function playwrightRun() {
  const b = await chromium.launch();
  try {
    const page = await (await b.newContext()).newPage();
    await page.goto(C.BASE + "/login");
    await page.fill("#username", C.pick(C.USERS));
    await page.fill("#password", "demo1234");
    await page.click("#login-btn");
    await page.waitForURL("**/dashboard");
    await page.click("text=Pay & Transfer");
    await page.waitForURL("**/transfer");
    await page.selectOption("#payee", C.pick(C.PAYEES));
    await page.fill("#amount", String(Math.round(C.rand(300, 2500))));
    await page.click("#pay-btn");
    await page.waitForSelector(".sd-verdict");
    await C.sleep(300);
    return await C.exportSession(page, { segment: "scripted", framework: "playwright", label_class: "scripted_bot", hard_mode: false });
  } finally { await b.close(); }
}

async function launchPuppeteer(stealth) {
  return puppeteer.launch({ executablePath: C.CHROME, headless: true,
    args: ["--no-sandbox", ...(stealth ? ["--disable-blink-features=AutomationControlled", `--user-agent=${STEALTH_UA}`] : [])] });
}

async function puppeteerRun() {
  const b = await launchPuppeteer(Math.random() < 0.3);
  try {
    const page = await b.newPage();
    await page.setViewport({ width: 1360, height: 900 });
    await page.goto(C.BASE + "/login");
    await page.type("#username", C.pick(C.USERS));
    await page.type("#password", "demo1234");
    await Promise.all([page.waitForNavigation(), page.click("#login-btn")]);
    await page.goto(C.BASE + "/transfer");
    await page.select("#payee", C.pick(C.PAYEES));
    await page.type("#amount", String(Math.round(C.rand(300, 2500))), { delay: C.rand(0, 20) });
    await page.click("#pay-btn");
    await page.waitForSelector(".sd-verdict");
    await C.sleep(300);
    return await C.exportSession(page, { segment: "scripted", framework: "puppeteer", label_class: "scripted_bot", hard_mode: false });
  } finally { await b.close(); }
}

async function humanishType(page, text, lo, hi) {
  for (const ch of text) { await page.keyboard.type(ch); await C.sleep(C.rand(lo, hi)); }
}

async function ghostRun() {
  const b = await launchPuppeteer(true);
  try {
    const page = await b.newPage();
    await page.setViewport({ width: 1360, height: 900 });
    const cursor = createCursor(page, { x: C.rand(100, 900), y: C.rand(100, 600) });
    await page.goto(C.BASE + "/login");
    await C.sleep(C.rand(300, 2000));
    await cursor.click("#username");
    await humanishType(page, C.pick(C.USERS), 40, 220);
    await C.sleep(C.rand(300, 2000));
    await cursor.click("#password");
    await humanishType(page, "demo1234", 40, 220);
    await C.sleep(C.rand(300, 2000));
    await Promise.all([page.waitForNavigation(), cursor.click("#login-btn")]);
    await C.sleep(C.rand(300, 2500));
    await Promise.all([page.waitForNavigation(), cursor.click("a[href='/transfer']")]);
    await C.sleep(C.rand(300, 2500));
    await cursor.click("#payee");
    await page.select("#payee", C.pick(C.PAYEES));
    await C.sleep(C.rand(300, 2000));
    await cursor.click("#amount");
    await humanishType(page, String(Math.round(C.rand(300, 2500))), 40, 250);
    await C.sleep(C.rand(300, 2000));
    await cursor.click("#pay-btn");
    await page.waitForSelector(".sd-verdict");
    await C.sleep(300);
    return await C.exportSession(page, { segment: "hard", framework: "ghost-cursor", label_class: "scripted_bot", hard_mode: true });
  } finally { await b.close(); }
}

// Agent harness: observe -> think -> act. The "model" is a scripted policy, but the think time is
// real wall-clock time that scales with the observation it would send to an LLM: the serialised
// DOM (browser-use / Playwright MCP style) or an accessibility summary (Stagehand style).
// Swapping in a real model (Ollama or a hosted API) replaces think() and keeps everything else.
async function agentRun(hard, style) {
  const b = await launchPuppeteer(hard || Math.random() < 0.4);
  const base = C.rand(600, 1600), tps = C.rand(900, 3500);
  try {
    const page = await b.newPage();
    await page.setViewport({ width: 1360, height: 900 });
    const cursor = hard ? createCursor(page, { x: C.rand(100, 900), y: C.rand(100, 600) }) : null;
    async function think() {
      let tokens;
      if (style === "stagehand") {
        const snap = await page.accessibility.snapshot({ interestingOnly: true });
        tokens = JSON.stringify(snap || {}).length / 4;
        await C.sleep(C.rand(1800, 3200) + (tokens / tps) * 1000);
      } else {
        tokens = (await page.content()).length / 4;
        await C.sleep((base + (tokens / tps) * 1000) * Math.exp((Math.random() - 0.5) * 0.3));
      }
    }
    async function click(sel) { if (cursor) await cursor.click(sel); else await page.click(sel); }
    async function type(sel, text) {
      if (cursor) { await cursor.click(sel); await humanishType(page, text, 50, 250); }
      else if (Math.random() < 0.5) await page.$eval(sel, (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); }, text);
      else await page.type(sel, text);
    }
    await page.goto(C.BASE + "/login");
    await think(); await type("#username", C.pick(C.USERS));
    if (Math.random() > 0.4) await think();
    await type("#password", "demo1234");
    if (Math.random() > 0.4) await think();
    await Promise.all([page.waitForNavigation(), click("#login-btn")]);
    await think();
    await Promise.all([page.waitForNavigation(), click("a[href='/transfer']")]);
    await think();
    await page.select("#payee", C.pick(C.PAYEES));
    if (Math.random() > 0.4) await think();
    await type("#amount", String(Math.round(C.rand(300, 2500))));
    await think();
    await click("#pay-btn");
    await page.waitForSelector(".sd-verdict");
    await C.sleep(300);
    const seg = style === "stagehand" ? "stagehand" : "llm";
    return await C.exportSession(page, { segment: seg, framework: style === "stagehand" ? "stagehand-harness" : "agent-harness", label_class: "llm_agent", hard_mode: hard });
  } finally { await b.close(); }
}

const MODES = {
  playwright: playwrightRun, puppeteer: puppeteerRun, ghost: ghostRun,
  agent: () => agentRun(false, "dom"), "agent-hard": () => agentRun(true, "dom"), stagehand: () => agentRun(Math.random() < 0.4, "stagehand"),
};

(async () => {
  const [mode, count] = [process.argv[2], parseInt(process.argv[3] || "10", 10)];
  if (!MODES[mode]) { console.error("modes: " + Object.keys(MODES).join(" ")); process.exit(2); }
  const t = Date.now();
  const r = await C.pool(count, parseInt(process.env.WORKERS || "4", 10), MODES[mode]);
  console.log(`${mode}: ${r.ok} ok, ${r.fail} failed in ${((Date.now() - t) / 1000).toFixed(0)} s`);
})();
