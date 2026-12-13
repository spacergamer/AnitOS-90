const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const auth = fs.readFileSync(path.join(root, "auth.js"), "utf8");
const migration = fs.readFileSync(path.join(root, "migrations/20261211_community_interactions.sql"), "utf8");
const pollMigration = fs.readFileSync(path.join(root, "migrations/20261212_community_polls_as_posts.sql"), "utf8");
const social = fs.readFileSync(path.join(root, "public/community-social.js"), "utf8");
const home = fs.readFileSync(path.join(root, "public/home.html"), "utf8");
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
assert.ok(auth.includes("ON CONFLICT(poll_id,user_id) DO NOTHING RETURNING poll_id"), "poll votes must be immutable after the first vote");
assert.ok(auth.includes("postType===\"poll\""), "polls must be created through the post API");
assert.ok(auth.includes("LEFT JOIN anitos_community_polls cp ON cp.post_id=p.id"), "poll data must be attached to feed posts");
assert.ok(auth.includes("question_image"), "poll question images must be returned to the feed");
assert.ok(auth.includes("Agora, crie enquetes como publicações no Fórum da comunidade"), "legacy standalone poll creation must be retired");
assert.ok(auth.includes("INSERT INTO anitos_community_testimonials(id,community_id,author_id,content) VALUES($1,$2,$3,$4) RETURNING id,content,created_at"), "each community testimonial must be inserted as a separate record");
assert.ok(!auth.includes("ON CONFLICT(community_id,author_id) DO UPDATE"), "a new testimonial must not overwrite the author's previous testimonial");
assert.ok(social.includes("/polls/"), "community poll cards must use the community voting endpoint");
assert.match(ui, /\/events/);
assert.match(ui, /\/testimonials/);
assert.ok(ui.includes("saoPauloDateTimeToIso(when.value)"), "event form must convert Brasília wall-clock time explicitly");
assert.ok(ui.includes('timeZone:"America/Sao_Paulo"'), "event dates must display in Brasília timezone");
assert.ok(social.includes("new Date(end.value).toISOString()"), "poll deadlines must preserve the browser local time zone");
assert.ok(page.includes("community-refresh.css"));
assert.ok(page.includes("community-features.js"));
assert.ok(!page.includes('id="communityPollsPanel"'), "the standalone polls panel must be removed");
assert.ok(!page.includes('data-community-anchor="polls"'), "polls must not remain in the community panel menu");
assert.ok(social.includes('postType:"poll"'), "the community composer must expose polls as a post type");
assert.ok(social.includes("renderCommunityPoll"), "community forum must render poll cards");
assert.ok(social.includes("function communityPollDateLabel(value)"), "poll deadline formatter must be defined in the social script scope");
assert.ok(social.includes("communityPollDateLabel(poll.ends_at)"), "poll deadline rendering must use its local formatter");
assert.ok(!social.includes("dateLabel(poll.ends_at)"), "poll rendering must not reference the out-of-scope event formatter");
assert.ok(home.includes("renderHomePoll"), "the main feed must render poll cards");
assert.ok(social.includes('typeof raw==="string"?{text:raw,image:null}:raw'), "legacy string options must remain readable in the forum");
assert.ok(home.includes('typeof raw==="string"?{text:raw,image:null}:raw'), "legacy string options must remain readable in the home feed");
assert.ok(!pollMigration.includes("DELETE FROM anitos_community_poll_votes"), "legacy votes must be preserved during conversion");

assert.ok(pollMigration.includes("ADD COLUMN IF NOT EXISTS post_id text"));
assert.ok(pollMigration.includes("ADD COLUMN IF NOT EXISTS question_image text"));
assert.ok(pollMigration.includes("UPDATE anitos_community_polls p"));
assert.ok(pollMigration.includes("'community-poll-' || p.id"), "legacy polls must be backfilled as posts without recreating or deleting votes");

assert.ok(css.includes("@media(max-width:650px)"));
console.log("Community interactions wiring tests passed.");
