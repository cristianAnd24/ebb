/* Ebb in each of its states, for kit/tools/shots.cjs:

     NODE_PATH=<folder>/node_modules node kit/tools/shots.cjs Ebb/tools/shots.cjs <outdir> [combo,...] [state]

   Every page opens on the demo the app itself offers ("Explore with sample data"): Maria, heart
   failure, furosemide 80 mg at 8 AM (40 mg until eight days ago, one dose missed four days ago), a
   1.5 L limit, Dr. Ana Rivera on the care team, Ebb Clip paired. Only the profile is seeded; the
   app generates the 90 days itself, from a seeded generator, so they are the same on every run.
   ?seed= picks another start: "empty" (a first launch: onboarding), "fresh" (set up, no sample, no
   clip, nothing logged) or "oz" (the demo in fluid ounces).

   The harness fixes the clock at 2026-12-10 15:00 Toronto, a Thursday, so today has its morning. */
"use strict";
const path = require("path");

const LS = "ebb-v1";
const NOW = Date.parse("2026-12-10T15:00:00-05:00");
const at = (day, hh, mm) => Date.parse(`${day}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00-05:00`);

const BASE = {
  v: 1,
  profile: { name: "Maria", condition: "hf", med: { drug: "Furosemide", mg: 80, times: ["08:00"] }, limit: 1500, units: "ml", since: "2026-09-12" },
  care: { people: [{ id: "p1", name: "Dr. Ana Rivera", role: "Cardiology", clinic: "Heart Failure Clinic" }], share: true, weekly: true,
    sent: [at("2026-12-07", 8, 0), at("2026-11-30", 8, 0), at("2026-11-23", 8, 0)].map((t, i) => ({ id: "s" + i, t, kind: "Weekly summary", days: 7, viewed: true, demo: 1 })) },
  device: { paired: true, id: "EB-4F2A", battery: 86, nearby: true, watch: false, rate: 15, pairedAt: NOW - 89 * 864e5 },
  entries: [], sample: true, sampleFrom: "2026-09-12", gone: [],
  meta: { theme: "auto", lastKind: "in", backedUp: null },
};
const with_ = patch => JSON.stringify(Object.assign({}, BASE, patch, patch.profile ? { profile: Object.assign({}, BASE.profile, patch.profile) } : {}));
const SEEDS = {
  main: with_({}),
  oz: with_({ profile: { units: "oz" } }),
  fresh: with_({ profile: { since: "2026-12-10" }, sample: false, sampleFrom: null, entries: [],
    device: Object.assign({}, BASE.device, { paired: false, pairedAt: null }), care: { people: [], share: true, weekly: true, sent: [] } }),
  empty: null,
};

/* ---------- getting around ---------- */
const pause = (page, ms) => page.waitForTimeout(ms);
async function ready(page) {
  await page.evaluate(async () => {
    await Promise.all(["400", "500", "600", "700"].map(w => document.fonts.load(`${w} 15px "Plus Jakarta Sans"`)));
    await document.fonts.ready;
  });
}
async function reseed(page, name) {
  await page.goto(`${new URL(page.url()).origin}/?seed=${name}`, { waitUntil: "load" });
  await pause(page, 350);
}
async function openTab(page, name) {
  await page.click(`.tabbar [data-tab="${name}"]`);
  await pause(page, 200);
}
async function scrollWin(page, y) {
  await page.evaluate(y => window.scrollTo(0, y === "bottom" ? document.documentElement.scrollHeight : y), y);
  await pause(page, 300);
}
async function scrollToEl(page, sel) {
  await page.evaluate(sel => {
    const r = document.querySelector(sel).getBoundingClientRect();
    window.scrollTo(0, Math.round(r.top + window.scrollY - 60));
  }, sel);
  await pause(page, 300);
}
async function overlays(page, n) {
  await page.waitForFunction(n => document.querySelectorAll("#ui .ov.in").length === n && !document.querySelector("#ui .ov.out"), n);
}
async function holdToast(page) {
  await page.waitForSelector(".hud.in");
  await page.evaluate(() => clearTimeout(hudTimer));
}
/* Onboarding: Continue, or a tap on an option (it moves on by itself 260ms later). */
async function obNext(page) { await page.click('[data-ob="next"]'); await pause(page, 150); }
async function obPick(page, v) { await page.click(`.opt[data-v="${v}"]`); await pause(page, 450); }
async function toStep(page, step) {
  const order = ["name", "condition", "pill", "pillDetail", "limit", "care", "device"];
  await obNext(page);                                    // welcome → name
  await page.fill("#obName", "Maria");
  for (const s of order.slice(0, order.indexOf(step))) {
    if (s === "name") await obNext(page);
    if (s === "condition") await obPick(page, "hf");
    if (s === "pill") await obPick(page, "once");
    if (s === "pillDetail") await obNext(page);
    if (s === "limit") await obPick(page, "1500");
    if (s === "care") { await page.fill("#obCare", "Dr. Ana Rivera"); await page.fill("#obClinic", "Heart Failure Clinic"); await obNext(page); }
  }
}
async function pairTo(page, stage) {
  await toStep(page, "device");
  await obPick(page, "clip");
  if (stage === "intro") return;
  await page.click('[data-a="search"]');
  if (stage === "search") return;
  await page.waitForSelector('[data-a="pair"]', { timeout: 5000 });
  if (stage === "found") return;
  await page.click('[data-a="pair"]');
  await page.waitForSelector('[data-a="flushed"]', { timeout: 5000 });
  if (stage === "flush") return;
  await page.click('[data-a="flushed"]');
  if (stage === "learning") { await pause(page, 900); return; }
  await page.waitForSelector('[data-a="done"]', { timeout: 6000 });
}
async function addSheet(page) {
  await page.click("#addBtn");
  await overlays(page, 1);
}

