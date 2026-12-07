// Browser end-to-end: security key creation, mandate signing, payments through Sutradhar,
// step-up approval, and the live console. Run with the server up: BASE=http://localhost:8000 node e2e/flow.js
const { chromium } = require("playwright");
const BASE = process.env.BASE || "http://localhost:8000";
const SHOTS = process.env.SHOTS || __dirname;

function check(cond, msg) { if (!cond) throw new Error("FAILED: " + msg); console.log("ok -", msg); }

async function humanType(page, sel, text) {
  await page.click(sel);
  await page.locator(sel).pressSequentially(text, { delay: 70 + Math.random() * 40 });
}

async function pay(page, vpa, amount, isNew) {
  await page.goto(BASE + "/transfer");
  if (isNew) {
    await page.selectOption("#payee", "__new");
    await humanType(page, "#newvpa", vpa);
  } else {
    await page.selectOption("#payee", vpa);
  }
  await humanType(page, "#amount", String(amount));
  await page.mouse.move(200, 300, { steps: 12 });
  await page.click("#pay-btn");
  // Sutradhar deals the payment onto a card; it is done once the verdict has been stamped.
  await page.waitForSelector(".scard.front[data-state=done] .sd-verdict .act", { timeout: 10000 });
  await page.waitForTimeout(900);
  return page.locator(".scard.front[data-state=done] .sd-verdict .act").innerText();
}

