import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 940 });
await p.goto(process.env.BASE ?? "http://127.0.0.1:3100", { waitUntil: "networkidle0" });
await new Promise(r => setTimeout(r, 1500));
const info = await p.evaluate(() => {
  const cards = [...document.querySelectorAll('[role="button"],[data-id],li,article,button')].map(e => ({
    tag: e.tagName, role: e.getAttribute('role'), id: e.getAttribute('data-id'),
    txt: (e.textContent||'').trim().slice(0,40), w: Math.round(e.getBoundingClientRect().width)
  })).filter(x => /SSO|staging|reporting export|cron/.test(x.txt));
  return cards.slice(0,10);
});
console.log(JSON.stringify(info, null, 1));
await b.close();
