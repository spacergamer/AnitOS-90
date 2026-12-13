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
assert.ok(js.includes("entrará em contato manualmente pelo endereço de e-mail informado"), "Help contact topic must explain manual support replies");
assert.ok(js.includes("não envia respostas automáticas por e-mail"), "Help contact topic must clarify that replies are not automated");
assert.match(html, /\\.mobile-app-nav\\{display:grid!important;position:fixed/, "Help must load the standard mobile navigation dock");
assert.match(html, /\\.site-footer\\{display:flex;flex-wrap:wrap/, "Help institutional footer must remain in normal page flow on mobile");
assert.doesNotMatch(html, /\\.site-footer\\{[^}]*position:fixed/, "Help institutional footer must not be fixed to the viewport");
console.log("Help center interaction wiring tests passed.");
