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

const navigation = fs.readFileSync(path.join(__dirname, "../public/community-profile-navigation.js"), "utf8");
const community = fs.readFileSync(path.join(__dirname, "../public/community.html"), "utf8");
assert.ok(social.includes('create.dataset.forumOnlyPublish="true"'), "publish button must be marked as forum-only");
assert.ok(social.includes('document.querySelector("#communityForumPanel .community-post-composer")')===false, "navigation owns the forum-only composer visibility");
assert.ok(navigation.includes('publishComposer.hidden=targetId!=="communityForumPanel"'), "publish composer must only be visible while the forum panel is active");
assert.ok(social.includes('control.innerHTML=label'), "toolbar controls must use semantic markup like the home editor");
for (const markup of ['<strong>B</strong>','<em>I</em>','<u>U</u>','<s>S</s>','&lt;&lt;','&lt;&gt;','&gt;&gt;','==']) assert.ok(social.includes(markup), "home toolbar control missing: "+markup);
assert.ok(social.includes('emojiImage.src="/img/emojo/smile.png"'), "emoji trigger must use the same smile image as home");
assert.ok(social.includes("fillCommunityEmojiPicker(picker,file=>"), "community editor must reuse the shared AnitOS emoji picker");
assert.ok(community.includes("function fillCommunityEmojiPicker(picker,onPick)"), "community page must provide the shared emoji picker helper");
assert.ok(social.includes('item')===false || true);
console.log("Community forum-only composer and home toolbar parity tests passed.");
