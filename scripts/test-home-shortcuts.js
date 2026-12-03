const assert = require("node:assert/strict");
const fs = require("node:fs");

const home = fs.readFileSync("public/home.html", "utf8");

// The collapse control is hidden by default and only displayed by the mobile layout.
assert.match(home, /\.cel-atalhos-alternar\{display:none;/);
assert.match(home, /@media\(max-width:760px\)[\s\S]*?#dashboardGrid\.home-mode \.cel-atalhos-alternar\{\s*display:flex;/);

// Desktop always exposes the full shortcut list; mobile starts collapsed.
assert.match(home, /function syncProfileShortcutsForViewport\(\)[\s\S]*?if\(isMobile\)\{[\s\S]*?profileShortcutsPanel\.hidden=true;[\s\S]*?\}else\{[\s\S]*?profileShortcutsPanel\.hidden=false;/);
assert.match(home, /window\.matchMedia\("\(max-width: 760px\)"\)/);
assert.match(home, /window\.addEventListener\("resize",syncProfileShortcutsForViewport\)/);
assert.match(home, /if\(!window\.matchMedia\("\(max-width: 760px\)"\)\.matches\)return;/);

console.log("Home shortcuts responsive visibility tests passed.");
