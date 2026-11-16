const assert = require("node:assert/strict");
const fs = require("node:fs");

const home = fs.readFileSync("public/home.html", "utf8");
const chat = fs.readFileSync("public/chat.js", "utf8");

// An !important inset overrides the drag handler's inline left/top updates.
assert.doesNotMatch(home, /position:fixed!important;z-index:10020!important;inset:[^;]*!important/,
  "desktop !important inset must not lock the window position");
assert.match(home, /\.anitope-chat-window\{[^}]*right:28px;bottom:24px/s,
  "initial desktop position must still be defined");
assert.match(chat, /function setupMessengerWindow\(\)/);
assert.match(chat, /bar\.addEventListener\("pointerdown"/);
assert.match(chat, /bar\.addEventListener\("pointermove"/);
assert.match(chat, /shell\.style\.left=rect\.left\+"px"/);
assert.match(chat, /shell\.style\.top=rect\.top\+"px"/);
assert.match(chat, /setupMessengerWindow\(\);/);
assert.match(chat, /function minimize\(\)\{[^}]*restore\.classList\.add\("is-visible"\)/s,
  "minimizing must explicitly show the restore bar");
assert.match(chat, /function show\(\)\{[^}]*restore\.classList\.remove\("is-visible"\)/s,
  "restoring must hide the restore bar");
assert.match(home, /#restoreChatWindow\.restore-bar\.is-visible\{display:flex!important\}/,
  "restore bar visibility must have an explicit CSS state");
assert.match(home, /id="restoreChatWindow" class="restore-bar" aria-hidden="true"/,
  "restore bar must start hidden without relying on the HTML hidden attribute");

const setupCall = chat.indexOf("setupMessengerWindow();");
const firstDomBinding = chat.indexOf('$("contactSearch").addEventListener');
assert.ok(setupCall !== -1 && setupCall < firstDomBinding,
  "messenger window controls must be bound before other page initialization can fail");

console.log("Messenger window drag regression tests passed.");