function state(name, { seed, tab, only, settle, hover } = {}, then) {
  return { name, only, settle, run: async (page, ctx) => {
    page.setDefaultTimeout(8000);
    if (seed) await reseed(page, seed);
    await ready(page);
    if (tab) await openTab(page, tab);
    if (then) await then(page, ctx);
    if (!ctx.phone && !hover) await page.mouse.move(0, 0);
  } };
}

module.exports = {
  root: path.join(__dirname, ".."),
  time: "2026-12-10T15:00:00-05:00",
  init: arg => {
    if (location.protocol !== "http:") return;
    let name = "main";
    try { name = new URLSearchParams(location.search).get("seed") || "main"; } catch (e) {}
    try { localStorage.clear(); if (arg.seeds[name]) localStorage.setItem(arg.key, arg.seeds[name]); } catch (e) {}
    try { if (navigator.storage) { navigator.storage.persisted = () => Promise.resolve(false); navigator.storage.persist = () => Promise.resolve(false); } } catch (e) {}
  },
  initArg: { key: LS, seeds: SEEDS },

  states: [
    /* ---- Onboarding ---- */
    state("onb-1-welcome", { seed: "empty" }),
    state("onb-2-name", { seed: "empty" }, async p => { await obNext(p); await p.fill("#obName", "Maria"); }),
    state("onb-3-condition", { seed: "empty" }, p => toStep(p, "condition")),
    state("onb-4-pill", { seed: "empty" }, p => toStep(p, "pill")),
    state("onb-5-pill-detail", { seed: "empty" }, p => toStep(p, "pillDetail")),
    state("onb-6-limit", { seed: "empty" }, p => toStep(p, "limit")),
    state("onb-7-care", { seed: "empty" }, p => toStep(p, "care")),
    state("onb-8-device", { seed: "empty" }, p => toStep(p, "device")),
    state("onb-9-pair-intro", { seed: "empty" }, p => pairTo(p, "intro")),
    state("onb-10-pair-search", { seed: "empty" }, p => pairTo(p, "search")),
    state("onb-11-pair-found", { seed: "empty" }, p => pairTo(p, "found")),
    state("onb-12-pair-flush", { seed: "empty" }, p => pairTo(p, "flush")),
    state("onb-13-pair-learning", { seed: "empty" }, p => pairTo(p, "learning")),
    state("onb-14-pair-done", { seed: "empty" }, p => pairTo(p, "done")),
    state("onb-15-done", { seed: "empty" }, async p => { await pairTo(p, "done"); await p.click('[data-a="done"]'); await pause(p, 300); }),
    state("onb-16-finished", { seed: "empty" }, async p => {
      await pairTo(p, "done"); await p.click('[data-a="done"]'); await pause(p, 300);
      await p.click('[data-ob="finish"]'); await pause(p, 400);
    }),

    /* ---- Today ---- */
    state("today"),
    state("today-mid", {}, p => scrollToEl(p, "#medBox")),
    state("today-bottom", {}, p => scrollWin(p, "bottom")),
    state("today-tooltip", {}, async p => {
      const box = await p.locator("#tl svg path.bo").nth(2).boundingBox();
      await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await pause(p, 200);
    }),
    state("today-missed", {}, async p => { for (let i = 0; i < 4; i++) { await p.click("#prevDay"); await pause(p, 120); } }),
    state("today-date-picker", {}, async p => { await p.click("#dateBtn"); await overlays(p, 1); }),
    state("today-small", { only: ["phone"] }, async p => { await p.setViewportSize({ width: 320, height: 568 }); await pause(p, 350); }),
    state("today-oz", { seed: "oz" }),
    state("today-fresh", { seed: "fresh" }),
    state("today-fresh-bottom", { seed: "fresh" }, p => scrollWin(p, "bottom")),

    /* ---- Adding ---- */
    state("add-intake", {}, addSheet),
    state("add-output", {}, async p => { await addSheet(p); await p.click('#kind [data-v="out"]'); await pause(p, 200); }),
    state("add-estimated", {}, async p => { await addSheet(p); await p.click('#kind [data-v="out"]'); await p.click('#how [data-v="estimated"]'); await pause(p, 200); }),
    state("add-timed", {}, async p => { await addSheet(p); await p.click('#kind [data-v="out"]'); await p.click('#how [data-v="timed"]'); await pause(p, 200); }),
    state("add-time-open", {}, async p => { await addSheet(p); await p.click("#whenBtn"); await pause(p, 450); }),
    state("add-saved", {}, async p => { await addSheet(p); await p.click('[data-ml="350"]'); await p.click(".sheet-foot .btn.r"); await holdToast(p); }),
    state("edit-clip-visit", {}, async p => {
      await p.evaluate(() => { const b = [...document.querySelectorAll("#entryList .cell")].find(c => /Ebb Clip/.test(c.textContent)); b.click(); });
      await overlays(p, 1);
    }),
    state("swipe-row", { only: ["phone"] }, async p => {
      await scrollToEl(p, "#entryList");
      await p.evaluate(() => {
        const row = document.querySelector("#entryList .sw"), r = row.getBoundingClientRect();
        const y = Math.round(r.top + r.height / 2), x0 = Math.round(r.right - 60);
        const ev = (type, x) => new PointerEvent(type, { clientX: x, clientY: y, pointerId: 7, pointerType: "touch", isPrimary: true, bubbles: true, cancelable: true });
        row.querySelector(".sw-in .cell").dispatchEvent(ev("pointerdown", x0));
        for (const dx of [-12, -40, -80, -110]) row.dispatchEvent(ev("pointermove", x0 + dx));
        window.dispatchEvent(ev("pointerup", x0 - 110));
      });
    }),

    /* ---- Trends ---- */
    state("trends-7", { tab: "trends" }),
    state("trends-7-mid", { tab: "trends" }, p => scrollToEl(p, "#tiles")),
    state("trends-7-bottom", { tab: "trends" }, p => scrollWin(p, "bottom")),
    state("trends-30", { tab: "trends" }, async p => { await p.click('#range [data-r="30"]'); await scrollToEl(p, "#ioCard"); }),
    state("trends-30-dose", { tab: "trends" }, async p => { await p.click('#range [data-r="30"]'); await scrollToEl(p, "#doseCard"); }),
    state("trends-90", { tab: "trends" }, async p => { await p.click('#range [data-r="90"]'); await scrollToEl(p, "#ioCard"); }),
    state("trends-tooltip", { tab: "trends" }, async p => {
      await scrollToEl(p, "#ioCard");
      const box = await p.locator("#ioCard path.bo").nth(3).boundingBox();
      await p.mouse.click(box.x + box.width / 2, box.y + box.height - 4);
      if (!(await p.evaluate(() => !!document.querySelector("#ioCard .tip.in")))) await p.mouse.move(box.x + box.width / 2, box.y + box.height - 4);
      await pause(p, 200);
    }),
    state("trends-fresh", { seed: "fresh", tab: "trends" }),

    /* ---- Care team ---- */
    state("care", { tab: "care" }),
    state("care-bottom", { tab: "care" }, p => scrollWin(p, "bottom")),
    state("care-report", { tab: "care" }, async p => { await p.click('[data-care="send"]'); await overlays(p, 1); }),
    state("care-report-bottom", { tab: "care" }, async p => {
      await p.click('[data-care="send"]'); await overlays(p, 1);
      await p.evaluate(() => { const b = document.querySelector(".sheet-body"); b.scrollTop = b.scrollHeight; });
      await pause(p, 200);
    }),
    state("care-empty", { seed: "fresh", tab: "care" }),

    /* ---- Settings and the clip ---- */
    state("settings", { tab: "settings" }),
    state("settings-bottom", { tab: "settings" }, p => scrollWin(p, "bottom")),
    state("settings-med", { tab: "settings" }, async p => { await p.click('[data-s="med"]'); await overlays(p, 1); }),
    state("device-sheet", { tab: "settings" }, async p => { await p.click('[data-s="clip"]'); await overlays(p, 1); }),
    state("pair-sheet", { seed: "fresh" }, async p => { await p.click("#promoBtn"); await overlays(p, 1); }),
    state("simulated-visit", { tab: "settings" }, async p => { await p.click('[data-s="sim"]'); await holdToast(p); }),
    state("theme-override", { tab: "settings" }, async (p, { dark }) => { await p.click(`#theme [data-v="${dark ? "light" : "dark"}"]`); await pause(p, 200); }),

    /* ---- Pointer and keyboard ---- */
    state("hover-row", { only: ["desktop"], hover: true }, async p => { await scrollToEl(p, "#entryList"); await p.hover("#entryList .cell"); }),
  ],
};
