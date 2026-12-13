const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const auth = fs.readFileSync("auth.js", "utf8");
const feature = fs.readFileSync("public/community-features.js", "utf8");

assert.match(auth, /ORDER BY e\.starts_at ASC LIMIT 100/, "events must be listed chronologically");
assert.match(auth, /AS going_count/);
assert.match(auth, /AS interested_count/);
assert.match(auth, /creator_id=\$3 OR \$4::boolean/, "only the creator or community owner can delete an event");
assert.match(auth, /\["going","interested","not_going"\]/, "both RSVP choices must remain supported");
assert.match(auth, /ON CONFLICT\(event_id,user_id\) DO UPDATE SET status=EXCLUDED\.status/, "RSVP changes must preserve the existing attendee record");
assert.match(auth, /hasExplicitTimeZone/, "the API must reject timestamps without an explicit timezone");
assert.match(feature, /function saoPauloDateTimeToIso/);
assert.match(feature, /timeZone:"America\/Sao_Paulo"/);
assert.match(feature, /Criar evento/);
assert.match(feature, /Local ou plataforma/);
assert.match(feature, /Tenho interesse/);
assert.match(feature, /Excluir evento/);

const helperStart = feature.indexOf("function saoPauloDateTimeToIso(");
const helperEnd = feature.indexOf("\n  function dateLabel", helperStart);
assert.ok(helperStart >= 0 && helperEnd > helperStart, "São Paulo time conversion helper must exist");
const helperSource = feature.slice(helperStart, helperEnd);
const convert = vm.runInNewContext(helperSource + "\nsaoPauloDateTimeToIso", {Intl, Date});
assert.equal(convert("2026-12-12T19:30"), "2026-12-12T22:30:00.000Z", "19:30 in Brasília must be stored as 22:30 UTC");
assert.equal(convert("2026-06-01T08:15"), "2026-06-01T11:15:00.000Z", "Brazilian standard time must remain UTC-3");
assert.throws(() => convert("not-a-date"), /data e horário válidos/);

console.log("Community events, RSVP permissions, and Brasília timezone tests passed.");

const eventsStart = feature.indexOf("async function loadEvents(");
const eventsEnd = feature.indexOf("\n  async function loadTestimonials", eventsStart);
assert.ok(eventsStart >= 0 && eventsEnd > eventsStart, "loadEvents function must exist");
const eventsSource = feature.slice(eventsStart, eventsEnd);
assert.match(eventsSource, /const dateLabel=value=>/, "event list must own its date formatter locally");
assert.match(eventsSource, /dateLabel\(item\.starts_at\)/, "event cards must use their local date formatter");
const communityHtml = fs.readFileSync("public/community.html", "utf8");
assert.match(communityHtml, /community-features\.js\?v=20261213-date-label-scope/, "community features script must be cache-busted after the fix");
console.log("Community event date-label scope and cache refresh tests passed.");
