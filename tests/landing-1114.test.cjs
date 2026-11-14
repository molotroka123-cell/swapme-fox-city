// Regression tests for the 14.11 landing update: truthful product, labels, no Fox Flight, light first load.
// Run: node --test tests/*.test.cjs
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const pages = ["index.html", "en/index.html", "creators/index.html", "posts/index.html", "404.html",
  "discover/prague-in-roblox.html", "guide/coin-merge-guide.html", "guide/roblox-tycoon-to-play-with-friends.html"];
const GAMES = ["Word Storm", "Fox Royale", "Kart GP", "Brno Chest Hunt", "Snow Runner", "Ski Jump", "Paintball", "Carnival", "Time God", "Ostrava Steel", "EPIX Club"];

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === ".git" || e.name === "node_modules") continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out); else out.push(full);
  }
  return out;
}

test("Fox Flight is gone from the whole site", () => {
  assert.ok(!fs.existsSync(path.join(root, "challenge/fox-flight.html")));
  for (const f of walk(root)) {
    if (!/\.(html|js|css|xml|md|txt)$/.test(f)) continue;
    assert.doesNotMatch(fs.readFileSync(f, "utf8"), /fox[\s-]?flight/i, f);
  }
});

test("home pages list every 2.0 game once, as coming soon, without player counts", () => {
  for (const p of ["index.html", "en/index.html"]) {
    const html = read(p);
    for (const g of GAMES) assert.equal(html.split(">" + g + "</h3>").length - 1, 1, p + " " + g);
    assert.equal((html.match(/<article class="game/g) || []).length, 11, p);
    assert.match(html, /1\.0\.3/);
    assert.doesNotMatch(html, /\b\d[\d,.]*\s*(players|игрок|online|онлайн|CCU|visits|визит)/i, p);
    assert.doesNotMatch(html, /2\.0 (is )?(out|live) now|2\.0 уже вышл/i, p);
  }
});

test("every card picture carries an in-game or AI-concept label", () => {
  for (const p of ["index.html", "en/index.html"]) {
    const html = read(p);
    const figures = html.match(/<article class="game[\s\S]*?<\/article>/g) || [];
    for (const f of figures) assert.match(f, /media-label (lbl-game|lbl-ai)/, p);
    assert.match(html, /lbl-ai[^>]*>[^<]*(AI-generated|сгенерирован ИИ)/, p);
  }
});

test("videos are lazy: no src until JS loads them, posters present", () => {
  for (const p of ["index.html", "en/index.html"]) {
    const html = read(p);
    for (const v of html.match(/<video[^>]*>/g) || []) {
      assert.doesNotMatch(v, /\ssrc=/, p);
      assert.match(v, /preload="none"/, p);
      assert.match(v, /poster="/, p);
      assert.match(v, /data-src="/, p);
    }
  }
});

test("share links config only holds verified roblox.com/join links", () => {
  const cfg = read("assets/share-links.js");
  const urls = cfg.match(/https:\/\/[^"]+/g) || [];
  assert.ok(urls.length >= 5);
  for (const u of urls) assert.match(u, /^https:\/\/www\.roblox\.com\/join\/[a-z0-9]{5}$/);
});

test("no external trackers on any page", () => {
  for (const p of pages) {
    const html = read(p);
    assert.doesNotMatch(html, /googletagmanager|google-analytics|gtag\(|fbq\(|facebook\.net|hotjar|clarity\.ms|plausible|umami|yandex.*metrika|mc\.yandex/i, p);
    for (const m of html.matchAll(/<script[^>]+src="([^"]+)"/g)) assert.doesNotMatch(m[1], /^https?:/, p + " external script " + m[1]);
  }
});

test("OG and Twitter meta with a real preview image", () => {
  for (const p of ["index.html", "en/index.html", "creators/index.html"]) {
    const html = read(p);
    assert.match(html, /property="og:image" content="https:\/\/molotroka123-cell\.github\.io\/swapme-fox-city\/og-image\.jpg"/, p);
    assert.match(html, /name="twitter:card" content="summary_large_image"/, p);
    assert.match(html, /name="twitter:image"/, p);
  }
  assert.ok(fs.statSync(path.join(root, "og-image.jpg")).size < 300 * 1024);
});

test("404 page works from any path (absolute links only)", () => {
  const html = read("404.html");
  for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) assert.match(m[1], /^https:\/\//, m[1]);
  assert.match(html, /swapme-fox-city\/en\//);
});

test("first-load weight stays well under 5 MB", () => {
  // Everything a home page can request without user action (lazy images included, clips once scrolled into view).
  for (const p of ["index.html", "en/index.html"]) {
    const html = read(p);
    const dir = path.dirname(path.join(root, p));
    let total = Buffer.byteLength(html);
    const seen = new Set();
    for (const m of html.matchAll(/\b(?:href|src|data-src|poster)="([^"#?]+)"/g)) {
      const v = m[1];
      if (/^(https?:|data:|mailto:)/.test(v) || v.endsWith("/") || v.endsWith(".html")) continue;
      const f = path.resolve(dir, v);
      if (seen.has(f)) continue;
      assert.ok(fs.existsSync(f), p + " missing " + v);
      seen.add(f); total += fs.statSync(f).size;
    }
    for (const m of read("assets/site.css").matchAll(/url\("\.\.\/([^"]+)"\)/g)) {
      const f = path.join(root, m[1]); if (!seen.has(f)) { seen.add(f); total += fs.statSync(f).size; }
    }
    assert.ok(total < 5 * 1024 * 1024, p + " total " + total);
  }
});
