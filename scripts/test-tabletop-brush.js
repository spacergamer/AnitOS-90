const fs = require("node:fs");
const assert = require("node:assert/strict");

const html = fs.readFileSync("public/tabletop.html", "utf8");
const app = fs.readFileSync("public/tabletop.js", "utf8");
const css = fs.readFileSync("public/tabletop.css", "utf8");
const packageJson = JSON.parse(fs.readFileSync("package.json", "utf8"));

for (const id of ["tileBrushToggle", "brushWidth", "brushHeight", "brushSpacing", "brushSnapToGrid"]) {
  assert.match(html, new RegExp('id="' + id + '"'), "missing brush control " + id);
}
assert.match(app, /function beginBrush\(point\)/);
assert.match(app, /function enqueueBrushPoint\(drag,point\)/);
assert.match(app, /function enqueueBrushSegment\(drag,point\)/);
assert.match(app, /drag\.scheduled>=250/, "a stroke must have a bounded placement count");
assert.match(app, /drag\.queue=drag\.queue\.then\(\(\)=>placeAsset/, "brush requests must be serialized");
assert.match(app, /mode==="paint"/);
assert.match(app, /async function commitBrush\\(drag\\)/);
assert.match(app, /state\.brushEnabled&&state\.selectedAsset/);
assert.match(app, /brushSnapToGrid/);
assert.match(app, /brushWidth/);
assert.match(app, /brushHeight/);
assert.match(app, /options\.select!==false/, "brush painting must preserve the selected asset");
assert.match(css, /\.tile-brush-tools/);
assert.match(css, /#tileBrushToggle\[aria-pressed="true"\]/);
assert.match(packageJson.scripts.test, /test-tabletop-brush\.js/);

console.log("Tabletop tile brush regression checks passed.");
