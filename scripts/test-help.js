const assert = require("node:assert/strict");
const fs = require("node:fs");

const html = fs.readFileSync("public/help.html", "utf8");
const js = fs.readFileSync("public/help.js", "utf8");

assert.ok(html.includes('<script src="/help.js" defer></script>'));
assert.ok(!html.includes("<script>"), "Help page must not contain inline JavaScript");
for (const id of ["help-tree", "help-article", "reader-location", "sidebar-heading"]) {
  assert.ok(html.includes('id="' + id + '"'), "Help page must provide " + id);
}
for (const mode of ["contents", "index", "find"]) {
  assert.ok(html.includes('data-mode="' + mode + '"'), "Help page must provide " + mode + " mode");
}
for (const topic of ["welcome", "account", "profile", "friends", "communities", "campaigns", "mail", "messenger", "rpg", "troubleshooting", "contact"]) {
  assert.ok(js.includes(topic + ':['), "Help script must define " + topic);
}
for (const behavior of [
  "function show(key)",
  "article.innerHTML=data[key][1]",
  'tabs.forEach(t=>t.addEventListener("click",()=>render(t.dataset.mode)))',
  'input.addEventListener("input",update)',
  'addEventListener("click",search)',
  'addEventListener("keydown"'
]) {
  assert.ok(js.includes(behavior), "Help script must implement " + behavior);
}
console.log("Help center interaction wiring tests passed.");
