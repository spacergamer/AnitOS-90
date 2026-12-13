const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const social = fs.readFileSync(path.join(__dirname, "../public/community-social.js"), "utf8");
const home = fs.readFileSync(path.join(__dirname, "../public/home.html"), "utf8");
const page = fs.readFileSync(path.join(__dirname, "../public/community.html"), "utf8");
const crt = page.match(/body::before,body::after\{[^}]*\}body::before\{z-index:(\d+)/);
assert.ok(crt && Number(crt[1]) >= 10039, "CRT overlay must be present above the community windows");
assert.ok(social.includes("z-index:10010"), "community social windows must remain below CRT");
assert.ok(social.includes("post-modal-backdrop") && social.includes("post-modal orkut-box"), "community editor must use home modal structure");
for (const command of ["bold","italic","underline","strikeThrough","justifyLeft","justifyCenter","justifyRight","justifyFull"]) {
 assert.ok(social.includes('"'+command+'"'), "missing editor command "+command);
}
for (const feature of ["post-rich-toolbar","post-rich-editor","post-modal-footer","post-char-count","post-color-control","emoji-picker","youtube-nocookie.com/embed/","audio/mpeg","image/png","/500"]) {
 assert.ok(social.includes(feature), "missing editor feature "+feature);
}
assert.ok(social.includes("subject.maxLength=50"), "subject must be limited to 50 characters");
assert.ok(social.includes("communityId:id"), "new community posts must retain communityId");
assert.ok(!social.includes("Compartilhe novidades, ideias e conversas com os participantes"), "forum intro must be removed");
assert.ok(social.includes("Participe da comunidade para publicar."), "non-members must retain the participation notice");
console.log("Community post window (home editor parity, CRT layering) tests passed.");
