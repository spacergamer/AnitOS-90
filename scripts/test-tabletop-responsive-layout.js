"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");

const html = fs.readFileSync("public/tabletop.html", "utf8");
const css = fs.readFileSync("public/tabletop.css", "utf8");
const app = fs.readFileSync("public/tabletop.js", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));

assert.match(html, /<meta name="viewport" content="width=device-width,initial-scale=1">/,
  "mobile browsers must use the device viewport without desktop scaling");
assert.match(html, /id="canvasViewport" class="canvas-viewport"/);
assert.match(html, /id="mapCanvas"[^>]*aria-label="Área de edição do mapa"/);
assert.match(html, /id="zoomOut"/);
assert.match(html, /id="zoomIn"/);
assert.match(html, /id="centerMap"/);
assert.match(html, /id="fullscreenButton"/);

assert.match(css, /@media\(max-width:1100px\)/,
  "tablet layout breakpoint must remain present");
assert.match(css, /@media\(max-width:700px\)/,
  "phone layout breakpoint must remain present");
assert.match(css, /@media\(max-width:390px\)/,
  "narrow phone layout breakpoint must remain present");
assert.match(css, /\.workspace\{display:flex;flex-direction:column;min-height:0/,
  "mobile workspace must stack panels instead of squeezing desktop columns");
assert.match(css, /\.map-panel\{order:1;min-height:60vh\}/,
  "mobile map must remain before the supporting panels");
assert.match(css, /\.inspector-tabs\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/,
  "inspector tabs must fit a phone-width grid");
assert.match(css, /\.canvas-viewport\{[^}]*touch-action:none/,
  "map gestures must be handled by the canvas instead of browser scrolling");
assert.match(css, /#mapCanvas\{[^}]*touch-action:none/,
  "canvas must retain pointer gesture ownership on touch devices");
assert.match(css, /button\{min-height:34px/,
  "interactive controls must retain a practical minimum touch target");
assert.match(css, /html\.tabletop-embedded:not\(\.tabletop-game-mode\) \.map-panel\{order:-1/,
  "embedded rooms must prioritize the map on narrow screens");
assert.match(css, /html\.tabletop-game-mode \.canvas-viewport\{height:100%;min-height:0/,
  "game mode must use the available viewport without the editor's minimum height");
assert.match(css, /@media\(prefers-reduced-motion:reduce\)/,
  "reduced-motion preference must be respected");

assert.match(app, /function resizeCanvas\(\)[\s\S]{0,260}window\.devicePixelRatio/,
  "canvas backing resolution must adapt to device pixel ratio");
assert.match(app, /Math\.max\(1,Math\.min\(2,window\.devicePixelRatio\|\|1\)\)/,
  "canvas pixel ratio must be bounded on high-density mobile displays");
assert.match(app, /viewport\.addEventListener\("pointerdown",pointerDown\)/);
assert.match(app, /viewport\.addEventListener\("pointermove",pointerMove\)/);
assert.match(app, /viewport\.addEventListener\("pointerup",pointerUp\)/);
assert.match(app, /viewport\.addEventListener\("pointercancel"/,
  "interrupted touch or pointer gestures must clean up their active drag");
assert.match(app, /window\.addEventListener\("resize",resizeCanvas\)/,
  "canvas must be resized when the browser viewport changes");
assert.match(app, /viewport\.addEventListener\("wheel"[\s\S]{0,260}zoomAt/,
  "desktop wheel zoom must remain available");
assert.match(app, /function zoomAt\(factor,clientX,clientY\)/,
  "zoom controls must preserve the point under the cursor or touch position");

assert.match(packageJson.scripts.test, /test-tabletop-responsive-layout\.js/,
  "responsive regression suite must be part of npm test");

console.log("Tabletop desktop, tablet, mobile and embedded layout checks passed.");
