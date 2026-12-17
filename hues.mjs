import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";
const BASE = process.env.BASE ?? "http://127.0.0.1:3100";
const OUT = process.env.OUT ?? "/downloads/hues";
mkdirSync(OUT, { recursive: true });
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage();
const problems = [];
p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problems.push(m.text()); });
await p.setViewport({ width: 1440, height: 940 });
const asRole = async (name, role) => {
  await p.evaluate((n, r) => {
    const btn = [...document.querySelectorAll("button")].find(b => new RegExp(n).test(b.textContent) && new RegExp(r).test(b.textContent));
    btn?.click();
  }, name, role);
  await new Promise(r => setTimeout(r, 1400));
};
const open = async (title) => {
  await p.evaluate((t) => {
    const el = [...document.querySelectorAll("button")].find(e => e.textContent.trim().startsWith(t));
    el?.click();
  }, title);
  await new Promise(r => setTimeout(r, 1300));
};
await p.goto(BASE, { waitUntil: "networkidle0" });
await new Promise(r => setTimeout(r, 1200));
const read = () => p.evaluate(() => {
  const cands = [...document.querySelectorAll("span")].filter(s => /^(Draft|Submitted|Approved|Rejected|Cancelled)$/.test(s.textContent.trim()));
  const badge = cands.map(s => s.parentElement && getComputedStyle(s.parentElement).backgroundColor !== "rgba(0, 0, 0, 0)" ? s.parentElement : s)
    .find(el => getComputedStyle(el).backgroundColor !== "rgba(0, 0, 0, 0)");
  const segs = [...document.querySelectorAll("div.h-\\[3px\\] > div")].map(d => getComputedStyle(d).backgroundColor);
  const cs = badge ? getComputedStyle(badge) : null;
  return { badge: badge?.textContent.trim(), badgeBg: cs?.backgroundColor ?? null, badgeFg: cs?.color ?? null, stageSegments: segs };
});
const out = {};
await open("Upgrade the reporting export to CSV and XLSX");
out.submitted = await read();
await p.screenshot({ path: `${OUT}/01-submitted.png` });
await asRole("Arun", "Creator");
await open("Add SSO to the internal admin panel");
out.approved = await read();
await p.screenshot({ path: `${OUT}/02-approved.png` });
await open("Delete the legacy staging database");
out.rejected = await read();
await p.screenshot({ path: `${OUT}/03-rejected.png` });
out.problems = problems;
console.log(JSON.stringify(out, null, 1));
await b.close();
