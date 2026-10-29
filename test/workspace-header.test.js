const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const test = require("node:test");

const sourceRoot = path.join(__dirname, "../src");
const css = fs.readFileSync(path.join(sourceRoot, "styles.css"), "utf8");
const html = fs.readFileSync(path.join(sourceRoot, "index.html"), "utf8");
const appSource = fs.readFileSync(path.join(sourceRoot, "app.js"), "utf8");

test("workspace uses the exact locally bundled Poppins Medium font from mobile", () => {
  const font = fs.readFileSync(path.join(sourceRoot, "assets/fonts/Poppins-Medium.ttf"));
  assert.equal(createHash("sha256").update(font).digest("hex"), "8d909883de81344e0fbcfef30e931872e92d9aeecdf85b6dcf6e0b28c078e98e");
  assert.match(css, /@font-face\s*\{[^}]*font-family: "Poppins";[^}]*assets\/fonts\/Poppins-Medium\.ttf[^}]*font-weight: 500;/);
  assert.match(html, /rel="preload" as="font"[^>]*assets\/fonts\/Poppins-Medium\.ttf/);
  assert.match(fs.readFileSync(path.join(sourceRoot, "assets/fonts/OFL-Poppins.txt"), "utf8"), /SIL OPEN FONT LICENSE Version 1\.1/);
});

test("workspace header matches mobile mint color and one bottom divider with its shadow", () => {
  const topbar = css.match(/^\.topbar \{([\s\S]*?)\n\}/m)[1];
  assert.match(topbar, /background: #c9f7e9/);
  assert.match(topbar, /border-bottom: 1px solid #abdace/);
  assert.match(topbar, /box-shadow: 0 4px 4px -4px rgba\(33, 76, 68, 0\.16\)/);
  assert.doesNotMatch(topbar, /border-top|backdrop-filter/);
});

test("header titles use medium weight and preserve the full title when narrow", () => {
  const heading = css.match(/^\.page-heading h1 \{([\s\S]*?)\n\}/m)[1];
  assert.match(heading, /font-family: "Poppins"/);
  assert.match(heading, /font-weight: 500/);
  assert.match(heading, /color: #111827/);
  assert.match(heading, /letter-spacing: 0/);
  assert.match(heading, /text-overflow: ellipsis/);
  assert.match(appSource, /<h1 title="\$\{esc\(title\)\}">\$\{title\}<\/h1>/);
  assert.match(appSource, /titleNode\.title = title/);
});
