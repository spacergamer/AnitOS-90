const assert = require("node:assert/strict");
const fs = require("node:fs");

const server = fs.readFileSync("server.js", "utf8");
const campaignPage = fs.readFileSync("public/campaigns.html", "utf8");
const profilePage = fs.readFileSync("public/profiles.html", "utf8");
const sharedNav = fs.readFileSync("public/global-nav.js", "utf8");
const messengerExtension = fs.readFileSync("public/anitope-messenger.js", "utf8");
const room = fs.readFileSync("public/room.html", "utf8");
const roomClient = fs.readFileSync("public/room-client.js", "utf8");
const messengerShell = fs.readFileSync("public/messenger-shell.html", "utf8");
const messengerCss = fs.readFileSync("public/messenger.css", "utf8");
const helpPage = fs.readFileSync("public/help.html", "utf8");
const helpScript = fs.readFileSync("public/help.js", "utf8");
const pages = ["home", "mail", "friends", "community", "profiles", "campaigns"];
const mobilePages = [...pages, "about", "privacy", "terms", "help", "support", "settings"];

assert.ok(helpPage.includes("<title>Ajuda | Anitope Network</title>"));
assert.match(helpPage, /<script src="\/help\.js" defer><\/script>/, "Help interactions must load from an external CSP-compatible script");
assert.doesNotMatch(helpPage, /<script>\s*[\s\S]*?<\/script>/, "Help page must not contain inline JavaScript");
assert.ok(!helpPage.includes('<h1 class="page-heading">Central de Ajuda</h1>'), "Help page must not show a duplicate page heading");
assert.ok(helpPage.includes('<div class="help-window-title"><span>Ajuda</span></div>'), "Help window title must be Ajuda");
assert.ok(!helpPage.includes("window-controls") && !helpPage.includes("reader-status") && !helpPage.includes(">Pronto</div>"), "Help window must not contain decorative controls or the Pronto status bar");
for (const mode of ["contents", "index", "find"]) {
  assert.match(helpPage, new RegExp('data-mode="' + mode + '"'), "Help center must provide the " + mode + " tab");
}
for (const section of ["account", "profile", "friends", "communities", "campaigns", "mail", "messenger", "rpg", "troubleshooting"]) {
  assert.match(helpPage, new RegExp('data-article="' + section + '"'), "Help center must include the " + section + " topic");
}
assert.match(helpPage, /id="help-article"/, "Help center must render articles inside its reading pane");
assert.match(helpScript, /id="help-query"/, "Help script must provide index and full-text search inputs");
assert.ok(helpPage.includes('href="/support.html"'), "Help center must direct unresolved questions to Support");

