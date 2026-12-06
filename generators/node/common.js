// Shared helpers for real-browser dataset runs against a dev server (SUTRADHAR_DEV=1).
const fs = require("fs");
const path = require("path");
const BASE = process.env.BASE || "http://localhost:8100";
const OUT = process.env.OUT || path.join(__dirname, "..", "..", "data", "streams", "real");
const CHROME = process.env.CHROME || "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const USERS = ["asha", "rahul"];
const PAYEES = ["cityelectric@examplebank", "metrofibre@examplebank", "freshmart@examplebank", "dailybasket@examplebank"];

async function exportSession(page, label) {
  const sid = await page.evaluate(() => document.body.dataset.sid);
  const r = await fetch(`${BASE}/dev/session/${sid}`).then((x) => x.json());
  const row = Object.assign({ provenance: "real-browser", input_mode: "automation", device: "desktop", meta: r.meta, events: r.events }, label);
  fs.mkdirSync(OUT, { recursive: true });
  fs.appendFileSync(path.join(OUT, `${label.segment}.jsonl`), JSON.stringify(row) + "\n");
  return r.events.length;
}

async function pool(n, workers, fn) {
  let next = 0, ok = 0, fail = 0;
  await Promise.all(Array.from({ length: workers }, async () => {
    while (next < n) {
      const i = next++;
      try { await fn(i); ok++; } catch (e) { fail++; console.error(`run ${i} failed: ${e.message.split("\n")[0]}`); }
    }
  }));
  return { ok, fail };
}

module.exports = { BASE, CHROME, sleep, rand, pick, USERS, PAYEES, exportSession, pool };
