const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "../public/community.html"), "utf8");
const navigation = fs.readFileSync(path.join(__dirname, "../public/community-profile-navigation.js"), "utf8");

for (const id of [
  "communityProfilePanel",
  "communityProfileImage",
  "detailTitle",
  "detailDescription",
  "detailActions",
  "shareCommunity",
  "inviteCommunityFriends",
  "reportCommunityAbuse",
  "communityForumPanel",
  "communityPollsPanel",
  "communityEventsPanel",
  "communityMembersPanel",
  "detailMembers",
  "detailRequestsPanel"
]) {
  assert.match(html, new RegExp('id="' + id + '"'), "missing community profile element: " + id);
}

for (const view of ["forum", "polls", "events", "members"]) {
  assert.match(html, new RegExp('data-community-view="' + view + '"'), "missing navigation item: " + view);
  assert.match(html, new RegExp('data-community-panel="' + view + '"'), "missing content panel: " + view);
}

assert.match(html, /community-detail-layout/);
assert.match(html, /community-profile-navigation\.js/);
assert.match(navigation, /showView\("forum"\)/);
assert.match(navigation, /inviteCommunityFriends/);
assert.match(navigation, /reportCommunityAbuse/);
console.log("Community profile layout tests passed.");
