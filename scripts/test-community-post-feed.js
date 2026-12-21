const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8");
const social = read("public/community-social.js");
const home = read("public/home.html");
const auth = read("auth.js");
const navigation = read("public/community-profile-navigation.js");

assert.match(social, /function installForum\(\)/, "community forum installer must exist");
assert.match(social, /\$\("communityForumPanel"\)/, "forum must mount inside its dedicated panel");
assert.match(social, /content\.append\(heading,composer,list\)/, "forum must mount its heading, composer and post list without an intro paragraph");
assert.doesNotMatch(social, /Compartilhe novidades, ideias e conversas com os participantes/, "forum intro copy must remain removed");
assert.match(social, /Participe da comunidade para publicar\./, "non-members must receive a concise participation notice");
assert.match(social, /api\("\/api\/posts\?community_id="/, "community forum must request posts scoped to its community");
assert.match(social, /communityId:id/, "new community posts must retain their community association");
assert.match(social, /openPostEditor\(post\)/, "existing post editor must support editing");
assert.match(social, /\/api\/posts\/.*\/replies/, "community post replies must remain connected to the replies API");
assert.match(social, /reply\.textContent="Responder"/, "community posts must use the site's standard Responder action");
assert.match(social, /react\.textContent="Reagir"/, "community posts must use the site's standard Reagir action");
assert.match(social, /reactionBar\.className="post-reaction-bar"/, "community posts must reuse Home reaction summary styling");
assert.match(social, /picker\.className="post-reaction-picker"/, "community posts must reuse Home reaction picker styling");
assert.doesNotMatch(social, /button\("Curtir"/, "community posts must not expose a separate Like action");
assert.doesNotMatch(social, /button\("Respostas \("/, "community posts must not replace the standard reply action with a Respostas counter");
assert.match(social, /const canPost=!!\(community\.is_member\|\|community\.is_owner\)/, "only members and owners may see the community composer");
assert.match(social, /if\(composer&&!canPost\)composer\.hidden=true/, "non-members must not receive the community composer");

assert.match(navigation, /viewPanels\.forEach\(panel=>\{panel\.hidden=panel\.id!==targetId;\}\)/, "forum must remain part of the one-panel navigation system");
assert.match(home, /if\(post\.community_id&&post\.community_name\)/, "home feed must identify community-originated posts");
assert.match(home, /community\.href="\/community\/".*post\.community_id/, "community attribution must link to the originating community");
assert.match(home, /community\.textContent="em "\+post\.community_name/, "community attribution must display the community name");

const feedRoute = auth.slice(auth.indexOf('app.get("/api/posts"'), auth.indexOf('app.post("/api/posts"'));
assert.match(feedRoute, /\(\$2::text IS NULL\)/, "general feed must explicitly type the nullable community parameter to avoid PostgreSQL parameter inference failure");
assert.match(feedRoute, /c\.name AS community_name,c\.visibility AS community_visibility/, "feed API must return community attribution metadata");
const profilePostsRoute=auth.slice(auth.indexOf('app.get("/api/public-profile/:username/posts"'),auth.indexOf('app.get("/api/posts"'));
assert.match(profilePostsRoute,/AS can_delete/,"public profile posts must expose DEV and community moderator delete permissions");
assert.match(feedRoute, /p\.visibility='public' OR p\.user_id=\$1/, "feed must retain public-post visibility and the author's own posts");
assert.match(feedRoute, /p\.community_id IS NULL OR c\.visibility='public' OR c\.owner_id=\$1 OR EXISTS\(SELECT 1 FROM anitos_community_members/, "general feed must include public communities and restrict private/secret communities to their owner or members");
assert.match(feedRoute, /c\.visibility='public' OR c\.owner_id=\$2 OR EXISTS\(SELECT 1 FROM anitos_community_members/, "community-scoped feed must enforce the same community access boundary");

console.log("Community forum and home-feed regression tests passed.");
