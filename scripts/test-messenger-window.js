const assert = require("node:assert/strict");
const fs = require("node:fs");

const home = fs.readFileSync("public/home.html", "utf8");
const chat = fs.readFileSync("public/chat.js", "utf8");

// Desktop positioning must remain controlled by the drag handler.
// An !important inset on the desktop window overrides inline left/top updates.
const desktopWindowRule = home.match(/\/\* ANITOPE MSN — identidade visual Anitope Network \/ Windows 95 \*\/([\s\S]*?)#anitopeChatWindow \.window/);
assert.ok(desktopWindowRule, "Messenger desktop window CSS rule must exist");
assert.doesNotMatch(desktopWindowRule[1], /inset\s*:[^;]*!important/i,
  "desktop !important inset must not lock the window position");

assert.match(home, /\.anitope-chat-window\{[^}]*right:28px;bottom:24px/s,
  "initial desktop position must still be defined");
assert.match(chat, /function setupMessengerWindow\(\)/);
assert.match(chat, /bar\.addEventListener\("pointerdown"/);
assert.match(chat, /bar\.addEventListener\("pointermove"/);
assert.match(chat, /shell\.style\.left=rect\.left\+"px"/);
assert.match(chat, /shell\.style\.top=rect\.top\+"px"/);
assert.match(chat, /setupMessengerWindow\(\);/);

console.log("Messenger window drag regression tests passed.");
