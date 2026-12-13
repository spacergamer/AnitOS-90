const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const auth = fs.readFileSync(path.join(root, "auth.js"), "utf8");
const ui = fs.readFileSync(path.join(root, "public/community-features.js"), "utf8");
const css = fs.readFileSync(path.join(root, "public/community-refresh.css"), "utf8");
const migration = fs.readFileSync(path.join(root, "migrations/20261213_community_testimonials_multiple.sql"), "utf8");
const profile = fs.readFileSync(path.join(root, "public/profiles.html"), "utf8");

assert.match(auth, /app\.get\("\/api\/communities\/:id\/testimonials"/);
assert.match(auth, /app\.post\("\/api\/communities\/:id\/testimonials"/);
assert.match(auth, /app\.delete\("\/api\/communities\/:id\/testimonials\/:testimonialId"/);
assert.match(auth, /ORDER BY t\.created_at DESC LIMIT 100/, "testimonials must remain newest-first");
assert.match(auth, /u\.profile_photo_url/);
assert.match(auth, /\(t\.author_id=\$2\) AS is_author/);
assert.match(auth, /\$3::boolean AS is_owner/);
assert.match(auth, /INSERT INTO anitos_community_testimonials\(id,community_id,author_id,content\) VALUES\(\$1,\$2,\$3,\$4\) RETURNING/);
assert.doesNotMatch(auth, /ON CONFLICT\(community_id,author_id\) DO UPDATE/, "posting again must not overwrite an earlier testimonial");

assert.match(ui, /community-feature-testimonial-avatar/);
assert.match(ui, /profile_photo_url/);
assert.match(ui, /author\.href="\/profiles\/"\+encodeURIComponent\(item\.username\)/);
assert.match(ui, /testimonialDateLabel\(item\.created_at\)/);
assert.match(ui, /community-feature-testimonial-content/);
assert.match(ui, /item\.is_author\|\|item\.is_owner/);
assert.match(ui, /method:"DELETE"/);
assert.match(ui, /function testimonialAvatarFallback/);
assert.match(ui, /split\(\/\\s\+\/\)/);
assert.match(css, /community-feature-testimonial-avatar/);
assert.match(css, /community-feature-testimonial-author/);
assert.match(css, /community-feature-testimonial-content/);

assert.match(profile, /className="testimonial-avatar"/);
assert.match(profile, /author\.className="profile-link testimonial-author"/);
assert.match(profile, /className="testimonial-time"/);
assert.match(profile, /className="testimonial-content"/);
assert.match(migration, /DROP CONSTRAINT IF EXISTS anitos_community_testimonials_community_id_author_id_key/);
assert.doesNotMatch(migration, /DELETE FROM|TRUNCATE|DROP TABLE/i, "migration must preserve existing testimonials");
assert.match(migration, /CREATE INDEX IF NOT EXISTS anitos_community_testimonials_created_idx/);

console.log("Community testimonials alignment and multiple-author testimonials tests passed.");
