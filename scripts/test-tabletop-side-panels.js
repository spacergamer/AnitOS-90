const fs = require("node:fs");
const assert = require("node:assert/strict");

const html = fs.readFileSync("public/tabletop.html", "utf8");
const css = fs.readFileSync("public/tabletop.css", "utf8");
const app = fs.readFileSync("public/tabletop.js", "utf8");
const audio = fs.readFileSync("public/tabletop-audio.js", "utf8");
const panels = fs.readFileSync("public/tabletop-panels.js", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));

assert.match(html, /id="mapsPanel"/);
assert.match(html, /id="mapList"/);
assert.match(html, /id="audioPanel"/);
assert.match(html, /id="audioTrackList"/);
assert.match(html, /id="mapsPanelToggle"[^>]*aria-controls="mapsPanel"/);
assert.match(html, /id="audioPanelToggle"[^>]*aria-controls="audioPanel"/);
assert.equal((html.match(/id="audioTrackList"/g) || []).length, 1);
assert.match(app, /function renderMapList\(\)/);
assert.match(app, /item\.addEventListener\("click",\(\)=>selectMap\(map\.id\)\)/);
assert.match(audio, /const list=\$\("audioTrackList"\)/);
assert.match(audio, /function renderTracks\(\)/);
assert.match(audio, /audioTrackCount/);
assert.match(panels, /aria-expanded/);
assert.match(panels, /maps-panel-collapsed/);
assert.match(panels, /audio-panel-collapsed/);
assert.match(css, /\.maps-panel\[hidden\],\.audio-panel\[hidden\]/);
assert.match(css, /@media\(max-width:700px\)/);
assert.match(packageJson.scripts.test, /test-tabletop-side-panels\.js/);

console.log("Tabletop side-panel regression checks passed.");
