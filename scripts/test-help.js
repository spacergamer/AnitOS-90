const assert = require("node:assert/strict");
const fs = require("node:fs");

const html = fs.readFileSync("public/help.html", "utf8");
const js = fs.readFileSync("public/help.js", "utf8");

assert.match(html, /<script src="\\/help\\.js" defer><\\/script>/);
assert.doesNotMatch(html, /<script>\\s*[\\s\\S]*?<\\/script>/);
for (const id of ["help-tree", "help-article", "reader-location", "sidebar-heading"]) {
  assert.ok(html.includes('id="' + id + '"'), "Help page must provide " + id);
}
for (const mode of ["contents", "index", "find"]) {
  assert.ok(html.includes('data-mode="' + mode + '"'), "Help page must provide " + mode + " mode");
  assert.ok(js.includes('t.dataset.mode===mode'), "Help script must update selected tab state");
}
for (const topic of ["welcome", "account", "profile", "friends", "communities", "campaigns", "mail", "messenger", "rpg", "troubleshooting", "contact"]) {
  assert.ok(js.includes(topic + ':['), "Help script must define " + topic);
}
assert.match(js, /function show\\(key\\)/);
assert.match(js, /article\\.innerHTML=data\\[key\\]\\[1\\]/);
assert.match(js, /addEventListener\\("click",\\(\\)=>show/);
assert.match(js, /addEventListener\\("input",update\)/);
assert.match(js, /addEventListener\\("click",search\)/);
assert.match(js, /addEventListener\\("keydown"/);
console.log("Help center interaction wiring tests passed.");
