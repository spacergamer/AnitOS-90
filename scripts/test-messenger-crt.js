"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");

const home = fs.readFileSync("public/home.html", "utf8");
const sectionStart = home.indexOf('<section id="anitopeChatWindow" class="anitope-chat-window"');
assert.ok(sectionStart >= 0, "Messenger section must exist");
const mainClose = home.indexOf("</main>", sectionStart);
const overlayOpen = home.indexOf('<div class="chat-crt-overlay"', sectionStart);
const restoreOpen = home.indexOf('<div id="restoreChatWindow"', sectionStart);
assert.ok(mainClose >= sectionStart && overlayOpen > mainClose && restoreOpen > overlayOpen,
  "CRT overlay must be a direct sibling after the Messenger content and before the restore bar");
assert.ok(home.includes('<div class="chat-crt-overlay" aria-hidden="true"></div>'),
  "Messenger must contain its dedicated CRT overlay");

const cssStart = home.indexOf("/* CRT do Messenger: camada independente acima de toda a interface. */");
const cssEnd = home.indexOf("</style>", cssStart);
assert.ok(cssStart >= 0 && cssEnd > cssStart, "dedicated Messenger CRT CSS must exist");
const crtCss = home.slice(cssStart, cssEnd);
const sectionRuleStart = crtCss.indexOf(".anitope-chat-window{");
const sectionRuleEnd = crtCss.indexOf("}", sectionRuleStart);
const sectionRule = crtCss.slice(sectionRuleStart, sectionRuleEnd);
assert.ok(sectionRule.includes("z-index:10050!important"),
  "Messenger must stack above the global body CRT layer");
assert.ok(sectionRule.includes("isolation:isolate!important"),
  "Messenger must establish its own predictable stacking context");

const overlayRuleStart = crtCss.indexOf(".chat-crt-overlay{");
const overlayRuleEnd = crtCss.indexOf("}", overlayRuleStart);
const overlayRule = crtCss.slice(overlayRuleStart, overlayRuleEnd);
assert.ok(overlayRule.includes("position:absolute!important"));
assert.ok(overlayRule.includes("inset:0!important"));
assert.ok(overlayRule.includes("z-index:2147483647!important"),
  "CRT overlay must cover the entire Messenger above its content");
assert.ok(overlayRule.includes("background-color:rgba(0,0,0,.04)!important"),
  "CRT overlay must add a subtle screen tint");
assert.ok(overlayRule.includes("repeating-linear-gradient"));
const windowRuleStart = crtCss.indexOf(".anitope-chat-window>.window{");
const windowRuleEnd = crtCss.indexOf("}", windowRuleStart);
const windowRule = crtCss.slice(windowRuleStart, windowRuleEnd);
assert.ok(windowRule.includes("animation:chat-crt-window-flicker 1.2s steps(2,end) infinite!important"),
  "the actual Messenger content must run the CRT flicker animation");
assert.ok(windowRule.includes("filter:brightness(1)!important"));
assert.ok(crtCss.includes("@keyframes chat-crt-window-flicker"));
assert.ok(crtCss.includes("0%,100%{filter:brightness(1)}"));
assert.ok(crtCss.includes("50%{filter:brightness(.68)}"),
  "the flicker must visibly dim the whole Messenger content, not only the scanline overlay");

console.log("Messenger CRT layering and rendering regression tests passed.");
