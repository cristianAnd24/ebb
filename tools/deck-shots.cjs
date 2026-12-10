/* Pictures for the class deck: the states of tools/shots.cjs in Chromium at iPhone size (touch, 3x),
   where the glass blur and the font weights render as on a phone (the WebKit in kit/tools/shots.cjs
   shows neither). One folder per iteration of the prototype:

     NODE_PATH=<folder>/node_modules node Ebb/tools/deck-shots.cjs Ebb/deck/v2
     python Ebb/tools/deck-gallery.py Ebb/deck/iteration-4 "Ebb, iteration 4"

   deck/ is not published (.gitignore). Needs playwright-core 1.60.0, as kit/tools/shots.cjs does. */
"use strict";
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright-core");
const outdir = path.resolve(process.argv[2] || "deck/next");
const sc = require(path.join(__dirname, "shots.cjs"));
fs.mkdirSync(outdir, { recursive: true });
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html";
  fs.readFile(path.join(sc.root, p), (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); res.end(b); });
});
const PICKS = [
  ["01-welcome", "onb-1-welcome"], ["02-question", "onb-3-condition"], ["03-water-pill", "onb-5-pill-detail"],
  ["04-fluid-limit", "onb-6-limit"], ["05-clip-setup", "onb-9-pair-intro"], ["06-clip-found", "onb-11-pair-found"],
  ["07-clip-ready", "onb-14-pair-done"], ["08-today", "today"], ["09-today-detail", "today-tooltip"],
  ["10-today-dose-and-limit", "today-mid"], ["11-add-drink", "add-intake"], ["12-add-visit", "add-output"],
  ["13-add-timed", "add-timed"], ["14-edit-clip-visit", "edit-clip-visit"], ["15-trends", "trends-7"],
  ["16-trends-30-days", "trends-30"], ["17-after-each-dose", "trends-30-dose"], ["18-care-team", "care"],
  ["19-report", "care-report"], ["20-settings", "settings"], ["21-clip", "device-sheet"],
  ["22-today-dark", "today", "dark"], ["23-trends-dark", "trends-7", "dark"], ["24-first-day", "today-fresh"],
];
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
srv.listen(0, "127.0.0.1", async () => {
  const url = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  for (const [file, name, scheme] of PICKS) {
    const st = sc.states.find(s => s.name === name);
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
      userAgent: IPHONE, colorScheme: scheme || "light", serviceWorkers: "block", locale: "en-US", timezoneId: "America/Toronto" });
    await ctx.clock.setFixedTime(new Date(sc.time));
    await ctx.addInitScript(sc.init, sc.initArg);
    await ctx.addInitScript(() => { const add = () => { const s = document.createElement("style"); s.textContent = "*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important}"; (document.head || document.documentElement).appendChild(s); }; if (document.documentElement) add(); else document.addEventListener("DOMContentLoaded", add); });
    const page = await ctx.newPage();
    try {
      await page.goto(url, { waitUntil: "load" }); await page.waitForTimeout(350);
      await st.run(page, { combo: "deck", phone: true, dark: scheme === "dark" });
      await page.waitForTimeout(st.settle ?? 450);
      await page.screenshot({ path: path.join(outdir, file + ".png") });
      console.log("ok", file);
    } catch (e) { console.log("FAILED", file, e.message.split("\n")[0]); }
    await ctx.close();
  }
  await browser.close(); srv.close();
});
