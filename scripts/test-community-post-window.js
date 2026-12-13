const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const social = fs.readFileSync(path.join(__dirname, "../public/community-social.js"), "utf8");
const home = fs.readFileSync(path.join(__dirname, "../public/home.html"), "utf8");
const page = fs.readFileSync(path.join(__dirname, "../public/community.html"), "utf8");

// Janelas devem ficar abaixo do filtro CRT (scanlines em z-index 10039/10040), como no home.
const crtLayers = [...page.matchAll(/body::before,body::after\{[^}]*\}body::before\{z-index:(\d+)/g)].map(m => Number(m[1]));
assert.ok(crtLayers.length > 0 && crtLayers[0] >= 10039, "CRT overlay not found on community page");
for (const match of social.matchAll(/z-index:(\d+)/g)) {
  assert.ok(Number(match[1]) < 10039, "community window z-index " + match[1] + " would sit above the CRT filter");
}

// O editor de postagem da comunidade deve oferecer os mesmos recursos do editor do home.
for (const command of ["bold", "italic", "underline", "strikeThrough", "justifyLeft", "justifyCenter", "justifyRight", "justifyFull"]) {
  assert.ok(home.includes('data-post-command="' + command + '"'), "home lost command " + command);
  assert.ok(social.includes('"' + command + '"'), "community editor missing command " + command);
}
for (const needle of ["post-modal-backdrop", "post-modal orkut-box", "post-modal-titlebar", "post-modal-close", "post-modal-content", "post-rich-toolbar", "post-rich-editor", "post-modal-footer", "post-char-count", "post-color-control", "emoji-picker", "youtube-nocookie.com/embed/", "audio/mpeg", "image/jpeg", "/500"]) {
  assert.ok(social.includes(needle), "community editor missing " + needle);
}
assert.ok(social.includes("maxLength=50"), "subject limit must match home (50)");
assert.ok(social.includes("communityId:id"), "community posts must keep their community link");

// Texto introdutório removido do painel Fórum.
assert.ok(!social.includes("Compartilhe novidades, ideias e conversas com os participantes"), "forum intro text must be removed");
assert.ok(!social.includes("também aparecem no feed principal"), "forum intro text must be removed");

console.log("Community post window (home editor parity, CRT layering) tests passed.");
