"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");

const home = fs.readFileSync("public/home.html", "utf8");
const sectionMatch = home.match(/<section id="anitopeChatWindow" class="anitope-chat-window"[^>]*>([\\s\\S]*?)<\\/section>/);
assert.ok(sectionMatch, "Messenger section must exist");
const section = sectionMatch[1];
assert.match(section, /<\\/main>\\s*<div class="chat-crt-overlay"/,
  "CRT overlay must be a direct sibling after the Messenger content, not nested inside it");
assert.match(section, /<div class="chat-crt-overlay" aria-hidden="true"><\\/div>/,
  "Messenger must contain its dedicated CRT overlay");

const cssStart = home.indexOf("/* CRT do Messenger: camada independente acima de toda a interface. */");
const cssEnd = home.indexOf("</style>", cssStart);
assert.ok(cssStart >= 0 && cssEnd > cssStart, "dedicated Messenger CRT CSS must exist");
const crtCss = home.slice(cssStart, cssEnd);
assert.match(crtCss, /\\.anitope-chat-window\\{[^}]*z-index:10050!important/s,
  "Messenger must stack above the global body CRT layer");
assert.match(crtCss, /\\.anitope-chat-window\\{[^}]*isolation:isolate!important/s,
  "Messenger must establish its own predictable stacking context");
assert.match(crtCss, /\\.chat-crt-overlay\\{[^}]*position:absolute!important;[^}]*inset:0!important;[^}]*z-index:2147483647!important/s,
  "CRT overlay must cover the entire Messenger above its content");
assert.match(crtCss, /background-color:rgba\\(0,0,0,\\.07\\)!important/,
  "CRT overlay must tint the full screen, not only draw scanlines");
assert.match(crtCss, /repeating-linear-gradient/);
assert.match(crtCss, /animation:chat-crt-flicker 1\\.1s steps\\(2,end\\) infinite!important/);
assert.match(crtCss, /prefers-reduced-motion:reduce/);
assert.match(crtCss, /opacity:\\.68!important/);

console.log("Messenger CRT layering and rendering regression tests passed.");
