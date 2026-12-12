const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const auth = fs.readFileSync(path.join(root, "auth.js"), "utf8");
const migration = fs.readFileSync(path.join(root, "migrations/20261211_community_interactions.sql"), "utf8");
const page = fs.readFileSync(path.join(root, "public/community.html"), "utf8");
const ui = fs.readFileSync(path.join(root, "public/community-features.js"), "utf8");
const css = fs.readFileSync(path.join(root, "public/community-refresh.css"), "utf8");

for (const route of [
  "/api/communities/:id/polls",
  "/api/communities/:id/polls/:pollId/vote",
  "/api/communities/:id/events",
  "/api/communities/:id/events/:eventId/rsvp",
  "/api/communities/:id/testimonials"
]) assert.ok(auth.includes(route), "missing community feature route: " + route);

for (const table of [
  "anitos_community_polls",
  "anitos_community_poll_votes",
  "anitos_community_events",
  "anitos_community_event_attendees",
  "anitos_community_testimonials"
]) assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS " + table), "missing table: " + table);

assert.match(auth, /async function requireCommunityMember/);
assert.match(auth, /Participe da comunidade para usar esta função/);
assert.ok(auth.includes("ON CONFLICT(poll_id,user_id) DO UPDATE"));
assert.ok(auth.includes("ON CONFLICT(community_id,author_id) DO UPDATE"));
assert.match(ui, /\/polls/);
assert.match(ui, /\/events/);
assert.match(ui, /\/testimonials/);
assert.ok(ui.includes("new Date(when.value).toISOString()"));
assert.ok(ui.includes("poll.my_vote!==null&&poll.my_vote!==undefined"), "an uncast poll must not visually preselect its first option");
assert.ok(ui.includes("new Date(end.value).toISOString()"), "poll deadlines must preserve the browser local time zone");
assert.ok(page.includes("community-refresh.css"));
assert.ok(page.includes("community-features.js"));
assert.ok(css.includes("@media(max-width:650px)"));
console.log("Community interactions wiring tests passed.");
