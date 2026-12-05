const assert = require("node:assert/strict");
const fs = require("node:fs");

const home = fs.readFileSync("public/home.html", "utf8");
const shell = fs.readFileSync("public/messenger-shell.html", "utf8");
const styles = fs.readFileSync("public/messenger.css", "utf8");
const chat = fs.readFileSync("public/chat.js", "utf8");

// An !important inset overrides the drag handler's inline left/top updates.
assert.doesNotMatch(styles, /position:fixed!important;z-index:10020!important;inset:[^;]*!important/,
  "desktop !important inset must not lock the window position");
assert.match(styles, /\.anitope-chat-window\s*\{[^}]*right:28px;bottom:24px/s,
  "initial desktop position must still be defined");
assert.match(chat, /function setupMessengerWindow\(\)/);
assert.ok(chat.includes("function renderContacts(") || chat.includes("async function renderContacts("), "renderContacts must be present before Messenger startup");
assert.ok(chat.includes("function renderGroups(") || chat.includes("async function renderGroups("), "renderGroups must be present before Messenger startup");
assert.ok(chat.includes("function refreshGroups(") || chat.includes("async function refreshGroups("), "refreshGroups must be present before Messenger startup");
assert.ok(chat.includes("function openGroup(") || chat.includes("async function openGroup("), "openGroup must be present before Messenger startup");
assert.ok(chat.includes("function openGlobalRoom(") || chat.includes("async function openGlobalRoom("), "openGlobalRoom must be present before Messenger startup");
assert.ok(chat.includes("function refreshGlobalRoom(") || chat.includes("async function refreshGlobalRoom("), "refreshGlobalRoom must be present before Messenger startup");
assert.ok(chat.includes("function sendGlobalMessage(") || chat.includes("async function sendGlobalMessage("), "sendGlobalMessage must be present before Messenger startup");
assert.ok(chat.includes("function renderMessages(") || chat.includes("async function renderMessages("), "renderMessages must be present before Messenger startup");
assert.ok(chat.includes("function contactButton(") || chat.includes("async function contactButton("), "contactButton must be present before Messenger startup");
assert.ok(chat.includes("function setMobileChatView(") || chat.includes("async function setMobileChatView("), "setMobileChatView must be present before Messenger startup");
assert.match(chat, /bar\.addEventListener\("pointerdown"/);
assert.match(chat, /bar\.addEventListener\("pointermove"/);
assert.match(chat, /shell\.style\.left=rect\.left\+"px"/);
assert.match(chat, /shell\.style\.top=rect\.top\+"px"/);
assert.match(chat, /setupMessengerWindow\(\);/);
assert.match(shell, /id="backToChatContacts"/, "mobile conversation must have a back control");
assert.match(styles, /mobile-list-view\s+\.conversation\s*\{\s*display:none!important\s*\}/, "list view must hide the conversation");
assert.match(styles, /mobile-conversation-view\s+\.msn-sidebar\s*\{\s*display:none!important\s*\}/, "conversation view must hide contacts");
assert.match(chat, /setMobileChatView\("conversation"\)/, "opening a conversation must switch views");
assert.match(chat, /backToChatContacts.*setMobileChatView\("list"\)/, "back control must restore the contact list");

assert.match(shell, /id="backToChatContacts"/, "mobile conversation must have a back control");
assert.match(chat, /setMobileChatView\("conversation"\)/, "opening a conversation must switch views");
assert.match(chat, /backToChatContacts.*setMobileChatView\("list"\)/, "back control must restore the contact list");
assert.match(chat, /function minimize\(\)\{[^}]*restore\.classList\.add\("is-visible"\)/s,
  "minimizing must explicitly show the restore bar");
assert.match(chat, /function show\(\)\{[^}]*restore\.classList\.remove\("is-visible"\)/s,
  "restoring must hide the restore bar");
assert.match(styles, /#restoreChatWindow\.restore-bar\.is-visible\{display:flex!important\}/,
  "restore bar visibility must have an explicit CSS state");
assert.match(shell, /id="restoreChatWindow" class="restore-bar" aria-hidden="true"/,
  "restore bar must start hidden without relying on the HTML hidden attribute");

const setupCall = chat.indexOf("setupMessengerWindow();");
const firstDomBinding = chat.indexOf('$("contactSearch").addEventListener');
assert.ok(setupCall !== -1 && setupCall < firstDomBinding,
  "messenger window controls must be bound before other page initialization can fail");

const startIndex = chat.indexOf("async function start(){");
const startBlockEnd = chat.indexOf('window.addEventListener("beforeunload"', startIndex);
const sidebarIndex = chat.indexOf("setupMsnSidebar();", startIndex);
const heartbeatIndex = chat.indexOf("contactTimer=setInterval(refreshContacts,10000)", startIndex);
assert.ok(startIndex !== -1 && startBlockEnd > startIndex, "Messenger startup block must remain identifiable");
assert.ok(sidebarIndex > startIndex && heartbeatIndex > sidebarIndex,
  "presence controls and contact heartbeat must initialize during Messenger startup");
assert.doesNotMatch(chat.slice(startIndex, startBlockEnd), /getIdentity\(|ensureAccountVault\(/,
  "opening the site must not initialize EDWARD or show its enrollment dialog");
assert.match(chat, /async function initializePrivateMessaging\(\)[\s\S]*?await ensureAccountVault\(identity\)/,
  "EDWARD enrollment must run through the lazy private-messaging initializer");
assert.match(chat, /function show\(\)\{[^}]*initializePrivateMessaging\(\)/,
  "opening the chat window must trigger private-messaging initialization");
assert.match(chat, /function normalizePairingPublicJwk\([\s\S]*?return \{kty:"EC",crv:"P-256",x:value.x,y:value.y\}/,
  "device pairing must send normalized public-only P-256 JWKs");


assert.match(chat, /async function persistPrivateArchiveEnvelopes\(envelopes\)[\s\S]*?\/api\/chat\/account-vault\/archive\/private/,
  "private archive envelopes must be persisted through the Account Vault API");
assert.match(chat, /async function persistGroupArchiveEnvelopes\(groupId,envelopes\)[\s\S]*?\/api\/chat\/account-vault\/archive\/groups\//,
  "group archive envelopes must be persisted through the Account Vault API");
assert.match(chat, /let me=null[\s\S]*?conversationSwitchToken=0/,
  "conversation switches must have a generation token");
assert.match(chat, /const switchToken=conversationSwitchToken[\s\S]*?active\?\.id!==contact\.id/,
  "stale private conversation requests must not overwrite the newly selected conversation");
assert.match(chat, /const tasks=rows\.map\(async row=>[\s\S]*?await Promise\.all\(tasks\)/,
  "message decryption should run concurrently instead of serially");

console.log("Messenger window and presence initialization regression tests passed.");
