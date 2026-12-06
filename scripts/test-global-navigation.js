const assert = require("node:assert/strict");
const fs = require("node:fs");

const server = fs.readFileSync("server.js", "utf8");
const campaignPage = fs.readFileSync("public/campaigns.html", "utf8");
const sharedNav = fs.readFileSync("public/global-nav.js", "utf8");
const room = fs.readFileSync("public/room.html", "utf8");
const messengerShell = fs.readFileSync("public/messenger-shell.html", "utf8");
const messengerCss = fs.readFileSync("public/messenger.css", "utf8");
const pages = ["home", "mail", "friends", "community", "profiles", "campaigns"];

assert.match(server, /app\.get\("\/campaigns"[^\n]*public","campaigns\.html"/);
assert.match(server, /app\.get\("\/chat"[^\n]*\/home\?openChat=1/);
assert.match(campaignPage, /fetch\("\/api\/campaigns"/);
assert.match(campaignPage, /visible\.forEach\(campaign=>list\.append\(campaignCard\(campaign\)\)\)/);\nassert.match(campaignPage, /data-filter="owned"/);\nassert.match(campaignPage, /data-filter="played"/);\nassert.match(campaignPage, /function visibleCampaigns\(\)/);
assert.doesNotMatch(campaignPage, /campaigns\.slice\(/);
assert.match(campaignPage, /\/board\.html\?campaign=/);
assert.match(campaignPage, /\/room\.html\?campaign=/);
assert.match(sharedNav, /campaigns:"\/campaigns"/);
assert.match(sharedNav, /\/api\/auth\/logout/);
assert.ok(sharedNav.includes("/messenger-shell.html"));
assert.ok(sharedNav.includes("/socket.io/socket.io.js"));
assert.ok(sharedNav.includes("/chat.js"));
assert.match(sharedNav, /openChatHeaderButton/);
assert.ok(sharedNav.includes("oldLink.replaceWith(button)"));
assert.ok(sharedNav.includes("nav.append(link)"));
assert.match(messengerShell, /id="anitopeChatWindow"/);
assert.match(messengerShell, /id="restoreChatWindow"/);
assert.match(messengerShell, /id="chatWindowTitlebar"/);
assert.ok(messengerCss.includes(".anitope-chat-window"));
assert.ok(messengerCss.includes("#anitopeChatWindow .chat-shell"));

for (const page of pages) {
  const html = fs.readFileSync("public/" + page + ".html", "utf8");
  assert.match(html, /href="\/campaigns"/, page + " must expose campaigns navigation");
  assert.match(html, /href="\/chat"/, page + " must expose the Messenger shortcut");
  assert.match(html, /src="\/global-nav\.js" defer/, page + " must load shared navigation");
}

const home = fs.readFileSync("public/home.html", "utf8");
assert.match(home, /id="openChatHeaderButton"/);
assert.match(home, /href="\/campaigns">ver todas<\/a>/);
assert.match(home, /href="\/campaigns">campanhas<\/a>/);

assert.match(server, /app\.get\("\/notifications"[^\n]*\/mailbox/);
assert.match(campaignPage, /openAssignedSheets\(campaign\)/);\nassert.match(campaignPage, /setInterval\(\(\)=>\{if\(token===assignedSheetViewToken/);
assert.match(room, /get\("tab"\)==="sheet"\?"sheet":"data"/);
assert.match(campaignPage, /class="mobile-app-nav"/);
assert.ok(campaignPage.includes('href="/chat" aria-label="Abrir bate-papo"'));

console.log("Global navigation and campaigns page tests passed.");