assert.match(server, /app\.get\("\/campaigns"[^\n]*public","campaigns\.html"/);
assert.match(server, /app\.get\("\/chat"[^\n]*\/home\?openChat=1/);
assert.match(campaignPage, /api\("\/api\/campaigns"/);
assert.match(campaignPage, /visible\.forEach\(campaign=>list\.append\(campaignCard\(campaign\)\)\)/);
assert.match(campaignPage, /data-filter="owned"/);
assert.match(campaignPage, /data-filter="played"/);
assert.match(campaignPage, /function visibleCampaigns\(\)/);
assert.ok(campaignPage.includes("@media (max-width: 760px) {\n  .profile-sidebar {\n    display: none !important;"), "Campaigns Profile sidebar must be hidden only on mobile");
assert.doesNotMatch(campaignPage, /campaigns\.slice\(/);
assert.match(campaignPage, /\/anitopeboard\/\?campaign=/);
assert.match(campaignPage, /\/room\.html\?campaign=/);
assert.match(sharedNav, /campaigns:"\/campaigns"/);
assert.match(sharedNav, /\/api\/auth\/logout/);
assert.ok(sharedNav.includes("/anitope-messenger.js"), "Every page must install the Messenger extension through shared navigation");
assert.ok(messengerExtension.includes("/messenger-shell.html"));
assert.ok(messengerExtension.includes("/messenger.css"));
assert.ok(messengerExtension.includes("/socket.io/socket.io.js"));
assert.ok(messengerExtension.includes("/chat.js"));
assert.match(messengerExtension, /window\.AnitopeMessenger=/);
assert.match(messengerExtension, /await loadStylesheet\("\/messenger\.css"/);
assert.match(messengerExtension, /ensureAccountVault|initializePrivateMessaging|openChatHeaderButton/);
assert.match(sharedNav, /openChatHeaderButton/);
assert.match(sharedNav,/chatButton\.innerHTML=/,"Every page must normalize the Messenger header icon");
assert.match(sharedNav,/chatButton\.classList\.add\("messenger-header-button"\)/,"Every page must normalize the Messenger header control style");
assert.ok(sharedNav.includes("oldLink.replaceWith(button)"));
assert.ok(sharedNav.includes("nav.append(link)"));
assert.match(messengerShell, /id="anitopeChatWindow"/);
assert.match(messengerShell, /id="restoreChatWindow"/);
assert.match(messengerShell, /id="chatWindowTitlebar"/);
assert.ok(messengerShell.includes('<a href="/help.html">Ajuda</a>'),"Messenger Ajuda must open the Help center");
assert.ok(messengerShell.includes('<a href="/support.html">Suporte</a>'),"Messenger must expose a direct Support link");
assert.ok(!messengerShell.includes('<a href="/home">Ajuda</a>'),"Messenger Ajuda must not redirect to Home");
assert.ok(messengerCss.includes(".anitope-chat-window"));
assert.ok(messengerCss.includes("#anitopeChatWindow .chat-shell"));

for (const page of pages) {
  const html = fs.readFileSync("public/" + page + ".html", "utf8");
  assert.match(html, /href="\/campaigns"/, page + " must expose campaigns navigation");
  assert.match(html, /href="\/chat"/, page + " must expose the Messenger shortcut");
  assert.match(html, /src="\/global-nav\.js" defer/, page + " must load shared navigation");
}

for (const page of mobilePages) {
  const html = fs.readFileSync("public/" + page + ".html", "utf8");
  const responsiveSource = html + (page === "settings" ? fs.readFileSync("public/settings.css", "utf8") : "");
  const mobileNav = html.match(/<nav class="mobile-app-nav"[\s\S]*?<\/nav>/)?.[0] || "";
  assert.ok(mobileNav, page + " must contain the mobile navigation");
  assert.ok(html.includes('href="/help.html"'), page + " must link to the Help center");
  assert.ok(html.includes('href="/support.html"'), page + " must link to Support");
  assert.ok(html.includes('id="openChatHeaderButton"') || html.includes('href="/chat"'), page + " must expose the shared Messenger header control or its link for normalization");
  assert.ok(html.includes('src="/global-nav.js" defer'), page + " must load the shared Messenger/navigation integration");
  assert.match(mobileNav, /href="\/profiles"/, page + " must retain Profile in the mobile footer");
  assert.equal((mobileNav.match(/<a\s/g) || []).length, 6, page + " must show six mobile footer links");
  const mobileOrder = [...mobileNav.matchAll(/<a href="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(mobileOrder, ["/home", "/campaigns", "/mailbox", "/friends", "/community", "/profiles"], page + " must preserve the requested mobile navigation order");
  assert.ok(responsiveSource.includes(".mobile-app-nav{z-index:10000!important}"), page + " mobile dock must remain below the site's global CRT overlay");
  assert.ok(responsiveSource.includes("@media(max-width:760px)") && responsiveSource.includes(".mobile-header-actions{display:flex"), page + " must activate the compact mobile header");
  assert.ok(responsiveSource.includes(".site-nav{display:none"), page + " must hide desktop navigation on mobile");
  assert.ok(responsiveSource.includes(".mobile-app-nav{display:grid"), page + " must activate the mobile app dock");
  assert.ok(responsiveSource.includes("html::before{z-index:2147483647") || responsiveSource.includes("body::before{z-index:10040") || responsiveSource.includes("body:before{z-index:10040") || (responsiveSource.includes("body:before,body:after{") && responsiveSource.includes("z-index:10030")), page + " CRT overlay must render above the mobile header");
  assert.ok(!html.includes(".mobile-app-nav::after{"), page + " mobile dock must not create a competing local CRT layer");
  const campaignsLink = mobileNav.split('<a href="/campaigns"')[1]?.split("</a>")[0] || "";
  assert.equal((campaignsLink.match(/<circle/g) || []).length, 5, page + " campaigns must use a five-pip dice icon");
  assert.ok(responsiveSource.includes(".site-footer{display:none!important}"), page + " institutional footer must be hidden on mobile");
  assert.ok(!responsiveSource.includes(".site-footer{position:fixed"), page + " institutional footer must never be fixed to the viewport");}

const profileMobileStyles = profilePage.match(/@media\(max-width:760px\)\{[\s\S]*?\n\}/g) || [];
assert.ok(!profileMobileStyles.some(block => block.includes(".dashboard-grid>.profile-sidebar>.profile-panel:first-child{display:none!important}")), "Profile panel must remain visible on the mobile Profile tab");
assert.match(profilePage, /<aside class="profile-panel orkut-box">[\s\S]*?id="profileAvatar"[\s\S]*?id="profileDisplayName"[\s\S]*?id="profileExtra"/, "Mobile Profile tab must contain the original profile panel with avatar, identity and extra information");
assert.match(profilePage, /\.profile-panel-content\{display:grid;grid-template-columns:minmax\(0,1fr\);gap:8px;background:#e5e5e5;border:2px inset var\(--dark\)/, "Mobile profile panel must retain the AnitOS inset grey panel styling");
assert.match(profilePage, /\.profile-name-section\{display:grid;min-width:0;gap:3px;padding:5px 4px 5px 9px;border-top:0;border-left:2px groove #fff/, "Mobile identity must retain the site's beveled divider styling");
assert.match(profilePage, /\.profile-display-name\{font:27px\/1\.05 'VT323',monospace/, "Mobile profile name must use the site's VT323 typography");
assert.match(profilePage, /#openProfileEditor\{display:block;width:100%;padding:5px 9px;text-align:left;background:#e5e5e5;border:1px solid #999;color:var\(--blue\);font:20px 'VT323',monospace/, "Edit profile action must use the existing AnitOS menu button style");
assert.ok(!profilePage.includes("profile-card-stats") && !profilePage.includes("profileCardMeta"), "Do not introduce a separate modern stats card into the AnitOS profile panel");
assert.match(profilePage, /\.about-view\{display:contents\}/, "Mobile profile subsections must participate in the main grid for ordering");
assert.match(profilePage, /#bannerPanel\{order:1\}/, "Mobile profile order must begin with Bandeira");
assert.match(profilePage, /\.profile-sidebar>\.profile-panel\{order:2\}/, "Mobile profile order must place Perfil second");
assert.match(profilePage, /\.about-view>section:nth-child\(2\)\{order:3\}/, "Mobile profile order must place Biografia third");
assert.match(profilePage, /\.about-view>section:nth-child\(1\)\{order:4\}/, "Mobile profile order must place Sobre mim fourth");
assert.match(profilePage, /#friendsPanel\{order:5\}/, "Mobile profile order must place Amigos fifth");
assert.match(profilePage, /@media\(max-width:760px\)\{#campaignsPanel\{display:none!important\}/, "Campaigns panel must be hidden only on mobile");
assert.match(profilePage, /@media\(max-width:760px\)\{#campaignsPanel,\.profile-menu a\[href="#campaignsPanel"\]\{display:none!important\}\}/, "Campaigns panel and its Atalhos link must both be hidden only on mobile");
assert.match(profilePage, /#scraps\{order:7\}/, "Mobile profile order must place Depoimentos last");
assert.match(profilePage, /#friendList\.friend-list-grid>\.friend-list-card:nth-child\(n\+13\)\{display:none\}/, "Desktop friends panel must show at most 2 columns by 6 rows");
assert.match(profilePage, /#friendList\.friend-list-grid\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/, "Mobile friends panel must retain two columns");
assert.match(profilePage, /#friendList\.friend-list-grid>\.friend-list-card:nth-child\(n\+5\)\{display:none\}/, "Mobile friends panel must show at most 2 columns by 2 rows");
assert.match(profilePage, /#campaignsPanel \.campaign-list>\.campaign-item:nth-child\(n\+5\)\{display:none\}/, "Mobile campaigns panel must show at most four campaigns without changing its single-column layout");
assert.match(profilePage, /data-preview-toggle="friends" aria-expanded="false">Ver todos/, "Friends Ver todos must expand the local preview");
assert.match(profilePage, /data-preview-toggle="campaigns" aria-expanded="false">ver todas/, "Campaigns ver todas must expand the local preview");
assert.match(profilePage, /all\.forEach\(campaign=>\{const item=document\.createElement\("div"\);item\.className="campaign-item"/, "Campaign preview must retain every campaign so expansion can reveal the full list");
assert.match(profilePage, /data-preview-toggle[\s\S]*?panel\.classList\.toggle\("preview-expanded"\)/, "Social panel preview controls must expand and collapse their own panels");
assert.match(profilePage, /button\.dataset\.panelNav==="gerenciar amigos"\)\{location\.href="\/friends"/, "Friends Gerenciar must open the Amigos page");
assert.match(profilePage, /button\.dataset\.panelNav==="gerenciar campanhas"\)\{location\.href="\/campaigns"/, "Campaigns Gerenciar must open the Campanhas page");
const home = fs.readFileSync("public/home.html", "utf8");
assert.ok(home.includes("body::before{z-index:10040"), "Home global CRT overlay must remain above the mobile dock");
assert.match(home, /<a class="profile-menu-item" href="\/profiles" id="profileHomeButton">perfil<\/a>/, "Home Atalhos panel must retain Profile on desktop");
const homeMobileStyles = home.match(/@media\(max-width:760px\)\{[\s\S]*?#profileHomeButton\{display:none!important\}[\s\S]*?\n\}/)?.[0] || "";
assert.ok(homeMobileStyles, "Home Atalhos Profile shortcut must be hidden only in the mobile breakpoint");
assert.doesNotMatch(home, /id="anitopeChatWindow"/, "Home must not embed a second copy of the extension interface");
assert.doesNotMatch(home, /#anitopeChatWindow|\.anitope-chat-window|#restoreChatWindow|\.chat-mobile-back/, "Home must not retain a private copy of Messenger styles");
assert.doesNotMatch(home, /src="\/chat\.js"/, "Home must not load a second chat engine outside the extension");
assert.match(home, /id="openChatHeaderButton"/);
assert.match(home, /href="\/campaigns">ver todas<\/a>/);
assert.match(home, /href="\/campaigns">campanhas<\/a>/);
assert.match(home, /\.mobile-institutional-section\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/, "Mobile institutional shortcuts must use a two-column button grid");
for (const href of ["/about.html", "/mailbox?folder=site", "/terms.html", "/privacy.html", "/help.html", "/support.html"]) {
  assert.ok(home.includes('<a class="profile-menu-item" href="' + href + '">'), "Institutional shortcut " + href + " must use the standard menu button style");
}
assert.ok(home.indexOf('href="/support.html"') < home.indexOf('data-panel-nav="configurações"'), "Settings must appear after every institutional shortcut");
assert.ok(home.includes("mobile-institutional-section"), "Home Atalhos must contain institutional links for mobile");
for (const href of ["/about.html", "/mailbox?folder=site", "/terms.html", "/privacy.html", "/help.html", "/support.html"]) assert.ok(home.includes(`href="${href}"`), `Home mobile Atalhos must include ${href}`);

assert.match(server, /app\.get\("\/notifications"[^\n]*\/mailbox/);
assert.match(campaignPage, /openAssignedSheets\(campaign\)/);
assert.match(campaignPage, /setInterval\(\(\)=>\{if\(token===assignedSheetViewToken/);
assert.match(roomClient, /get\("tab"\)==="sheet"\?"sheet":"data"/);
assert.match(campaignPage, /class="mobile-app-nav"/);
assert.match(campaignPage, /id="openChatHeaderButton"/, "Campaigns must use the shared AnitOS Messenger header button");

const chatEngine = fs.readFileSync("public/chat.js", "utf8");
assert.match(chatEngine, /async function initializePrivateMessaging\(\)[\s\S]*?await ensureAccountVault\(identity\)/, "The extension must retain the original lazy EDWARD Account Vault initialization");
assert.match(chatEngine, /async function start\(\)/, "The original realtime Messenger engine must remain the extension engine");
console.log("Global navigation, Messenger extension and campaigns page tests passed.");