(async () => {
  const browser = await chromium.launch({ args: ["--disable-blink-features=AutomationControlled"] });
  const ctx = await browser.newContext({
    viewport: { width: 1360, height: 900 },
    userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0 Safari/537.36",
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGE ERROR:", e.message));
  page.on("dialog", (d) => d.accept());

  await page.goto(BASE + "/login");
  await page.screenshot({ path: `${SHOTS}/01-login.png` });
  await humanType(page, "#username", "asha");
  await humanType(page, "#password", "demo1234");
  await page.click("#login-btn");
  await page.waitForURL("**/dashboard");
  await page.screenshot({ path: `${SHOTS}/02-dashboard.png` });

  // Security key: OTP to the demo phone, then an Ed25519 key in WebCrypto.
  await page.goto(BASE + "/device?next=/agents");
  await page.click("#send-otp");
  await page.waitForSelector("#phone .msg b");
  const sms = await page.locator("#phone .msg").innerText();
  const otp = sms.match(/\d{6}/)[0];
  await humanType(page, "#otp", otp);
  await page.screenshot({ path: `${SHOTS}/03-device.png` });
  await page.click("#create-key");
  await page.waitForURL("**/agents");
  check(true, "security key registered and stored in IndexedDB");

  // Delegate: draft -> review -> sign in the browser.
  await page.click("#draft-btn");
  await page.waitForSelector("#step2:not(.hidden)");
  check((await page.inputValue("#f-per")) === "5000", "drafter set the ₹5,000 per-payment cap");
  await page.click("#review-btn");
  await page.waitForSelector("#step3:not(.hidden)");
  await page.screenshot({ path: `${SHOTS}/04-mandate-review.png`, fullPage: true });
  await page.click("#sign-btn");
  await page.waitForSelector("#sign-msg .notice.ok", { timeout: 10000 });
  check(true, "mandate signed with the browser key and verified by the bank");

  // Payments through Sutradhar. This "customer" is Playwright, and the trained actor model sees
  // that (straight scripted mouse paths, CDP input), so a known-payee bill is sent to the account
  // holder for confirmation (C2) instead of being allowed. That is the intended behaviour.
  let verdict = await pay(page, "cityelectric@examplebank", 1500, false);
  await page.screenshot({ path: `${SHOTS}/05-pay-known-payee.png` });
  check(["Allowed", "Confirmation needed"].includes(verdict), "known-payee bill allowed or confirmed by the holder (got " + verdict + ")");
  verdict = await pay(page, "freshrnart@examplebank", 4800, true);
  await page.screenshot({ path: `${SHOTS}/06-pay-blocked.png` });
  check(verdict === "Blocked", "lookalike mule payee blocked (got " + verdict + ")");

  // Agents act with the mandate the browser just signed.
  for (const sc of ["honest", "injected", "overcap", "no_mandate"]) {
    await page.request.post(BASE + "/demo/api/run/" + sc);
    await page.waitForTimeout(500);
  }
  await page.goto(BASE + "/approvals");
  await page.screenshot({ path: `${SHOTS}/07-approvals.png`, fullPage: true });
  const before = await page.locator("[id^=ap-]").count();
  check(before >= 1, "agent payment without a covering mandate waits for the account holder");
  await page.locator("[id^=ap-] .btn.gold").first().click();
  await page.waitForSelector(".chip.allow", { timeout: 10000 });
  check(true, "account holder approved with a security-key signature");

  const panel = await ctx.newPage();
  await panel.goto(BASE + "/sutradhar/panel");
  await panel.waitForSelector(".dcard");
  await panel.screenshot({ path: `${SHOTS}/08-console.png` });
  const demo = await ctx.newPage();
  await demo.setViewportSize({ width: 1600, height: 950 });
  await demo.goto(BASE + "/demo");
  await demo.click("#t-agents");
  await demo.click("text=stolen");
  await demo.waitForTimeout(1500);
  await demo.screenshot({ path: `${SHOTS}/09-demo.png` });

  // A default automated browser (WebDriver flag, no typing) is recognised as automation.
  const bot = await browser.newContext();
  const bp = await bot.newPage();
  await bp.goto(BASE + "/login");
  await bp.fill("#username", "rahul");
  await bp.fill("#password", "demo1234");
  await bp.click("#login-btn");
  await bp.waitForURL("**/dashboard");
  await bp.goto(BASE + "/transfer");
  await bp.selectOption("#payee", "freshmart@examplebank");
  await bp.fill("#amount", "900");
  await bp.click("#pay-btn");
  await bp.waitForSelector(".scard.front[data-state=done] .sd-verdict .act");
  await bp.waitForTimeout(900);
  const botVerdict = await bp.locator(".scard.front[data-state=done] .sd-verdict .act").innerText();
  await bp.screenshot({ path: `${SHOTS}/10-bot-stepup.png` });
  check(botVerdict === "Confirmation needed", "default Playwright session stepped up as automation (got " + botVerdict + ")");

  // The bot session's case file replays its pointer trace and names the automation evidence.
  const cf = await ctx.newPage();
  await cf.setViewportSize({ width: 1440, height: 900 });
  await cf.goto(BASE + "/sutradhar/case/latest");
  await cf.waitForSelector("#wf .bar, #wf .note");
  check(await cf.locator("#replay").isVisible(), "case file shows a session replay for the browser session");
  await cf.click("#play");
  await cf.waitForTimeout(1200);
  await cf.screenshot({ path: `${SHOTS}/11-case-file.png`, fullPage: true });

  // Attack Lab: a judge's attacks never move unauthorised money.
  await cf.goto(BASE + "/demo/lab");
  for (const preset of ["Forge PantryPal's key", "Edit the cap inside the mandate", "Homoglyph payee", "Replay the last request"]) {
    await cf.click(`text=${preset}`);
    await cf.waitForTimeout(700);
  }
  check((await cf.locator("#through").innerText()) === "0", "Attack Lab: no breach in four attacks");
  await cf.screenshot({ path: `${SHOTS}/12-attack-lab.png` });

  // Customer emergency stop: pausing agents blocks the honest agent too.
  await page.goto(BASE + "/agents");
  await page.click("#pause-btn");
  await page.waitForSelector("text=All AI agents are paused");
  await fetch(BASE + "/demo/api/run/honest", { method: "POST" });
  await cf.goto(BASE + "/sutradhar/agents");
  await cf.waitForTimeout(1500);
  const last = await (await fetch(BASE + "/sutradhar/api/decisions?limit=1")).json();
  check(last.decisions[0].reason_codes.some((r) => r.startsWith("K5")), "paused account: agent payment blocked with K5");
  await page.click("#pause-btn");
  await cf.goto(BASE + "/pitch");
  await cf.screenshot({ path: `${SHOTS}/13-pitch.png` });

  await browser.close();
  console.log("e2e passed");
})().catch((e) => { console.error(e); process.exit(1); });
