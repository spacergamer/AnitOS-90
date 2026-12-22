const crypto = require("node:crypto");
const {stableJson,verifyDeviceSignature} = require("./lib/anitope-device-crypto");
const {MAX_RECOVERY_EPOCHS,isDeviceEnvelope,isRecoveryWrap,isP256PublicJwk,verifyVaultSignature,vaultMutationDocument} = require("./lib/anitope-account-vault");
const sanitizeHtml = require("sanitize-html");
const {promisify} = require("node:util");
const {createSecurityAuditor} = require("./security-audit");
const {protectApiRequest} = require("./http-security");
const {registerTabletopRoutes} = require("./tabletop-routes");
const {registerTabletopInteractionRoutes} = require("./tabletop-interaction-routes");
const {registerTabletopAudioRoutes} = require("./tabletop-audio-routes");

const scrypt = promisify(crypto.scrypt);
const COOKIE = "anitos_session";
const SESSION_DAYS = 30;
const fallbackRateBuckets = new Map();
let rateLimitCleanupCounter = 0;

function sendError(res, status, message) {
  return res.status(status).json({error: message});
}

function readCookie(req, key) {
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === key) {
      try { return decodeURIComponent(part.slice(index + 1).trim()); } catch { return ""; }
    }
  }
  return "";
}

function setSessionCookie(res, token) {
  const secure = (process.env.NODE_ENV === "production" || process.env.RENDER === "true") ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}; Priority=High${secure}`);
}

function clearSessionCookie(res) {
  const secure = (process.env.NODE_ENV === "production" || process.env.RENDER === "true") ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Priority=High${secure}`);
}

function rateKeyHash(value) {
  const secret=process.env.ANITOS_RATE_LIMIT_SECRET||process.env.DATABASE_URL||"anitos-rate-limit-fallback";
  return crypto.createHmac("sha256",secret).update(String(value)).digest("hex");
}

async function consumeRateLimit(db, key, limit, windowMs) {
  const hashedKey = rateKeyHash(key);
  if (db) {
    try {
      const result = await db.query(
        `INSERT INTO anitos_rate_limits(key_hash,window_started_at,request_count,updated_at)
         VALUES($1,now(),1,now())
         ON CONFLICT(key_hash) DO UPDATE SET
           request_count=CASE
             WHEN anitos_rate_limits.window_started_at <= now()-($2::double precision * interval '1 millisecond') THEN 1
             ELSE anitos_rate_limits.request_count+1
           END,
           window_started_at=CASE
             WHEN anitos_rate_limits.window_started_at <= now()-($2::double precision * interval '1 millisecond') THEN now()
             ELSE anitos_rate_limits.window_started_at
           END,
           updated_at=now()
         RETURNING request_count`,
        [hashedKey, windowMs]
      );
      const count = Number(result.rows[0]?.request_count || 1);
      if (++rateLimitCleanupCounter % 500 === 0) {
        db.query("DELETE FROM anitos_rate_limits WHERE updated_at < now()-interval '2 days'").catch(() => {});
      }
      return count <= limit;
    } catch (error) {
      // Lightweight test doubles do not implement the shared PostgreSQL limiter.
      if (!/^Unexpected (?:database |pool |client )?query/.test(String(error?.message || ""))) throw error;
    }
  }

  const now = Date.now();
  let bucket = fallbackRateBuckets.get(hashedKey);
  if (!bucket || now - bucket.startedAt >= windowMs) {
    bucket = {startedAt: now, count: 0};
    fallbackRateBuckets.set(hashedKey, bucket);
  }
  if (bucket.count >= limit) return false;
  bucket.count++;
  if (fallbackRateBuckets.size > 10000) {
    for (const [entry, value] of fallbackRateBuckets) {
      if (now - value.startedAt >= windowMs) fallbackRateBuckets.delete(entry);
    }
  }
  return true;
}

function limitAuthAttempts(db, options = {}) {
  const ipLimit = options.ipLimit || 10;
  const userLimit = options.userLimit || 5;
  const windowMs = options.windowMs || 15 * 60 * 1000;
  return async (req, res, next) => {
    const ip = String(req.ip || req.socket?.remoteAddress || "unknown");
    const route = String(req.path || "unknown");
    const username = String(req.body?.username || "").trim().replace(/^@/, "").toLowerCase();
    try {
      const ipAllowed = await consumeRateLimit(db, "auth:ip:" + ip + ":" + route, ipLimit, windowMs);
      const userAllowed = !username || await consumeRateLimit(db, "auth:user:" + username + ":" + route, userLimit, windowMs);
      if (!ipAllowed || !userAllowed) {
        const audit = req.app?.locals?.securityAudit;
        if (typeof audit === "function") void audit(req, "security.rate_limit", "blocked", {reason:"auth_attempt_limit",identity:username});
        return sendError(res, 429, "Muitas tentativas. Aguarde antes de tentar novamente.");
      }
      next();
    } catch (error) {
      console.error("[security] Rate limiter indisponível:", error.message);
      return sendError(res, 503, "Proteção temporariamente indisponível. Tente novamente mais tarde.");
    }
  };
}

function limitApiRequests(db) {
  return async (req, res, next) => {
    const ip = String(req.ip || req.socket?.remoteAddress || "unknown");
    const normalizedRoute = String(req.path || "/").replace(/\/[a-f0-9-]{16,}(?=\/|$)/gi, "/:id").replace(/\/[A-Za-z0-9_-]{24,}(?=\/|$)/g, "/:key");
    try {
      const globalAllowed = await consumeRateLimit(db, "api:global:" + ip, 120, 60_000);
      const routeAllowed = await consumeRateLimit(db, "api:route:" + ip + ":" + req.method + ":" + normalizedRoute, 60, 60_000);
      if (!globalAllowed || !routeAllowed) {
        const audit = req.app?.locals?.securityAudit;
        if (typeof audit === "function") void audit(req, "security.rate_limit", "blocked", {reason:"api_request_limit"});
        return sendError(res, 429, "Muitas requisições. Aguarde um minuto e tente novamente.");
      }
      next();
    } catch (error) {
      console.error("[security] Rate limiter indisponível:", error.message);
      return sendError(res, 503, "Proteção temporariamente indisponível. Tente novamente mais tarde.");
    }
  };
}

function limitPostCreation(db) {
  return async (req, res, next) => {
    const ip = String(req.ip || req.socket?.remoteAddress || "unknown");
    try {
      const userAllowed = await consumeRateLimit(db, "posts:user:" + req.user.id, 5, 10 * 60_000);
      const ipAllowed = await consumeRateLimit(db, "posts:ip:" + ip, 10, 10 * 60_000);
      if (!userAllowed || !ipAllowed) return sendError(res, 429, "Você publicou muitas vezes em pouco tempo. Aguarde alguns minutos.");
      next();
    } catch (error) {
      console.error("[security] Rate limiter de publicações indisponível:", error.message);
      return sendError(res, 503, "A publicação está temporariamente indisponível. Tente novamente.");
    }
  };
}

function tokenHash(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function safeUser(row) {
  const displayName=(row.display_name&&row.display_name.trim())||row.employee_name||row.username||"Usuário";
  const profileDetails=row.profile_details&&typeof row.profile_details==="object"&&!Array.isArray(row.profile_details)?{...row.profile_details}:{};
  if(typeof profileDetails.biography==="string")profileDetails.biography=sanitizeProfileBiography(profileDetails.biography);
  const customFields=Array.isArray(row.profile_fields)?row.profile_fields.slice(0,40).map(field=>({label:String(field?.label||"").trim().slice(0,40),value:String(field?.value||"").trim().slice(0,120)})).filter(field=>field.label&&field.value):[];
  return {id:row.id,employeeName:row.employee_name||displayName,displayName,shortName:displayName.trim().split(/\s+/)[0]||"Usuário",username:row.username||null,userTag:row.username||null,publicCode:row.public_code||null,profilePhoto:row.profile_photo_url||null,profileBanner:row.profile_banner_url||null,bio:row.bio||"",customFields,profileDetails,motivation:row.motivation||"",profileComplete:row.profile_complete!==false,credentialsReady:Boolean(row.username&&row.recovery_salt&&row.recovery_hash&&row.recovery_code_salt&&row.recovery_code_hash),role:row.role,createdAt:row.created_at||null,premium:Boolean(row.is_premium),dev:Boolean(row.is_dev)};
}
function normalizeAnswer(value) {
  return String(value || "").normalize("NFKC").trim().toLocaleLowerCase("pt-BR").replace(/\s+/g, " ").slice(0, 100);
}
async function applyLegacyAuthSchema(db) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS anitos_users (
      id text PRIMARY KEY,
      display_name text NOT NULL,
      role text NOT NULL CHECK (role IN ('master','player')),
      password_salt text NOT NULL,
      password_hash text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS is_premium boolean NOT NULL DEFAULT false;
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS is_dev boolean NOT NULL DEFAULT false;
    -- Email is no longer an account identifier or a required account field.
    ALTER TABLE anitos_users DROP COLUMN IF EXISTS email;
    ALTER TABLE anitos_users DROP COLUMN IF EXISTS email_verified;
    ALTER TABLE anitos_users DROP COLUMN IF EXISTS legacy_login_enabled;
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS employee_name text;
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS profile_photo_url text;
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS profile_banner_url text;
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS profile_fields jsonb NOT NULL DEFAULT '[]'::jsonb;
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS profile_details jsonb NOT NULL DEFAULT '{}'::jsonb;
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS bio text NOT NULL DEFAULT '';
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS motivation text NOT NULL DEFAULT '';
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS profile_complete boolean NOT NULL DEFAULT true;
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS username text;
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS public_code text;
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS recovery_salt text;
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS recovery_hash text;
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS recovery_code_salt text;
    ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS recovery_code_hash text;
    UPDATE anitos_users SET username=lower(left(regexp_replace(coalesce(nullif(trim(username),''),nullif(trim(display_name),''),'user_'||substr(id,1,6)),'[^A-Za-z0-9_.-]+','_','g'),32)) WHERE username IS NULL OR trim(username)='';
    UPDATE anitos_users SET username=lower(left(regexp_replace(trim(username),'[^A-Za-z0-9_.-]+','_','g'),32));
    UPDATE anitos_users SET username='user_'||substr(id,1,8) WHERE length(username)<2;
    WITH duplicates AS (SELECT id,row_number() OVER(PARTITION BY lower(username) ORDER BY created_at,id) AS duplicate_rank FROM anitos_users WHERE username IS NOT NULL)
    UPDATE anitos_users u SET username=left(u.username,23)||'_'||substr(u.id,1,8) FROM duplicates d WHERE u.id=d.id AND d.duplicate_rank>1;
    UPDATE anitos_users SET public_code=lpad(floor(random()*10000)::int::text,4,'0') WHERE public_code IS NULL OR public_code !~ '^\d{4}$';
    DO $$
    DECLARE
      user_record RECORD;
      candidate_code text;
    BEGIN
      FOR user_record IN
        SELECT id
        FROM (
          SELECT id, public_code,
                 row_number() OVER (PARTITION BY public_code ORDER BY created_at,id) AS code_rank
          FROM anitos_users
        ) ranked
        WHERE public_code IS NULL OR public_code !~ '^[0-9]{4}$' OR code_rank > 1
      LOOP
        LOOP
          candidate_code := lpad(floor(random()*10000)::int::text,4,'0');
          EXIT WHEN NOT EXISTS (
            SELECT 1 FROM anitos_users
            WHERE public_code = candidate_code AND id <> user_record.id
          );
        END LOOP;
        UPDATE anitos_users SET public_code=candidate_code WHERE id=user_record.id;
      END LOOP;
    END $$;
    CREATE UNIQUE INDEX IF NOT EXISTS anitos_users_public_code_unique_idx ON anitos_users(public_code);
    DROP INDEX IF EXISTS anitos_users_username_code_idx;
    CREATE UNIQUE INDEX IF NOT EXISTS anitos_users_username_unique_idx ON anitos_users(lower(username));
    CREATE TABLE IF NOT EXISTS anitos_sessions (
      token_hash text PRIMARY KEY,
      user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
      expires_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS anitos_daily_phrases (
      user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
      phrase_date date NOT NULL,
      phrase_index integer NOT NULL CHECK (phrase_index >= 0),
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, phrase_date)
    );
    CREATE INDEX IF NOT EXISTS anitos_sessions_user_idx ON anitos_sessions(user_id);
    CREATE TABLE IF NOT EXISTS anitos_campaigns (
      id text PRIMARY KEY,
      owner_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
      title text NOT NULL,
      join_code text NOT NULL UNIQUE,
      data jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    UPDATE anitos_users SET display_name=coalesce(nullif(trim(display_name),''),employee_name,username)
      WHERE display_name IS NULL OR trim(display_name)='';
    DROP INDEX IF EXISTS anitos_users_display_name_lower_idx;
    ALTER TABLE anitos_campaigns ADD COLUMN IF NOT EXISTS join_password_salt text;
    ALTER TABLE anitos_campaigns ADD COLUMN IF NOT EXISTS join_password_hash text;
    CREATE TABLE IF NOT EXISTS anitos_campaign_members (
      campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
      user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
      joined_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (campaign_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS anitos_characters (
      id text PRIMARY KEY,
      campaign_id text NOT NULL REFERENCES anitos_campaigns(id) ON DELETE CASCADE,
      owner_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
      assigned_player_id text REFERENCES anitos_users(id) ON DELETE SET NULL,
      name text NOT NULL,
      data jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS anitos_characters_campaign_idx ON anitos_characters(campaign_id);
    CREATE INDEX IF NOT EXISTS anitos_characters_assigned_idx ON anitos_characters(assigned_player_id);
    ALTER TABLE anitos_characters ADD COLUMN IF NOT EXISTS source_key text;
    ALTER TABLE anitos_characters ADD COLUMN IF NOT EXISTS source_chapter_id text;
    CREATE UNIQUE INDEX IF NOT EXISTS anitos_characters_source_chapter_key_idx
      ON anitos_characters(campaign_id, source_chapter_id, source_key)
      WHERE source_key IS NOT NULL AND source_chapter_id IS NOT NULL;
    -- A campaign may assign at most one character to each player. Keep the most recently updated
    -- assignment if legacy data already contains duplicates, then enforce the rule in PostgreSQL.
    WITH ranked_assignments AS (
      SELECT id, row_number() OVER (
        PARTITION BY campaign_id, assigned_player_id
        ORDER BY updated_at DESC, created_at DESC, id
      ) AS assignment_rank
      FROM anitos_characters
      WHERE assigned_player_id IS NOT NULL
    )
    UPDATE anitos_characters ch
      SET assigned_player_id=NULL, updated_at=now()
      FROM ranked_assignments ranked
      WHERE ch.id=ranked.id AND ranked.assignment_rank>1;
    CREATE UNIQUE INDEX IF NOT EXISTS anitos_characters_one_player_per_campaign_idx
      ON anitos_characters(campaign_id, assigned_player_id)
      WHERE assigned_player_id IS NOT NULL;
    CREATE TABLE IF NOT EXISTS anitos_posts (
      id text PRIMARY KEY,
      user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
      content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 2000),
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS anitos_posts_created_idx ON anitos_posts(created_at DESC);
    ALTER TABLE anitos_posts ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'public';
    ALTER TABLE anitos_posts ADD COLUMN IF NOT EXISTS edited_at timestamptz;
    ALTER TABLE anitos_posts DROP CONSTRAINT IF EXISTS anitos_posts_content_check;
    ALTER TABLE anitos_posts DROP CONSTRAINT IF EXISTS anitos_posts_content_length_check;
    ALTER TABLE anitos_posts ADD CONSTRAINT anitos_posts_content_length_check CHECK (char_length(content) BETWEEN 1 AND 1600000);
    CREATE TABLE IF NOT EXISTS anitos_post_replies (
      id text PRIMARY KEY,
      post_id text NOT NULL REFERENCES anitos_posts(id) ON DELETE CASCADE,
      user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
      content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 1000),
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS anitos_post_replies_created_idx ON anitos_post_replies(post_id,created_at);
    CREATE TABLE IF NOT EXISTS anitos_post_reactions (
      post_id text NOT NULL REFERENCES anitos_posts(id) ON DELETE CASCADE,
      user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
      reaction text NOT NULL DEFAULT 'like',
      created_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY(post_id,user_id)
    );
  `);
}

async function initializeAuthSchema(db) {
  await db.query("CREATE TABLE IF NOT EXISTS anitos_schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const legacy=await db.query("SELECT 1 FROM anitos_schema_migrations WHERE version=$1",["0001_legacy_schema"]);
  if(!legacy.rows.length){
    await applyLegacyAuthSchema(db);
    await db.query("INSERT INTO anitos_schema_migrations(version) VALUES($1) ON CONFLICT DO NOTHING",["0001_legacy_schema"]);
  }
  await db.query(`CREATE TABLE IF NOT EXISTS anitos_chat_user_read_state(
    user_id text PRIMARY KEY REFERENCES anitos_users(id) ON DELETE CASCADE,
    last_read_at timestamptz NOT NULL DEFAULT now()
  )`);
  // Board character identity is scoped to a chapter. Keep legacy rows with a NULL
  // source_chapter_id so their existing assignments can be adopted on the next sync.
  await db.query("ALTER TABLE anitos_characters ADD COLUMN IF NOT EXISTS source_key text");
  await db.query("ALTER TABLE anitos_characters ADD COLUMN IF NOT EXISTS source_chapter_id text");
  await db.query("DROP INDEX IF EXISTS anitos_characters_source_key_idx");
  await db.query(`CREATE UNIQUE INDEX IF NOT EXISTS anitos_characters_source_chapter_key_idx
    ON anitos_characters(campaign_id, source_chapter_id, source_key)
    WHERE source_key IS NOT NULL AND source_chapter_id IS NOT NULL`);
  await db.query("ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS recovery_code_expires_at timestamptz");
  await db.query("ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS moderation_status text NOT NULL DEFAULT 'active'");
  await db.query("ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS account_status text NOT NULL DEFAULT 'active'");
  await db.query("ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS deactivated_at timestamptz");
  await db.query("ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS suspended_until timestamptz");
  await db.query("ALTER TABLE anitos_users ADD COLUMN IF NOT EXISTS moderation_reason text");
  await db.query(`CREATE TABLE IF NOT EXISTS anitos_reports(
    id text PRIMARY KEY, reporter_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
    target_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
    reason text NOT NULL CHECK(char_length(reason) BETWEEN 3 AND 80),
    details text NOT NULL DEFAULT '' CHECK(char_length(details)<=1500),
    status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','resolved')),
    resolution text, review_note text, reviewed_by text REFERENCES anitos_users(id) ON DELETE SET NULL,
    reviewed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), CHECK(reporter_id<>target_id)
  )`);
  await db.query("CREATE INDEX IF NOT EXISTS anitos_reports_status_created_idx ON anitos_reports(status,created_at DESC)");
  await db.query("ALTER TABLE anitos_reports ADD COLUMN IF NOT EXISTS mail_read_at timestamptz");
  await db.query(`CREATE TABLE IF NOT EXISTS anitos_user_notices(
    id text PRIMARY KEY, user_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
    title text NOT NULL, content text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
  )`);
  await db.query("ALTER TABLE anitos_user_notices ADD COLUMN IF NOT EXISTS notice_type text NOT NULL DEFAULT 'general'");
  await db.query("ALTER TABLE anitos_user_notices ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb");
  await db.query("ALTER TABLE anitos_user_notices ADD COLUMN IF NOT EXISTS popup_dismissed_at timestamptz");
  await db.query("CREATE INDEX IF NOT EXISTS anitos_user_notices_user_created_idx ON anitos_user_notices(user_id,created_at DESC)");

  await db.query(`CREATE TABLE IF NOT EXISTS anitos_moderation_actions(
    id text PRIMARY KEY, report_id text REFERENCES anitos_reports(id) ON DELETE SET NULL,
    target_id text NOT NULL REFERENCES anitos_users(id) ON DELETE CASCADE,
    actor_id text NOT NULL REFERENCES anitos_users(id) ON DELETE RESTRICT,
    action text NOT NULL CHECK(action IN ('ban','suspend','warn','dismiss')),
    reason text NOT NULL DEFAULT '', suspended_until timestamptz, created_at timestamptz NOT NULL DEFAULT now()
  )`);

  await db.query("UPDATE anitos_users SET recovery_code_expires_at=now()+interval '365 days' WHERE recovery_code_hash IS NOT NULL AND recovery_code_expires_at IS NULL");
  await db.query(`CREATE TABLE IF NOT EXISTS anitos_rate_limits(
    key_hash text PRIMARY KEY,
    window_started_at timestamptz NOT NULL,
    request_count integer NOT NULL CHECK(request_count >= 0),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`);
  await db.query("CREATE TABLE IF NOT EXISTS anitos_security_events(id bigserial PRIMARY KEY,event_type text NOT NULL,outcome text NOT NULL CHECK(outcome IN ('success','failure','blocked','error')),ip_hash text,identity_hash text,route text NOT NULL DEFAULT '',metadata jsonb NOT NULL DEFAULT '{}'::jsonb,created_at timestamptz NOT NULL DEFAULT now())");
  await db.query("CREATE INDEX IF NOT EXISTS anitos_security_events_created_idx ON anitos_security_events(created_at DESC)");
  await db.query("CREATE INDEX IF NOT EXISTS anitos_security_events_type_created_idx ON anitos_security_events(event_type,created_at DESC)");
  await db.query("DELETE FROM anitos_security_events WHERE created_at < now()-interval '90 days'");
  const fs=require("node:fs"),path=require("node:path"),dir=path.join(__dirname,"migrations");
  if(!fs.existsSync(dir))return;
  for(const file of fs.readdirSync(dir).filter(name=>/^\d+_.+\.sql$/.test(name)).sort()){
    const version=file.replace(/\.sql$/,""),done=await db.query("SELECT 1 FROM anitos_schema_migrations WHERE version=$1",[version]);
    if(done.rows.length)continue;
    const sql=fs.readFileSync(path.join(dir,file),"utf8");
    const client=await db.connect();
    try{
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO anitos_schema_migrations(version) VALUES($1)",[version]);
      await client.query("COMMIT");
    }catch(error){await client.query("ROLLBACK");throw error;}
    finally{client.release();}
  }
}

function sanitizeProfileBiography(input) {
  return sanitizeHtml(typeof input==="string"?input.slice(0,1600000):"",{
    allowedTags:["p","div","br","strong","b","em","i","u","s","strike","ul","ol","li","blockquote","h1","h2","h3","h4","span","font","a","img","audio","source","iframe"],
    allowedAttributes:{a:["href","target","rel"],img:["src","alt","title","class"],audio:["src","controls","preload"],source:["src"],iframe:["src","title","width","height","allow","allowfullscreen","loading","sandbox"],div:["class","style"],p:["style"],span:["style"],font:["face","color"]},
    allowedClasses:{div:["post-media-align"],img:["anitope-emoji"]},
    allowedStyles:{"*":{"text-align":[/^left$/i,/^right$/i,/^center$/i,/^justify$/i],"font-family":[/^[a-z0-9 ,\x27"-]{1,80}$/i],"color":[/^#[0-9a-f]{3,8}$/i],"font-size":[/^\d{1,3}(px|pt|em|rem|%)$/i]}},
    allowedSchemes:["https","data"],allowedSchemesByTag:{img:["https","data"],audio:["https","data"],source:["https","data"],a:["https"]},
    allowedIframeHostnames:["www.youtube-nocookie.com"],
    transformTags:{a:sanitizeHtml.simpleTransform("a",{target:"_blank",rel:"noopener noreferrer"}),iframe:(tag,attrs)=>{const src=String(attrs.src||"");if(!/^https:\/\/www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11}(?:\?[^\s]*)?$/i.test(src))return {tagName:"span",attribs:{}};return {tagName:"iframe",attribs:{src,title:"Vídeo do YouTube",loading:"lazy",sandbox:"allow-scripts allow-same-origin allow-presentation",allow:"accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen",allowfullscreen:""}};}}
  });
}


function getPostVisibleText(html) {
  return String(html||"")
    .replace(/<br\s*\/?\s*>/gi," ")
    .replace(/<\/p\s*>|<\/div\s*>|<\/li\s*>|<\/blockquote\s*>/gi," ")
    .replace(/<[^>]*>/g," ")
    .replace(/&nbsp;|&#160;/gi," ")
    .replace(/&amp;/gi,"&")
    .replace(/&lt;/gi,"<")
    .replace(/&gt;/gi,">")
    .replace(/&quot;/gi,'"')
    .replace(/&#39;|&apos;/gi,"'")
    .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)))
    .replace(/\s+/g," ")
    .trim();
}

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function hasOnlyKeys(value, allowed) {
  return isPlainObject(value) && Object.keys(value).every(key => allowed.includes(key));
}

function validateJsonTree(value, options = {}) {
  const limits = {
    maxDepth: options.maxDepth ?? 24,
    maxNodes: options.maxNodes ?? 30000,
    maxArrayLength: options.maxArrayLength ?? 2000,
    maxObjectKeys: options.maxObjectKeys ?? 1000,
    maxStringLength: options.maxStringLength ?? 200000
  };
  let nodes = 0;
  function visit(current, depth) {
    if (++nodes > limits.maxNodes) throw new TypeError("O JSON contém dados demais.");
    if (depth > limits.maxDepth) throw new TypeError("O JSON excede a profundidade permitida.");
    if (typeof current === "string") {
      if (current.length > limits.maxStringLength) throw new TypeError("Um campo de texto excede o tamanho permitido.");
      return;
    }
    if (current === null || typeof current === "boolean" || typeof current === "number") return;
    if (Array.isArray(current)) {
      if (current.length > limits.maxArrayLength) throw new TypeError("Uma lista excede a quantidade permitida de itens.");
      for (const item of current) visit(item, depth + 1);
      return;
    }
    if (!isPlainObject(current)) throw new TypeError("O JSON contém uma estrutura inválida.");
    const keys = Object.keys(current);
    if (keys.length > limits.maxObjectKeys) throw new TypeError("Um objeto contém propriedades demais.");
    for (const key of keys) {
      if (key === "__proto__" || key === "prototype" || key === "constructor") throw new TypeError("O JSON contém uma propriedade não permitida.");
      visit(current[key], depth + 1);
    }
  }
  visit(value, 0);
  return true;
}

function validateCampaignData(data) {
  if (!isPlainObject(data)) throw new TypeError("Os dados da campanha devem ser um objeto JSON.");
  validateJsonTree(data, {maxDepth: 24, maxNodes: 50000, maxArrayLength: 2000, maxObjectKeys: 1000, maxStringLength: 200000});
  if (!Array.isArray(data.acts) || data.acts.length > 100) throw new TypeError("A campanha deve conter até 100 atos válidos.");
  if (!Array.isArray(data.chapters) || data.chapters.length > 300) throw new TypeError("A campanha deve conter até 300 capítulos válidos.");
  if (!isPlainObject(data.snapshots) || Object.keys(data.snapshots).length > 300) throw new TypeError("A lista de fichas da campanha é inválida.");
  const actIds = new Set();
  for (const act of data.acts) {
    if (!isPlainObject(act) || typeof act.id !== "string" || !act.id.trim() || act.id.length > 160 || /[\u0000-\u001F<>]/.test(act.id) || typeof act.name !== "string" || !act.name.trim() || act.name.length > 120 || actIds.has(act.id)) throw new TypeError("A campanha contém um ato inválido.");
    actIds.add(act.id);
  }
  const chapterIds = new Set();
  for (const chapter of data.chapters) {
    if (!isPlainObject(chapter) || typeof chapter.id !== "string" || !chapter.id.trim() || chapter.id.length > 160 || /[\u0000-\u001F<>]/.test(chapter.id) || typeof chapter.name !== "string" || !chapter.name.trim() || chapter.name.length > 160 || typeof chapter.actId !== "string" || !actIds.has(chapter.actId) || chapterIds.has(chapter.id)) throw new TypeError("A campanha contém um capítulo inválido.");
    chapterIds.add(chapter.id);
  }
  for (const [chapterId, snapshot] of Object.entries(data.snapshots)) {
    if (!chapterId.trim() || chapterId.length > 160 || !Array.isArray(snapshot) || snapshot.length > 200) throw new TypeError("A campanha contém uma lista de personagens inválida.");
    validateJsonTree(snapshot, {maxDepth: 20, maxNodes: 12000, maxArrayLength: 1000, maxObjectKeys: 500, maxStringLength: 20000});
  }
  for (const key of ["extraFriends", "extraEnemies", "extraPets", "shops"]) {
    if (data[key] !== undefined && (!Array.isArray(data[key]) || data[key].length > 200)) throw new TypeError("A campanha contém uma lista auxiliar inválida.");
  }
  return true;
}

function assertJsonDepth(buffer, maxDepth = 24) {
  const source = buffer.toString("utf8");
  let depth = 0, inString = false, escaped = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{" || char === "[") {
      depth++;
      if (depth > maxDepth) {
        const error = new TypeError("O JSON excede a profundidade permitida.");
        error.status = 400;
        error.type = "entity.too.deep";
        throw error;
      }
    } else if (char === "}" || char === "]") depth--;
  }
}

function resolveApiBodyLimit(req) {
  const route = String(req.originalUrl || req.url || "").split("?")[0].replace(/^\/api(?=\/|$)/, "") || "/";
  const method = String(req.method || "GET").toUpperCase();
  if (method === "POST" && route === "/communities") return "15mb";
  if (method === "POST" && /^\/campaigns\/[^/]+\/tabletop\/assets$/.test(route)) return "15mb";
  if (method === "POST" && /^\/campaigns\/[^/]+\/tabletop\/audio$/.test(route)) return "28mb";
  if (method === "PUT" && /^\/campaigns\/[^/]+\/tabletop\/snapshot$/.test(route)) return "15mb";
  if (method === "POST" && route === "/auth/profile") return "2mb";
  if (method === "POST" && route === "/posts") return "6mb";
  if (method === "PATCH" && route.startsWith("/posts")) return "1mb";
  if (method === "PATCH" && /^\/campaigns\/[^/]+$/.test(route)) return "2mb";
  if (method === "POST" && /^\/campaigns\/[^/]+\/characters$/.test(route)) return "512kb";
  return "256kb";
}

function registerAuthRoutes(app, express, db) {
  app.locals.securityAudit = createSecurityAuditor(db);
  const auditSecurity = (req, eventType, outcome, metadata = {}) => {
    const audit = req.app?.locals?.securityAudit;
    if (typeof audit === "function") void audit(req, eventType, outcome, metadata);
  };
  const jsonParsers = new Map();
  function parseApiJson(req, res, next) {
    const hasBody = Number(req.headers["content-length"] || 0) > 0 || Boolean(req.headers["transfer-encoding"]);
    if (hasBody && !req.is("application/json")) return sendError(res, 415, "Envie o conteúdo no formato application/json.");
    const limit = resolveApiBodyLimit(req);
    let parser = jsonParsers.get(limit);
    if (!parser) {
      parser = express.json({limit, strict: true, verify: (_req, _res, buffer) => assertJsonDepth(buffer, 24)});
      jsonParsers.set(limit, parser);
    }
    parser(req, res, error => {
      if (error) return next(error);
      if (req.body !== undefined && !isPlainObject(req.body)) return sendError(res, 400, "O corpo JSON deve ser um objeto.");
      next();
    });
  }
  app.use("/api", limitApiRequests(db), protectApiRequest, parseApiJson);

  app.get("/account", (_req, res) => res.sendFile(require("node:path").join(__dirname, "public", "account.html")));

  app.get("/api/security/events", requireAuth, async (req, res) => {
    if (!req.user.dev) return sendError(res, 403, "Acesso restrito à equipe de desenvolvimento.");
    const limit = Math.max(1, Math.min(200, Number.parseInt(req.query.limit, 10) || 50));
    try {
      const [events, summary] = await Promise.all([
        db.query("SELECT id,event_type,outcome,ip_hash,identity_hash,route,metadata,created_at FROM anitos_security_events WHERE created_at>now()-interval '30 days' ORDER BY id DESC LIMIT $1", [limit]),
        db.query("SELECT event_type,outcome,count(*)::int AS count FROM anitos_security_events WHERE created_at>now()-interval '30 days' GROUP BY event_type,outcome ORDER BY count DESC")
      ]);
      return res.json({retentionDays:90,windowDays:30,events:events.rows,summary:summary.rows});
    } catch (err) {
      console.error("[security-audit] Falha ao consultar eventos:", err.message);
      return sendError(res, 500, "Não foi possível consultar os eventos de segurança.");
    }
  });

  function databaseRequired(_req, res, next) {
    if (!db) return sendError(res, 503, "Contas e campanhas exigem DATABASE_URL configurado no servidor.");
    next();
  }

  async function requireAuth(req, res, next) {
    try {
      if (!db) return sendError(res, 503, "Autenticação indisponível: banco de dados não configurado.");
      const token = readCookie(req, COOKIE);
      if (!/^[a-f0-9]{64}$/.test(token)) return sendError(res, 401, "Faça login para continuar.");
      const result = await db.query(
        `SELECT u.id,u.display_name,u.employee_name,u.profile_photo_url,u.profile_banner_url,u.bio,u.profile_fields,u.profile_details,u.motivation,u.profile_complete,u.username,u.public_code,u.recovery_salt,u.recovery_hash,u.recovery_code_salt,u.recovery_code_hash,u.role,u.is_premium,u.is_dev,u.moderation_status,u.account_status,u.suspended_until,u.moderation_reason,u.created_at
         FROM anitos_sessions s JOIN anitos_users u ON u.id=s.user_id
         WHERE s.token_hash=$1 AND s.expires_at>now()`,
        [tokenHash(token)]
      );
      if (!result.rows[0]) return sendError(res, 401, "Sua sessão expirou. Entre novamente.");
      const account=result.rows[0];
      if(account.account_status==="deactivated")return sendError(res,403,"Esta conta está desativada. Entre novamente para reativá-la.");
      const moderationAccess=["/api/auth/me","/api/moderation/notices","/api/moderation/notices/pending"];
      const isDismissRoute=req.method==="POST"&&req.path.startsWith("/api/moderation/notices/")&&req.path.endsWith("/dismiss")&&req.path.split("/").length===6;
      const isModerationRead=moderationAccess.includes(req.path)||isDismissRoute;
      if(account.moderation_status==="banned"&&!isModerationRead)return sendError(res,403,"Esta conta foi banida pela equipe de moderação.");
      if(account.moderation_status==="suspended"&&account.suspended_until&&new Date(account.suspended_until)>new Date()&&!isModerationRead)return sendError(res,403,"Esta conta está suspensa até "+new Date(account.suspended_until).toLocaleString("pt-BR")+".");
      if(account.moderation_status==="suspended"&&account.suspended_until&&new Date(account.suspended_until)<=new Date())await db.query("UPDATE anitos_users SET moderation_status='active',suspended_until=NULL,moderation_reason=NULL WHERE id=$1",[account.id]);
      req.user = safeUser(account);
      next();
    } catch (err) {
      console.error("[auth] Falha ao validar sessão:", err.message);
      sendError(res, 500, "Não foi possível validar a sessão.");
    }
  }

  async function createSession(userId, res) {
    const token = crypto.randomBytes(32).toString("hex");
    await db.query(
      "INSERT INTO anitos_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')",
      [tokenHash(token), userId]
    );
    setSessionCookie(res, token);
  }

  app.post("/api/auth/register", databaseRequired, limitAuthAttempts(db), async (req, res) => {
    try {
      const employeeName=String(req.body?.employeeName||"").trim().replace(/\s+/g," ").slice(0,60);
      const username=String(req.body?.username||"").trim().replace(/^@/,"").toLowerCase();
      const food=normalizeAnswer(req.body?.favoriteFood),animal=normalizeAnswer(req.body?.favoriteAnimal);
      const recoveryCode=typeof req.body?.recoveryCode==="string"?req.body.recoveryCode.trim().toUpperCase():"";
      const password=typeof req.body?.password==="string"?req.body.password:"";
      const confirmPassword=typeof req.body?.confirmPassword==="string"?req.body.confirmPassword:"";
      if(employeeName.length<2)return sendError(res,400,"Informe seu nome de empregado.");
      if(!/^[a-z0-9_.-]{2,32}$/.test(username))return sendError(res,400,"O nome de usuário deve ter de 2 a 32 caracteres: letras, números, ponto, hífen ou sublinhado.");
      if(!food||!animal)return sendError(res,400,"Informe sua comida favorita e seu animal favorito.");
      if(!/^[A-HJ-NP-Z2-9]{16}$/.test(recoveryCode))return sendError(res,400,"Não foi possível validar o código de segurança.");
      if(password.length<8||password.length>200)return sendError(res,400,"A senha deve ter pelo menos 8 caracteres e no máximo 200.");
      if(password!==confirmPassword)return sendError(res,400,"As senhas não coincidem.");
      const id=crypto.randomUUID(),passwordSalt=crypto.randomBytes(16).toString("hex");
      const publicCode=String(crypto.randomInt(0,10000)).padStart(4,"0");
      const passwordHash=(await scrypt(password,passwordSalt,64)).toString("hex");
      const recoverySalt=crypto.randomBytes(16).toString("hex");
      const recoveryHash=(await scrypt(food+"\u0000"+animal,recoverySalt,64)).toString("hex");
      const recoveryCodeSalt=crypto.randomBytes(16).toString("hex");
      const recoveryCodeHash=(await scrypt(recoveryCode,recoveryCodeSalt,64)).toString("hex");
      const result=await db.query(
        "INSERT INTO anitos_users(id,display_name,employee_name,role,password_salt,password_hash,username,public_code,recovery_salt,recovery_hash,recovery_code_salt,recovery_code_hash,recovery_code_expires_at,profile_complete) VALUES($1,$2,$3,'player',$4,$5,$6,$7,$8,$9,$10,$11,now()+interval '365 days',false) RETURNING id,display_name,employee_name,role,is_premium,is_dev,username,public_code,recovery_salt,recovery_hash,recovery_code_salt,recovery_code_hash,profile_complete",
        [id,employeeName,employeeName,passwordSalt,passwordHash,username,publicCode,recoverySalt,recoveryHash,recoveryCodeSalt,recoveryCodeHash]
      );
      try {
        await db.query(
          "INSERT INTO anitos_private_messages(id,recipient_id,sender_id,title,content,message_type) VALUES($1,$2,NULL,$3,$4,'system')",
          [crypto.randomUUID(),id,"Bem-vindo ao Anitope Network",
            "Olá, Usuário! Seja bem-vindo(a) ao Anitope Network. Esta aqui é a sua primeira correspondência, aqui, ficará por dentro de todas nossas notícias e informações da sua conta.\n\nVocê também começa com 10 convites. Cada um é uma vaga para alguém que você quer ver por aqui, então escolhe bem quem entra!\n\nAgora é com você: põe uma foto, preenche o \"Sobre mim\" e manda mensagem para os amigos.\n\nUm grande abraço e até mais,\n\nSpacer"]
        );
      } catch(mailError) {
        console.error("[mail] Não foi possível criar a correspondência de boas-vindas:",mailError.message);
      }
      await createSession(id,res);
      return res.status(201).json({user:safeUser(result.rows[0]),userTag:username});
    }catch(err){
      if(err.code==="23505")return sendError(res,409,"Esse nome de usuário já está em uso.");
      console.error("[auth] Falha ao criar conta:",err.message);
      return sendError(res,500,"Não foi possível criar a conta.");
    }
  });

  app.post("/api/auth/login", databaseRequired, limitAuthAttempts(db), async (req,res)=>{
    try{
      const input=String(req.body?.username||"").trim();
      const username=input.replace(/^@/,"").toLowerCase();
      const password=typeof req.body?.password==="string"?req.body.password:"";
      if(!username||!password){auditSecurity(req,"auth.login","failure",{identity:username,reason:"invalid_input"});return sendError(res,400,"Informe seu nome de usuário e senha.");}
      if(!/^[a-z0-9_.-]{2,32}$/.test(username)){auditSecurity(req,"auth.login","failure",{identity:username,reason:"invalid_input"});return sendError(res,400,"Informe um nome de usuário válido.");}
      const result=await db.query("SELECT id,display_name,employee_name,profile_photo_url,profile_banner_url,bio,profile_fields,profile_details,motivation,profile_complete,role,is_premium,is_dev,username,moderation_status,account_status,recovery_salt,recovery_hash,recovery_code_salt,recovery_code_hash,password_salt,password_hash FROM anitos_users WHERE lower(username)=$1",[username]);
      const user=result.rows[0];
      if(!user){auditSecurity(req,"auth.login","failure",{identity:username,reason:"invalid_credentials"});return sendError(res,401,"Nome de usuário ou senha incorretos.");}
      const candidate=await scrypt(password,user.password_salt,64),expected=Buffer.from(user.password_hash,"hex");
      if(candidate.length!==expected.length||!crypto.timingSafeEqual(candidate,expected)){auditSecurity(req,"auth.login","failure",{identity:username,userId:user.id,reason:"invalid_credentials"});return sendError(res,401,"Nome de usuário ou senha incorretos.");}
      if(user.moderation_status==="banned"){auditSecurity(req,"auth.login","blocked",{identity:username,userId:user.id,reason:"banned_account"});return sendError(res,403,"Esta conta foi banida pela equipe de moderação.");}
      if(user.account_status==="deactivated"){
        await db.query("UPDATE anitos_users SET account_status='active',deactivated_at=NULL WHERE id=$1 AND account_status='deactivated'",[user.id]);
        auditSecurity(req,"auth.account_reactivated","success",{identity:username,userId:user.id,reason:"valid_login"});
      }
      await createSession(user.id,res);
      try {
        await db.query("INSERT INTO anitos_private_messages(id,recipient_id,sender_id,title,content,message_type) VALUES($1,$2,NULL,$3,$4,'system')", [
          crypto.randomUUID(), user.id, "Alerta de segurança",
          "Detectamos um novo login na sua Conta da Anitope Network em um dispositivo. Se foi você que fez isso, nenhuma ação é necessária. Se não foi, ajudaremos a proteger sua conta."
        ]);
      } catch (mailError) { console.error("[mail] Não foi possível registrar o alerta de novo login:", mailError.message); }
      auditSecurity(req, "auth.login", "success", {identity:username,userId:user.id});
      return res.json({user:safeUser(user)});
    }catch(err){console.error("[auth] Falha ao entrar:",err.message);return sendError(res,500,"Não foi possível iniciar a sessão.");}
  });

  app.post("/api/auth/verify-password",databaseRequired,requireAuth,limitAuthAttempts(db),async(req,res)=>{
    try{
      if(!hasOnlyKeys(req.body,["password"])||typeof req.body.password!=="string"||req.body.password.length<8||req.body.password.length>200)
        return sendError(res,400,"Informe a senha atual da conta.");
      const found=await db.query("SELECT password_salt,password_hash FROM anitos_users WHERE id=$1",[req.user.id]);
      const user=found.rows[0];
      if(!user)return sendError(res,404,"Conta não encontrada.");
      const candidate=await scrypt(req.body.password,user.password_salt,64),expected=Buffer.from(user.password_hash,"hex");
      if(candidate.length!==expected.length||!crypto.timingSafeEqual(candidate,expected))
        return sendError(res,403,"A senha da conta está incorreta.");
      return res.json({verified:true});
    }catch(err){console.error("[auth] Falha ao validar senha da conta:",err.message);return sendError(res,500,"Não foi possível validar a senha da conta.");}
  });


  app.post("/api/auth/change-password",databaseRequired,requireAuth,limitAuthAttempts(db,{ipLimit:5,userLimit:5,windowMs:15*60*1000}),async(req,res)=>{
    const body=req.body||{},currentPassword=typeof body.currentPassword==="string"?body.currentPassword:"",newPassword=typeof body.newPassword==="string"?body.newPassword:"",confirmPassword=typeof body.confirmPassword==="string"?body.confirmPassword:"";
    const vaultFields=["deviceId","wraps","recoveryProof","signature"],hasVaultFields=vaultFields.some(key=>Object.prototype.hasOwnProperty.call(body,key));
    if(!hasOnlyKeys(body,["currentPassword","newPassword","confirmPassword",...vaultFields])||currentPassword.length<8||currentPassword.length>200||newPassword.length<8||newPassword.length>200||newPassword!==confirmPassword)return sendError(res,400,"Informe a senha atual e uma nova senha válida de 8 a 200 caracteres. As confirmações devem coincidir.");
    if(currentPassword===newPassword)return sendError(res,400,"A nova senha precisa ser diferente da senha atual.");
    try{
      if(!await consumeRateLimit(db,"auth:password-change:"+req.user.id,5,15*60_000))return sendError(res,429,"Muitas tentativas de alteração de senha. Aguarde alguns minutos.");
      const nextSalt=crypto.randomBytes(16).toString("hex"),nextHash=(await scrypt(newPassword,nextSalt,64)).toString("hex"),sessionToken=readCookie(req,COOKIE);
      if(!/^[a-f0-9]{64}$/.test(sessionToken))return sendError(res,401,"Sua sessão expirou. Entre novamente.");
      const currentSessionHash=tokenHash(sessionToken),client=await db.connect();let revokedSessions=0;
      try{
        await client.query("BEGIN");
        const account=await client.query("SELECT password_salt,password_hash FROM anitos_users WHERE id=$1 FOR UPDATE",[req.user.id]);
        if(!account.rows[0]){await client.query("ROLLBACK");return sendError(res,404,"Conta não encontrada.");}
        const candidate=await scrypt(currentPassword,account.rows[0].password_salt,64),expected=Buffer.from(account.rows[0].password_hash,"hex");
        if(candidate.length!==expected.length||!crypto.timingSafeEqual(candidate,expected)){await client.query("ROLLBACK");auditSecurity(req,"auth.password_change","failure",{identity:req.user.username,userId:req.user.id,reason:"invalid_current_password"});return sendError(res,403,"A senha atual está incorreta.");}
        const vault=await client.query("SELECT recovery_verifier FROM anitos_chat_account_vaults WHERE user_id=$1 FOR UPDATE",[req.user.id]);
        if(vault.rows.length){
          const {deviceId,wraps,recoveryProof,signature}=body;
          const validWraps=Array.isArray(wraps)&&wraps.length>=1&&wraps.length<=MAX_RECOVERY_EPOCHS&&wraps.every(item=>isPlainObject(item)&&hasOnlyKeys(item,["keyVersion","recoveryWrap"])&&Number.isSafeInteger(item.keyVersion)&&item.keyVersion>0&&isRecoveryWrap(item.recoveryWrap)&&item.recoveryWrap.kdf==="ACCOUNT-PASSWORD-PBKDF2-SHA256")&&new Set(wraps.map(item=>item.keyVersion)).size===wraps.length;
          if(!hasVaultFields||typeof deviceId!=="string"||!deviceId||deviceId.length>128||!validWraps||typeof recoveryProof!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(recoveryProof)||typeof signature!=="string"||!/^([A-Za-z0-9_-]{80,100})$/.test(signature)){await client.query("ROLLBACK");return sendError(res,409,"O Account Vault precisa ser re protegido em todos os dispositivos e épocas antes de alterar a senha. Abra o ANITOPE LIVE MESSENGER neste navegador e tente novamente.");}
          const signer=await client.query("SELECT signing_jwk,status FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 FOR SHARE",[req.user.id,deviceId]);
          if(!signer.rows[0]||signer.rows[0].status!=="active"||!signer.rows[0].signing_jwk){await client.query("ROLLBACK");return sendError(res,403,"O dispositivo EDWARD solicitante não está ativo.");}
          const storedProof=Buffer.from(vault.rows[0].recovery_verifier||"","base64url"),providedProof=Buffer.from(recoveryProof,"base64url");
          if(!storedProof.length||storedProof.length!==providedProof.length||!crypto.timingSafeEqual(storedProof,providedProof)){await client.query("ROLLBACK");return sendError(res,403,"A prova da chave atual do Account Vault é inválida.");}
          const existing=await client.query("SELECT key_version FROM anitos_chat_account_vault_key_versions WHERE user_id=$1 ORDER BY key_version FOR UPDATE",[req.user.id]);
          const expectedVersions=existing.rows.map(row=>row.key_version),providedVersions=wraps.map(item=>item.keyVersion).sort((a,b)=>a-b);
          if(expectedVersions.length!==providedVersions.length||expectedVersions.some((value,index)=>value!==providedVersions[index])){await client.query("ROLLBACK");return sendError(res,409,"A alteração precisa re proteger todas as épocas existentes do Account Vault.");}
          const document={action:"ANITOPE_ACCOUNT_VAULT_PASSWORD_CHANGE_V1",userId:req.user.id,deviceId,wraps:wraps.slice().sort((a,b)=>a.keyVersion-b.keyVersion),recoveryProof};
          if(!verifyVaultSignature(signer.rows[0].signing_jwk,document,signature)){await client.query("ROLLBACK");return sendError(res,403,"A assinatura da atualização do Account Vault é inválida.");}
          for(const item of wraps)await client.query("UPDATE anitos_chat_account_vault_key_versions SET recovery_wrap=$3 WHERE user_id=$1 AND key_version=$2",[req.user.id,item.keyVersion,JSON.stringify(item.recoveryWrap)]);
        }else if(hasVaultFields){await client.query("ROLLBACK");return sendError(res,409,"O Account Vault ainda não foi inicializado. Recarregue as configurações e tente novamente.");}
        await client.query("UPDATE anitos_users SET password_salt=$1,password_hash=$2 WHERE id=$3",[nextSalt,nextHash,req.user.id]);
        const deleted=await client.query("DELETE FROM anitos_sessions WHERE user_id=$1 AND token_hash<>$2 RETURNING token_hash",[req.user.id,currentSessionHash]);
        revokedSessions=deleted.rowCount??deleted.rows?.length??0;
        await client.query("COMMIT");
        auditSecurity(req,"auth.password_change","success",{identity:req.user.username,userId:req.user.id,vaultProtected:!!vault.rows.length,revokedSessions});
        return res.json({changed:true,vaultUpdated:!!vault.rows.length,revokedSessions});
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
    }catch(err){console.error("[auth] Falha ao alterar senha:",err.message);return sendError(res,500,"Não foi possível alterar a senha da conta.");}
  });

  app.post("/api/auth/reveal-recovery-code",databaseRequired,limitAuthAttempts(db,{ipLimit:3,userLimit:3,windowMs:24*60*60*1000}),async(req,res)=>{
    try{
      const username=String(req.body?.username||"").trim().replace(/^@/,"").toLowerCase();
      const food=normalizeAnswer(req.body?.favoriteFood),animal=normalizeAnswer(req.body?.favoriteAnimal);
      const recoveryCode=typeof req.body?.newRecoveryCode==="string"?req.body.newRecoveryCode.trim().toUpperCase():"";
      if(!/^[a-z0-9_.-]{2,32}$/.test(username)||!food||!animal||!/^[A-HJ-NP-Z2-9]{16}$/.test(recoveryCode)){auditSecurity(req,"auth.recovery_code.rotate","failure",{identity:username,reason:"invalid_input"});return sendError(res,400,"Não foi possível validar os dados de recuperação.");}
      const result=await db.query("SELECT id,recovery_salt,recovery_hash FROM anitos_users WHERE lower(username)=$1",[username]);
      const user=result.rows[0];let valid=false;
      if(user?.recovery_salt&&user?.recovery_hash){
        const candidate=await scrypt(food+"\u0000"+animal,user.recovery_salt,64),expected=Buffer.from(user.recovery_hash,"hex");
        valid=candidate.length===expected.length&&crypto.timingSafeEqual(candidate,expected);
      }
      if(!valid){auditSecurity(req,"auth.recovery_code.rotate","failure",{identity:username,reason:"invalid_recovery_answers"});return sendError(res,403,"Os dados de recuperação não correspondem.");}
      const salt=crypto.randomBytes(16).toString("hex");
      const hash=(await scrypt(recoveryCode,salt,64)).toString("hex");
      await db.query("UPDATE anitos_users SET recovery_code_salt=$1,recovery_code_hash=$2,recovery_code_expires_at=now()+interval '365 days' WHERE id=$3",[salt,hash,user.id]);
      auditSecurity(req,"auth.recovery_code.rotate","success",{identity:username,userId:user.id});
      return res.json({ok:true,message:"Novo código registrado. O código anterior foi invalidado."});
    }catch(err){console.error("[auth] Falha ao gerar código de recuperação:",err.message);return sendError(res,500,"Não foi possível gerar o código de recuperação.");}
  });

  app.post("/api/auth/recover-account", databaseRequired, limitAuthAttempts(db), async (req, res) => {
    try {
      const username = String(req.body?.username || "").trim().replace(/^@/, "").toLowerCase();
      const recoveryCode = String(req.body?.recoveryCode || "").trim().toUpperCase();
      const password = typeof req.body?.password === "string" ? req.body.password : "";
      const confirmPassword = typeof req.body?.confirmPassword === "string" ? req.body.confirmPassword : "";
      if (!/^[a-z0-9_.-]{2,32}$/.test(username) || !recoveryCode || password.length < 8 || password.length > 200 || password !== confirmPassword) {
        auditSecurity(req,"auth.recovery","failure",{identity:username,reason:"invalid_input"});
        if (!/^[a-z0-9_.-]{2,32}$/.test(username)) return sendError(res, 400, "Informe um nome de usuário válido.");
        if (!recoveryCode) return sendError(res, 400, "Informe o código de recuperação.");
        if (password.length < 8 || password.length > 200) return sendError(res, 400, "A nova senha deve ter pelo menos 8 caracteres e no máximo 200.");
        return sendError(res, 400, "As senhas não coincidem.");
      }
      const result = await db.query(
        "SELECT id,recovery_code_salt,recovery_code_hash,recovery_code_expires_at,moderation_status FROM anitos_users WHERE lower(username)=$1",
        [username]
      );
      const user = result.rows[0];
      if (!user || user.moderation_status==="banned") { auditSecurity(req,"auth.recovery","failure",{identity:username,reason:user?"banned_account":"invalid_recovery_code"}); return sendError(res, 403, "Os dados de recuperação não correspondem."); }
      let recoveryValid = false;
      if (user.recovery_code_salt && user.recovery_code_hash && user.recovery_code_expires_at && new Date(user.recovery_code_expires_at).getTime() > Date.now()) {
        const candidate = await scrypt(recoveryCode, user.recovery_code_salt, 64);
        const expected = Buffer.from(user.recovery_code_hash, "hex");
        recoveryValid = candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
      }
      if (!recoveryValid) { auditSecurity(req,"auth.recovery","failure",{identity:username,userId:user.id,reason:"invalid_recovery_code"}); return sendError(res, 403, "Os dados de recuperação não correspondem."); }
      const salt = crypto.randomBytes(16).toString("hex");
      const hash = (await scrypt(password, salt, 64)).toString("hex");
      const consumed = await db.query(
        `WITH consumed AS (
           UPDATE anitos_users
           SET password_salt=$1,password_hash=$2,recovery_code_salt=NULL,recovery_code_hash=NULL,recovery_code_expires_at=NULL
           WHERE id=$3 AND recovery_code_salt=$4 AND recovery_code_hash=$5 AND recovery_code_expires_at>now()
           RETURNING id
         ), deleted AS (
           DELETE FROM anitos_sessions WHERE user_id IN (SELECT id FROM consumed) RETURNING user_id
         )
         SELECT id FROM consumed`,
        [salt,hash,user.id,user.recovery_code_salt,user.recovery_code_hash]
      );
      if(!consumed.rows[0]){auditSecurity(req,"auth.recovery","failure",{identity:username,userId:user.id,reason:"expired_or_used_code"});return sendError(res,403,"Os dados de recuperação não correspondem ou o código expirou ou já foi utilizado.");}
      auditSecurity(req,"auth.recovery","success",{identity:username,userId:user.id});
      clearSessionCookie(res);
      return res.json({ok:true,message:"Senha redefinida. O código de recuperação foi invalidado. Entre com suas novas credenciais."});
    } catch (err) {
      console.error("[auth] Falha ao recuperar conta:", err.message);
      return sendError(res, 500, "Não foi possível recuperar a conta agora.");
    }
  });

  app.post("/api/auth/credentials", databaseRequired, requireAuth, limitAuthAttempts(db), async (req, res) => {
    try {
      const username = String(req.body?.username || "").trim().replace(/^@/, "").toLowerCase();
      const food = normalizeAnswer(req.body?.favoriteFood);
      const animal = normalizeAnswer(req.body?.favoriteAnimal);
      const recoveryCode = typeof req.body?.recoveryCode === "string" ? req.body.recoveryCode.trim().toUpperCase() : "";
      if (!/^[a-z0-9_.-]{2,32}$/.test(username) || !food || !animal || !/^[A-HJ-NP-Z2-9]{16}$/.test(recoveryCode))
        return sendError(res, 400, "Informe credenciais válidas para concluir a configuração.");
      const recoverySalt = crypto.randomBytes(16).toString("hex");
      const recoveryHash = (await scrypt(food + "\u0000" + animal, recoverySalt, 64)).toString("hex");
      const recoveryCodeSalt = crypto.randomBytes(16).toString("hex");
      const recoveryCodeHash = (await scrypt(recoveryCode, recoveryCodeSalt, 64)).toString("hex");
      try {
        const result = await db.query(
          "UPDATE anitos_users SET username=$1,recovery_salt=$2,recovery_hash=$3,recovery_code_salt=$4,recovery_code_hash=$5,recovery_code_expires_at=now()+interval '365 days' WHERE id=$6 AND recovery_code_hash IS NULL RETURNING id",
          [username,recoverySalt,recoveryHash,recoveryCodeSalt,recoveryCodeHash,req.user.id]
        );
        if(!result.rows[0])return sendError(res,409,"Esta conta já possui novas credenciais. Entre novamente.");
        await db.query("DELETE FROM anitos_sessions WHERE user_id=$1",[req.user.id]);
        clearSessionCookie(res);
        return res.json({ok:true,userTag:username,message:"Credenciais cadastradas. Guarde o código secreto exibido nesta tela. Entre novamente com seu nome de usuário e sua senha atual."});
      }catch(err){
        if(err.code==="23505")return sendError(res,409,"Esse nome de usuário já está em uso.");
        throw err;
      }
    } catch (err) {
      console.error("[auth] Falha ao salvar novas credenciais:", err.message);
      return sendError(res, 500, "Não foi possível salvar as novas credenciais.");
    }
  });

  app.post("/api/auth/profile",databaseRequired,requireAuth,limitAuthAttempts(db),async(req,res)=>{
    try{
      if(!hasOnlyKeys(req.body,["displayName","profilePhoto","profileBanner","motivation","bio","profileDetails","customFields"]))return sendError(res,400,"Os campos enviados para o perfil são inválidos.");
      const allowedProfileKeys=["country","gender","civilStatus","motivation","under18","showAge","childrenVisibility","childrenCount","petsVisibility","petNames","biography","activities","education","college","diploma","course","sector","profession"];
      if(req.body.profileDetails!==undefined&&(!isPlainObject(req.body.profileDetails)||!Object.keys(req.body.profileDetails).every(key=>allowedProfileKeys.includes(key))))return sendError(res,400,"Os detalhes do perfil contêm campos inválidos.");
      if(req.body.customFields!==undefined&&(!Array.isArray(req.body.customFields)||req.body.customFields.length>40||req.body.customFields.some(field=>!hasOnlyKeys(field,["label","value"])||typeof field.label!=="string"||typeof field.value!=="string"||field.label.length>40||field.value.length>120)))return sendError(res,400,"Os campos personalizados do perfil são inválidos.");
      if(["displayName","profilePhoto","profileBanner","motivation","bio"].some(key=>req.body[key]!==undefined&&typeof req.body[key]!=="string"))return sendError(res,400,"Um campo textual do perfil possui formato inválido.");
      const displayName=String(req.body?.displayName||"").trim().replace(/\s+/g," ").slice(0,48);
      const profilePhoto=String(req.body?.profilePhoto||"").trim();
      const profileBanner=String(req.body?.profileBanner||"").trim();
      const motivation=typeof req.body?.motivation==="string"?req.body.motivation.trim().slice(0,3000):"";
      const submitted=req.body?.profileDetails&&typeof req.body.profileDetails==="object"&&!Array.isArray(req.body.profileDetails)?req.body.profileDetails:{};
      if(typeof req.body?.bio==="string"&&typeof submitted.biography!=="string")submitted.biography=req.body.bio;
      const submittedFields=Array.isArray(req.body?.customFields)?req.body.customFields:(Array.isArray(req.user.customFields)?req.user.customFields:[]);
      if(submittedFields.length>40)return sendError(res,400,"Você pode adicionar no máximo 40 informações ao perfil.");
      const customFields=submittedFields.map(field=>({label:String(field?.label||"").trim().slice(0,40),value:String(field?.value||"").trim().slice(0,120)})).filter(field=>field.label&&field.value);
      const allowedKeys=["country","gender","civilStatus","motivation","under18","showAge","childrenVisibility","childrenCount","petsVisibility","petNames","biography","activities","education","college","diploma","course","sector","profession"];
      const profileDetails={};
      for(const key of allowedKeys){const value=submitted[key];if(typeof value==="string")profileDetails[key]=value.slice(0,key==="biography"?1600000:3000);else if(typeof value==="boolean"||value===null||typeof value==="number")profileDetails[key]=value;}
      if(!["Masculino","Feminino","Não exibir"].includes(profileDetails.gender))profileDetails.gender="Não exibir";
      if(!["hidden","visible"].includes(profileDetails.childrenVisibility))profileDetails.childrenVisibility="hidden";
      if(!["hidden","visible"].includes(profileDetails.petsVisibility))profileDetails.petsVisibility="hidden";
      profileDetails.childrenCount=profileDetails.childrenVisibility==="visible"?Math.max(0,Math.min(30,Number(profileDetails.childrenCount)||0)):null;
      if(profileDetails.petsVisibility!=="visible")profileDetails.petNames="";
      profileDetails.showAge=Boolean(profileDetails.showAge);
      profileDetails.under18=Boolean(profileDetails.under18);
      profileDetails.biography=sanitizeProfileBiography(profileDetails.biography||"");
      const bio=profileDetails.biography.replace(/<[^>]*>/g," ").replace(/\s+/g," ").slice(0,280);
      if(displayName.length<2)return sendError(res,400,"Informe um nome de exibição com pelo menos 2 caracteres.");
      for(const [label,image,max] of [["foto",profilePhoto,450000],["banner",profileBanner,900000]]){
        if(!image)continue;
        if(image.length>max)return sendError(res,413,"A imagem de "+label+" excede o limite permitido.");
        if(!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(image))return sendError(res,400,"Envie uma imagem PNG, JPG ou WebP válida para "+label+".");
      }
      const result=await db.query("UPDATE anitos_users SET display_name=$1,profile_photo_url=$2,profile_banner_url=$3,bio=$4,motivation=$5,profile_details=$6::jsonb,profile_fields=$7::jsonb,profile_complete=true WHERE id=$8 RETURNING id,display_name,employee_name,profile_photo_url,profile_banner_url,bio,profile_fields,profile_details,motivation,profile_complete,username,public_code,role,is_premium,is_dev,recovery_salt,recovery_hash,recovery_code_salt,recovery_code_hash",[displayName,profilePhoto||null,profileBanner||null,bio,motivation,JSON.stringify(profileDetails),JSON.stringify(customFields),req.user.id]);
      if(!result.rows[0])return sendError(res,404,"Conta não encontrada.");
      return res.json({ok:true,user:safeUser(result.rows[0])});
    }catch(err){console.error("[auth] Falha ao salvar perfil:",err.message);return sendError(res,500,"Não foi possível salvar o perfil.");}
  });


  app.get("/api/profile/daily-phrase",databaseRequired,requireAuth,async(req,res)=>{
    const day=String(req.query?.day||"");
    const count=Number(req.query?.count);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isInteger(count)||count<1||count>500){
      return sendError(res,400,"Data ou quantidade de frases inválida.");
    }
    try{
      const result=await db.query(
        "INSERT INTO anitos_daily_phrases(user_id,phrase_date,phrase_index) VALUES($1,$2::date,floor(random()*$3)::int) ON CONFLICT(user_id,phrase_date) DO NOTHING RETURNING phrase_index",
        [req.user.id,day,count]
      );
      if(result.rows[0])return res.json({ok:true,index:result.rows[0].phrase_index});
      const saved=await db.query(
        "SELECT phrase_index FROM anitos_daily_phrases WHERE user_id=$1 AND phrase_date=$2::date",
        [req.user.id,day]
      );
      if(!saved.rows[0])return sendError(res,500,"Não foi possível recuperar a frase do dia.");
      return res.json({ok:true,index:saved.rows[0].phrase_index});
    }catch(err){
      console.error("[profile] Falha ao obter frase diária:",err.message);
      return sendError(res,500,"Não foi possível carregar a frase do dia.");
    }
  });


  // Denúncias de contas e fila de revisão exclusiva da equipe DEV.
  app.post("/api/reports", requireAuth, async (req,res) => {
    if(!hasOnlyKeys(req.body,["targetUsername","reason","details"]))return sendError(res,400,"A denúncia contém campos inválidos.");
    const username=typeof req.body?.targetUsername==="string"?req.body.targetUsername.trim().replace(/^@/,"").toLowerCase():"";
    const reason=typeof req.body?.reason==="string"?req.body.reason.trim().slice(0,80):"";
    const details=typeof req.body?.details==="string"?req.body.details.trim().slice(0,1500):"";
    const allowedReasons=["Ofensivo ou discurso de ódio","Assédio ou ameaça","Spam ou propaganda","Nudez ou conteúdo sexual","Violência","Outro motivo"];
    if(!/^[a-z0-9_.-]{2,32}$/.test(username)||!allowedReasons.includes(reason))return sendError(res,400,"Informe uma conta e um motivo válido para a denúncia.");
    try{
      const target=await db.query("SELECT id FROM anitos_users WHERE lower(username)=lower($1) AND account_status='active' LIMIT 1",[username]);
      if(!target.rows[0])return sendError(res,404,"Conta não encontrada.");
      if(target.rows[0].id===req.user.id)return sendError(res,400,"Você não pode denunciar sua própria conta.");
      const recent=await db.query("SELECT id FROM anitos_reports WHERE reporter_id=$1 AND target_id=$2 AND created_at>now()-interval '24 hours' LIMIT 1",[req.user.id,target.rows[0].id]);
      if(recent.rows[0])return sendError(res,409,"Você já enviou uma denúncia contra esta conta nas últimas 24 horas.");
      const id=crypto.randomUUID();
      await db.query("INSERT INTO anitos_reports(id,reporter_id,target_id,reason,details) VALUES($1,$2,$3,$4,$5)",[id,req.user.id,target.rows[0].id,reason,details]);
      auditSecurity(req,"moderation.report","success",{reportId:id,targetUsername:username});
      return res.status(201).json({ok:true,message:"Denúncia enviada. Aguarde a avaliação dos moderadores."});
    }catch(err){console.error("[reports] Falha ao registrar denúncia:",err.message);return sendError(res,500,"Não foi possível enviar a denúncia.");}
  });

  app.get("/api/moderation/notices", requireAuth, async (req,res) => {
    try{
      const result=await db.query("SELECT id,title,content,notice_type,metadata,created_at FROM anitos_user_notices WHERE user_id=$1 ORDER BY created_at DESC LIMIT 30",[req.user.id]);
      return res.json({notices:result.rows});
    }catch(err){console.error("[moderation] Falha ao listar avisos:",err.message);return sendError(res,500,"Não foi possível carregar os avisos da moderação.");}
  });

  app.get("/api/moderation/notices/pending", requireAuth, async (req,res) => {
    try{
      const result=await db.query("SELECT id,title,content,notice_type,metadata,created_at FROM anitos_user_notices WHERE user_id=$1 AND notice_type IN ('moderation_warning','moderation_penalty') AND popup_dismissed_at IS NULL ORDER BY created_at ASC LIMIT 1",[req.user.id]);
      return res.json({notice:result.rows[0]||null});
    }catch(err){console.error("[moderation] Falha ao carregar aviso pendente:",err.message);return sendError(res,500,"Não foi possível carregar o aviso da moderação.");}
  });

  app.post("/api/moderation/notices/:id/dismiss", requireAuth, async (req,res) => {
    try{
      const result=await db.query("UPDATE anitos_user_notices SET popup_dismissed_at=COALESCE(popup_dismissed_at,now()) WHERE id=$1 AND user_id=$2 AND notice_type IN ('moderation_warning','moderation_penalty') RETURNING id",[req.params.id,req.user.id]);
      if(!result.rows[0])return sendError(res,404,"Aviso não encontrado.");
      return res.json({ok:true});
    }catch(err){console.error("[moderation] Falha ao fechar aviso:",err.message);return sendError(res,500,"Não foi possível fechar o aviso.");}
  });

  app.get("/api/reports", requireAuth, async (req,res) => {
    if(!req.user.dev)return sendError(res,403,"Acesso restrito à equipe de desenvolvimento.");
    try{
      const result=await db.query(`SELECT r.id,r.reason,r.details,r.status,r.resolution,r.review_note,r.created_at,r.reviewed_at,
        reporter.username AS reporter_username,target.id AS target_id,target.username AS target_username,
        coalesce(nullif(trim(target.display_name),''),target.employee_name,target.username) AS target_display_name,
        reviewer.username AS reviewer_username
        FROM anitos_reports r JOIN anitos_users reporter ON reporter.id=r.reporter_id
        JOIN anitos_users target ON target.id=r.target_id
        LEFT JOIN anitos_users reviewer ON reviewer.id=r.reviewed_by
        ORDER BY CASE WHEN r.status='pending' THEN 0 ELSE 1 END,r.created_at DESC LIMIT 250`);
      return res.json({reports:result.rows});
    }catch(err){console.error("[reports] Falha ao listar denúncias:",err.message);return sendError(res,500,"Não foi possível carregar as denúncias.");}
  });

  app.post("/api/reports/:id/review", requireAuth, async (req,res) => {
    if(!hasOnlyKeys(req.body,["action","note","days","transcription"]))return sendError(res,400,"A revisão contém campos inválidos.");
    if(!req.user.dev)return sendError(res,403,"Acesso restrito à equipe de desenvolvimento.");
    const action=String(req.body?.action||"");
    const note=typeof req.body?.note==="string"?req.body.note.trim().slice(0,1000):"";
    const transcription=typeof req.body?.transcription==="string"?req.body.transcription.trim().slice(0,1500):"";
    const days=Math.max(1,Math.min(365,Number.parseInt(req.body?.days,10)||7));
    if(!["ban","suspend","warn","dismiss"].includes(action))return sendError(res,400,"Ação de moderação inválida.");
    const client=await db.connect();
    try{
      await client.query("BEGIN");
      const found=await client.query("SELECT id,target_id,status,reason,details,created_at,(SELECT username FROM anitos_users WHERE id=target_id) AS target_username FROM anitos_reports WHERE id=$1 FOR UPDATE",[req.params.id]);
      const report=found.rows[0];
      if(!report){await client.query("ROLLBACK");return sendError(res,404,"Denúncia não encontrada.");}
      if(report.status!=="pending"){await client.query("ROLLBACK");return sendError(res,409,"Esta denúncia já foi revisada.");}
      let warningCount=0;
      let autoSuspended=false;
      let until=action==="suspend"?new Date(Date.now()+days*86400000):null;
      if(action==="warn"){
        await client.query("SELECT id FROM anitos_users WHERE id=$1 FOR UPDATE",[report.target_id]);
        const countResult=await client.query("SELECT count(*)::int AS count FROM anitos_moderation_actions WHERE target_id=$1 AND action='warn'",[report.target_id]);
        warningCount=(Number(countResult.rows[0]?.count)||0)+1;
        autoSuspended=warningCount>=3;
        if(autoSuspended)until=new Date(Date.now()+14*86400000);
        const reasonText=note||"A equipe de moderação emitiu um aviso para esta conta.";
        await client.query("UPDATE anitos_users SET moderation_reason=$1,moderation_status=$2,suspended_until=$3 WHERE id=$4 AND moderation_status='active'",[reasonText,autoSuspended?"suspended":"active",autoSuspended?until:null,report.target_id]);
        const metadata={warningCount,reportReason:report.reason,reportDetails:report.details||"",transcription,moderatorNote:reasonText,reviewedAt:new Date().toISOString(),autoSuspended,suspendedUntil:autoSuspended?until.toISOString():null};
        const content="Você recebeu o aviso "+warningCount+"/3. Razão: "+report.reason+". Nota do moderador: "+reasonText+(autoSuspended?" Sua conta foi suspensa por 14 dias.":"");
        await client.query("INSERT INTO anitos_user_notices(id,user_id,title,content,notice_type,metadata) VALUES($1,$2,$3,$4,'moderation_warning',$5::jsonb)",[crypto.randomUUID(),report.target_id,"Você foi avisado.",content,JSON.stringify(metadata)]);
        if(autoSuspended){
          await client.query("INSERT INTO anitos_moderation_actions(id,report_id,target_id,actor_id,action,reason,suspended_until) VALUES($1,$2,$3,$4,'suspend',$5,$6)",[crypto.randomUUID(),report.id,report.target_id,req.user.id,"Suspensão automática após o terceiro aviso.",until]);
          const devs=await client.query("SELECT id FROM anitos_users WHERE is_dev=true");
          for(const dev of devs.rows){
            await client.query("INSERT INTO anitos_user_notices(id,user_id,title,content,notice_type,metadata) VALUES($1,$2,$3,$4,'dev_moderation_alert',$5::jsonb)",[crypto.randomUUID(),dev.id,"Alerta de moderação","@"+(report.target_username||report.target_id)+" atingiu 3/3 avisos e recebeu suspensão automática de 14 dias.",JSON.stringify({targetId:report.target_id,reportId:report.id,warningCount,suspendedUntil:until.toISOString()})]);
          }
        }
      }
      if(action==="ban"){
        const reasonText=note||"A equipe de moderação aplicou um banimento a esta conta.";
        await client.query(
          "UPDATE anitos_users SET moderation_status='banned',suspended_until=NULL,moderation_reason=$1,display_name='Conta banida',employee_name='Conta banida',profile_photo_url=NULL,profile_banner_url=NULL,profile_fields='[]'::jsonb,profile_details='{}'::jsonb,bio='',motivation='',profile_complete=false,recovery_salt=NULL,recovery_hash=NULL,recovery_code_salt=NULL,recovery_code_hash=NULL,recovery_code_expires_at=NULL,is_premium=false,is_dev=false WHERE id=$2",
          [reasonText,report.target_id]
        );
        // A ban permanently removes every post and its dependent replies/reactions.
        await client.query("DELETE FROM anitos_posts WHERE user_id=$1",[report.target_id]);
        const metadata={penaltyType:"ban",moderatorNote:note,reportReason:report.reason,reportDetails:report.details||"",transcription,reviewedAt:new Date().toISOString()};
        await client.query("INSERT INTO anitos_user_notices(id,user_id,title,content,notice_type,metadata) VALUES($1,$2,$3,$4,'moderation_penalty',$5::jsonb)",[crypto.randomUUID(),report.target_id,"Conta banida","Sua conta foi banida pela equipe de moderação.",JSON.stringify(metadata)]);
        const io=req.app?.get("io");
        if(io?.sockets?.sockets){
          for(const socket of io.sockets.sockets.values()){
            if(socket.data?.userId===report.target_id)socket.disconnect(true);
          }
        }
      }
      if(action==="suspend"){
        const reasonText=note||"A equipe de moderação aplicou uma suspensão a esta conta.";
        await client.query("UPDATE anitos_users SET moderation_status='suspended',suspended_until=$1,moderation_reason=$2 WHERE id=$3",[until,reasonText,report.target_id]);
        const metadata={penaltyType:"suspend",moderatorNote:note,reportReason:report.reason,reportDetails:report.details||"",transcription,reviewedAt:new Date().toISOString(),suspensionDays:days,suspendedUntil:until.toISOString()};
        await client.query("INSERT INTO anitos_user_notices(id,user_id,title,content,notice_type,metadata) VALUES($1,$2,$3,$4,'moderation_penalty',$5::jsonb)",[crypto.randomUUID(),report.target_id,"Conta suspensa","Sua conta foi suspensa por "+days+" dias.",JSON.stringify(metadata)]);
      }
      await client.query("INSERT INTO anitos_moderation_actions(id,report_id,target_id,actor_id,action,reason,suspended_until) VALUES($1,$2,$3,$4,$5,$6,$7)",[crypto.randomUUID(),report.id,report.target_id,req.user.id,action,note,action==="warn"?null:until]);
      await client.query("UPDATE anitos_reports SET status='resolved',resolution=$1,review_note=$2,reviewed_by=$3,reviewed_at=now() WHERE id=$4",[action,note,req.user.id,report.id]);
      await client.query("COMMIT");
      auditSecurity(req,"moderation.review","success",{reportId:report.id,action});
      return res.json({ok:true,action,suspendedUntil:until,warningCount,autoSuspended});
    }catch(err){try{await client.query("ROLLBACK")}catch{}console.error("[reports] Falha ao revisar denúncia:",err.message);return sendError(res,500,"Não foi possível concluir a revisão.");}
    finally{client.release();}
  });

  // Solicitações públicas de suporte: visitantes não precisam de conta.
  app.post("/api/support/requests", databaseRequired, async (req,res) => {
    if(!hasOnlyKeys(req.body,["name","email","subject","message","website"]))return sendError(res,400,"A solicitação contém campos inválidos.");
    // Campo-isca para robôs: responder como sucesso sem armazenar a submissão.
    if(typeof req.body.website==="string"&&req.body.website.trim())return res.status(201).json({ok:true});
    const ip=String(req.ip||req.socket?.remoteAddress||"unknown");
    try {
      if(!await consumeRateLimit(db,"support:ip:"+ip,3,60*60*1000))return sendError(res,429,"Muitas solicitações enviadas. Aguarde uma hora antes de tentar novamente.");
      const name=typeof req.body.name==="string"?req.body.name.normalize("NFKC").trim().replace(/\s+/g," ").slice(0,80):"";
      const email=typeof req.body.email==="string"?req.body.email.trim().slice(0,254):"";
      const subject=typeof req.body.subject==="string"?req.body.subject.normalize("NFKC").trim().replace(/\s+/g," ").slice(0,120):"";
      const message=typeof req.body.message==="string"?req.body.message.normalize("NFKC").replace(/\r\n?/g,"\n").trim():"";
      if(name.length<2||! /^[^\s@<>]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/.test(email)||subject.length<3||message.length<10||message.length>5000||/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(message))
        return sendError(res,400,"Confira nome, e-mail, assunto e mensagem. A mensagem deve ter entre 10 e 5.000 caracteres.");
      const id=crypto.randomUUID();
      await db.query("INSERT INTO anitos_support_requests(id,name,email,subject,message) VALUES($1,$2,$3,$4,$5)",[id,name,email,subject,message]);
      auditSecurity(req,"support.request","success",{requestId:id});
      return res.status(201).json({ok:true,message:"Solicitação recebida. A equipe poderá responder pelo e-mail informado."});
    } catch(err) {
      console.error("[support] Falha ao registrar solicitação:",err.message);
      return sendError(res,500,"Não foi possível enviar sua solicitação. Tente novamente mais tarde.");
    }
  });

  app.get("/api/mail/updates", requireAuth, async (_req,res) => {
    try{
      res.setHeader("Cache-Control","no-store, no-cache, must-revalidate, private");
      const result=await db.query("SELECT id,category,title,content,author_name,created_at,edited_at FROM anitos_mail_updates ORDER BY COALESCE(edited_at,created_at) DESC,id DESC LIMIT 200");
      res.json({updates:result.rows.map(update=>({...update,category:"site",content:sanitizeProfileBiography(update.content)})),count:result.rowCount});
    }catch(err){
      console.error("[mail] Falha ao listar atualizações:",err.message);
      sendError(res,500,"Não foi possível carregar o Correio.");
    }
  });

  app.post("/api/mail/updates", requireAuth, async (req,res) => {
    if(!req.user.dev)return sendError(res,403,"Somente contas DEV podem publicar atualizações no Correio.");
    const category="site";
    const title=typeof req.body?.title==="string"?req.body.title.trim().slice(0,120):"";
    const rawContent=typeof req.body?.content==="string"?req.body.content.trim():"";
    const content=sanitizeProfileBiography(rawContent).trim();
    if(!title||!content)return sendError(res,400,"Informe o título e o texto da atualização.");
    if(Array.from(getPostVisibleText(content)).length>12000)return sendError(res,400,"O comunicado deve ter no máximo 12.000 caracteres.");
    try{
      const id=crypto.randomUUID();
      const result=await db.query(
        "INSERT INTO anitos_mail_updates(id,category,title,content,author_name,created_by) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,category,title,content,author_name,created_at",
        [id,category,title,content,req.user.displayName,req.user.id]
      );
      res.status(201).json({update:result.rows[0]});
    }catch(err){
      console.error("[mail] Falha ao publicar atualização:",err.message);
      sendError(res,500,"Não foi possível publicar a atualização.");
    }
  });

  app.patch("/api/mail/updates/:id", requireAuth, async (req,res) => {
    if(!req.user.dev)return sendError(res,403,"Somente contas DEV podem editar atualizações no Correio.");
    const category=req.body?.category==="account"?"account":"site";
    const title=typeof req.body?.title==="string"?req.body.title.trim().slice(0,120):"";
    const rawContent=typeof req.body?.content==="string"?req.body.content.trim():"";
    const content=sanitizeProfileBiography(rawContent).trim();
    if(!title||!content)return sendError(res,400,"Informe o título e o texto da atualização.");
    if(Array.from(getPostVisibleText(content)).length>12000)return sendError(res,400,"O comunicado deve ter no máximo 12.000 caracteres.");
    try{const result=await db.query("UPDATE anitos_mail_updates SET category='site',title=$1,content=$2,edited_at=now() WHERE id=$3 RETURNING id,category,title,content,author_name,created_at,edited_at",[title,content,req.params.id]);if(!result.rows.length)return sendError(res,404,"Atualização não encontrada.");res.json({update:{...result.rows[0],content:sanitizeProfileBiography(result.rows[0].content)}});}
    catch(err){console.error("[mail] Falha ao editar atualização:",err.message);sendError(res,500,"Não foi possível editar a atualização.");}
  });
  app.delete("/api/mail/updates/:id", requireAuth, async (req,res) => {
    if(!req.user.dev)return sendError(res,403,"Somente contas DEV podem excluir atualizações no Correio.");
    try{const result=await db.query("DELETE FROM anitos_mail_updates WHERE id=$1 RETURNING id",[req.params.id]);if(!result.rows.length)return sendError(res,404,"Atualização não encontrada.");res.json({ok:true});}
    catch(err){console.error("[mail] Falha ao excluir atualização:",err.message);sendError(res,500,"Não foi possível excluir a atualização.");}
  });


  // CORREIO: mensagens privadas vinculadas exclusivamente ao destinatário autenticado.
  // CORREIO: mensagens privadas vinculadas exclusivamente ao destinatário autenticado.
  app.get("/api/mail/messages", requireAuth, async (req,res) => {
    try {
      const result=await db.query(`SELECT id,title,content,message_type,created_at,read_at,sender_name,support_email,
          COUNT(*) FILTER (WHERE read_at IS NULL) OVER() AS unread_count,
          report_id,report_reason,report_details,report_status,report_resolution,report_review_note,report_target_username,report_reviewer_username
        FROM (
          SELECT m.id,m.id AS sort_id,m.title,m.content,m.message_type,m.created_at,m.read_at,COALESCE(u.username,'@anitope.network') AS sender_name,
            NULL::text AS report_id,NULL::text AS report_reason,NULL::text AS report_details,NULL::text AS report_status,
            NULL::text AS report_resolution,NULL::text AS report_review_note,NULL::text AS report_target_username,NULL::text AS report_reviewer_username,NULL::text AS support_email
          FROM anitos_private_messages m LEFT JOIN anitos_users u ON u.id=m.sender_id WHERE m.recipient_id=$1
          UNION ALL
          SELECT 'notice:'||n.id AS id,n.id AS sort_id,n.title,n.content,'moderation' AS message_type,n.created_at,n.mail_read_at AS read_at,'Equipe de Moderação' AS sender_name,
            NULL::text,NULL::text,NULL::text,NULL::text,NULL::text,NULL::text,NULL::text,NULL::text,NULL::text
          FROM anitos_user_notices n WHERE n.user_id=$1 AND n.notice_type IN ('moderation_warning','moderation_penalty')
          UNION ALL
          SELECT 'report:'||r.id AS id,r.id AS sort_id,'Denúncia: @'||target.username AS title,
            COALESCE(NULLIF(r.details,''),'Nenhuma descrição adicional.') AS content,'report' AS message_type,
            r.created_at,r.mail_read_at AS read_at,reporter.username AS sender_name,
            r.id AS report_id,r.reason AS report_reason,r.details AS report_details,r.status AS report_status,
            r.resolution AS report_resolution,r.review_note AS report_review_note,target.username AS report_target_username,
            reviewer.username AS report_reviewer_username,NULL::text AS support_email
          FROM anitos_reports r
          JOIN anitos_users reporter ON reporter.id=r.reporter_id
          JOIN anitos_users target ON target.id=r.target_id
          LEFT JOIN anitos_users reviewer ON reviewer.id=r.reviewed_by
          WHERE $2::boolean=true
          UNION ALL
          SELECT 'support:'||s.id AS id,s.id AS sort_id,s.subject AS title,s.message AS content,'support' AS message_type,
            s.created_at,s.read_at,s.name AS sender_name,NULL::text,NULL::text,NULL::text,NULL::text,NULL::text,NULL::text,NULL::text,NULL::text,s.email AS support_email
          FROM anitos_support_requests s WHERE $2::boolean=true
        ) inbox ORDER BY created_at DESC,sort_id DESC LIMIT 100`,[req.user.id,Boolean(req.user.dev)]);
      return res.json({unreadCount:Number(result.rows[0]?.unread_count||0),messages:result.rows.map(item=>({...item,can_delete:item.message_type!=="report"||Boolean(req.user.dev),content:sanitizeProfileBiography(item.content)}))});
    } catch(err) {
      console.error("[mail] Falha ao listar mensagens privadas:",err.message);
      return sendError(res,500,"Não foi possível carregar suas mensagens.");
    }
  });

  // Lista as mensagens privadas enviadas pela própria conta DEV.
  app.get("/api/mail/sent", requireAuth, async (req,res) => {
    if(!req.user.dev)return sendError(res,403,"Somente contas DEV podem consultar mensagens enviadas.");
    try {
      const result=await db.query("SELECT m.id,m.title,m.content,m.message_type,m.created_at,m.read_at,u.username AS recipient_username FROM anitos_private_messages m INNER JOIN anitos_users u ON u.id=m.recipient_id WHERE m.sender_id=$1 ORDER BY m.created_at DESC,m.id DESC LIMIT 100",[req.user.id]);
      return res.json({messages:result.rows.map(item=>({...item,content:sanitizeProfileBiography(item.content)}))});
    } catch(err) {
      console.error("[mail] Falha ao listar mensagens enviadas:",err.message);
      return sendError(res,500,"Não foi possível carregar as mensagens enviadas.");
    }
  });

  app.delete("/api/mail/sent/:id", requireAuth, async (req,res) => {
    if(!req.user.dev)return sendError(res,403,"Somente contas DEV podem excluir mensagens enviadas.");
    try {
      const result=await db.query(
        "DELETE FROM anitos_private_messages WHERE id=$1 AND sender_id=$2 RETURNING id",
        [String(req.params.id||""),req.user.id]
      );
      if(!result.rows[0])return sendError(res,404,"Mensagem enviada não encontrada.");
      return res.json({deleted:true});
    } catch(err) {
      console.error("[mail] Falha ao excluir mensagem enviada:",err.message);
      return sendError(res,500,"Não foi possível excluir a mensagem enviada.");
    }
  });
  app.post("/api/mail/messages", requireAuth, async (req,res) => {
    if(!req.user.dev)return sendError(res,403,"Somente contas DEV podem enviar mensagens privadas.");
    if(!hasOnlyKeys(req.body,["recipientUsername","title","content","messageType"]))return sendError(res,400,"A mensagem contém campos inválidos.");
    const username=typeof req.body?.recipientUsername==="string"?req.body.recipientUsername.trim().replace(/^@/,"").toLowerCase():"";
    const title=typeof req.body?.title==="string"?req.body.title.trim().slice(0,120):"";
    const content=sanitizeProfileBiography(typeof req.body?.content==="string"?req.body.content.trim():"").trim();
    const messageType=["mail","system","moderation"].includes(req.body?.messageType)?req.body.messageType:"mail";
    if(!/^[a-z0-9_.-]{2,32}$/.test(username)||!title||!content)return sendError(res,400,"Informe destinatário, título e conteúdo válidos.");
    if(Array.from(getPostVisibleText(content)).length>12000)return sendError(res,400,"A mensagem deve ter no máximo 12.000 caracteres.");
    try {
      const recipient=await db.query("SELECT id FROM anitos_users WHERE lower(username)=lower($1) AND account_status='active' LIMIT 1",[username]);
      if(!recipient.rows[0])return sendError(res,404,"Destinatário não encontrado.");
      const id=crypto.randomUUID();
      const result=await db.query(`INSERT INTO anitos_private_messages(id,recipient_id,sender_id,title,content,message_type)
        VALUES($1,$2,$3,$4,$5,$6) RETURNING id,title,message_type,created_at,read_at`,
        [id,recipient.rows[0].id,req.user.id,title,content,messageType]);
      auditSecurity(req,"mail.private_message","success",{messageId:id,recipientUsername:username});
      return res.status(201).json({message:result.rows[0]});
    } catch(err) {
      console.error("[mail] Falha ao enviar mensagem privada:",err.message);
      return sendError(res,500,"Não foi possível enviar a mensagem.");
    }
  });

  app.post("/api/mail/messages/:id/read", requireAuth, async (req,res) => {
    try {
      const messageId=String(req.params.id||"");
      const result=messageId.startsWith("support:")
        ? req.user.dev
          ? await db.query("UPDATE anitos_support_requests SET read_at=COALESCE(read_at,now()) WHERE id=$1 RETURNING id,read_at",[messageId.slice(8)])
          : {rows:[]}
        : messageId.startsWith("notice:")
        ? await db.query(`UPDATE anitos_user_notices SET mail_read_at=COALESCE(mail_read_at,now())
            WHERE id=$1 AND user_id=$2 AND notice_type IN ('moderation_warning','moderation_penalty') RETURNING id,mail_read_at AS read_at`,[messageId.slice(7)])
        : messageId.startsWith("report:")
        ? req.user.dev
          ? await db.query(`UPDATE anitos_reports SET mail_read_at=COALESCE(mail_read_at,now())
              WHERE id=$1 RETURNING id,mail_read_at AS read_at`,[messageId.slice(7)])
          : {rows:[]}
        : await db.query(`UPDATE anitos_private_messages SET read_at=COALESCE(read_at,now())
            WHERE id=$1 AND recipient_id=$2 RETURNING id,read_at`,[messageId,req.user.id]);
      if(!result.rows[0])return sendError(res,404,"Mensagem não encontrada.");
      return res.json({message:result.rows[0]});
    } catch(err) {
      console.error("[mail] Falha ao marcar mensagem como lida:",err.message);
      return sendError(res,500,"Não foi possível atualizar a leitura da mensagem.");
    }
  });

  app.delete("/api/mail/messages/:id", requireAuth, async (req,res) => {
    try {
      const messageId=String(req.params.id||"");
      const result=messageId.startsWith("support:")
        ? req.user.dev
          ? await db.query("DELETE FROM anitos_support_requests WHERE id=$1 RETURNING id",[messageId.slice(8)])
          : {rows:[]}
        : messageId.startsWith("notice:")
        ? await db.query("DELETE FROM anitos_user_notices WHERE id=$1 AND user_id=$2 AND notice_type IN ('moderation_warning','moderation_penalty') RETURNING id",[messageId.slice(7),req.user.id])
        : messageId.startsWith("report:")
        ? req.user.dev
          ? await db.query("DELETE FROM anitos_reports WHERE id=$1 RETURNING id",[messageId.slice(7)])
          : {rows:[]}
        : await db.query("DELETE FROM anitos_private_messages WHERE id=$1 AND recipient_id=$2 RETURNING id",[messageId,req.user.id]);
      if(!result.rows[0])return sendError(res,404,"Correspondência não encontrada.");
      return res.json({deleted:true});
    }catch(err){
      console.error("[mail] Falha ao apagar correspondência:",err.message);
      return sendError(res,500,"Não foi possível apagar a correspondência.");
    }
  });

  app.get("/api/profile/monthly-summary", requireAuth, async (req,res) => {
    try{
      const [sessionRows,replies,reactions]=await Promise.all([
        db.query("SELECT created_at FROM anitos_room_sessions WHERE user_id=$1 AND created_at>=now()-interval '30 days' ORDER BY created_at ASC",[req.user.id]),
        db.query("SELECT count(*)::int AS count FROM anitos_post_replies r JOIN anitos_posts p ON p.id=r.post_id WHERE p.user_id=$1 AND r.user_id<>$1 AND r.created_at>=now()-interval '30 days'",[req.user.id]),
        db.query("SELECT count(*)::int AS count FROM anitos_post_reactions x JOIN anitos_posts p ON p.id=x.post_id WHERE p.user_id=$1 AND x.created_at>=now()-interval '30 days'",[req.user.id])
      ]);
      let sessions=0,sessionStart=0;
      for(const row of sessionRows.rows){
        const createdAt=new Date(row.created_at).getTime();
        if(!Number.isFinite(createdAt))continue;
        if(!sessionStart||createdAt-sessionStart>=24*60*60*1000){sessions++;sessionStart=createdAt;}
      }
      res.json({sessions,replies:Number(replies.rows[0]?.count)||0,reactions:Number(reactions.rows[0]?.count)||0});
    }catch(err){
      console.error("[profile] Falha ao carregar resumo dos últimos 30 dias:",err.message);
      sendError(res,500,"Não foi possível carregar o resumo dos últimos 30 dias.");
    }
  });

  app.get("/api/auth/me", requireAuth, (req, res) => res.json({user: req.user}));

  const defaultUserSettings={appearance:{crtEnabled:true},home:{summary:true,dailyPhrase:true,feed:true,friends:true,campaigns:true},privacy:{profileVisibility:"public",postsVisibility:"public",testimonialsVisibility:"public",friendsVisibility:"public",campaignsVisibility:"public",presenceVisibility:"friends",messagesFrom:"friends",friendRequestsFrom:"everyone",mentionsFrom:"everyone",trackProfileVisits:true}};
  const privacyOptions={profileVisibility:["public","friends","private"],postsVisibility:["public","friends","private"],testimonialsVisibility:["public","friends","private"],friendsVisibility:["public","friends","private"],campaignsVisibility:["public","friends","private"],presenceVisibility:["friends","nobody"],messagesFrom:["friends","nobody"],friendRequestsFrom:["everyone","friends","nobody"],mentionsFrom:["everyone","friends","nobody"]};
  function readUserSettings(value){const appearance=isPlainObject(value?.appearance)?value.appearance:{},home=isPlainObject(value?.home)?value.home:{},privacy=isPlainObject(value?.privacy)?value.privacy:{},normalizedPrivacy={};for(const [key,allowed] of Object.entries(privacyOptions))normalizedPrivacy[key]=allowed.includes(privacy[key])?privacy[key]:defaultUserSettings.privacy[key];normalizedPrivacy.trackProfileVisits=typeof privacy.trackProfileVisits==="boolean"?privacy.trackProfileVisits:true;return {appearance:{crtEnabled:typeof appearance.crtEnabled==="boolean"?appearance.crtEnabled:true},home:{summary:typeof home.summary==="boolean"?home.summary:true,dailyPhrase:typeof home.dailyPhrase==="boolean"?home.dailyPhrase:true,feed:typeof home.feed==="boolean"?home.feed:true,friends:typeof home.friends==="boolean"?home.friends:true,campaigns:typeof home.campaigns==="boolean"?home.campaigns:true},privacy:normalizedPrivacy};}
  async function getUserPrivacySettings(userId,executor=db){const result=await executor.query("SELECT preferences->'privacy' AS privacy FROM anitos_user_settings WHERE user_id=$1",[userId]);return readUserSettings({privacy:result.rows[0]?.privacy}).privacy;}
  async function canViewProfile(ownerId,viewerId){if(ownerId===viewerId)return true;const privacy=await getUserPrivacySettings(ownerId);if(privacy.profileVisibility==="private")return false;if(privacy.profileVisibility==="friends")return (await getFriendship(ownerId,viewerId))?.status==="accepted";return true;}
  async function notifyMentionTargets(executor,sourceText,actorId,entityType,entityId){
    const plainText=getPostVisibleText(String(sourceText||""));
    const usernames=[...new Set([...plainText.matchAll(/(^|[^A-Za-z0-9_.-])@([a-z0-9_.-]{2,32})/gi)].map(match=>match[2].toLowerCase()))].slice(0,30);
    if(!usernames.length)return;
    const targets=await executor.query("SELECT id FROM anitos_users WHERE lower(username)=ANY($1::text[]) AND id<>$2 AND account_status='active' AND moderation_status<>'banned'",[usernames,actorId]);
    const preview=plainText.slice(0,240);
    for(const target of targets.rows){
      const privacy=await getUserPrivacySettings(target.id,executor);
      if(privacy.mentionsFrom==="nobody")continue;
      if(privacy.mentionsFrom==="friends"&&(await getFriendship(actorId,target.id))?.status!=="accepted")continue;
      if(await blockedBetween(actorId,target.id))continue;
      await executor.query("INSERT INTO anitos_user_mentions(id,user_id,actor_id,entity_type,entity_id,content_preview) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(user_id,entity_type,entity_id) DO NOTHING",[crypto.randomUUID(),target.id,actorId,entityType,entityId,preview]);
    }
  }

  app.get("/api/settings",databaseRequired,requireAuth,async(req,res)=>{
    try{
      const result=await db.query("SELECT preferences FROM anitos_user_settings WHERE user_id=$1",[req.user.id]);
      return res.json({preferences:readUserSettings(result.rows[0]?.preferences||defaultUserSettings)});
    }catch(err){
      console.error("[settings] Falha ao carregar preferências:",err.message);
      return sendError(res,500,"Não foi possível carregar suas configurações.");
    }
  });

  app.put("/api/settings",databaseRequired,requireAuth,async(req,res)=>{
    const preferences=req.body?.preferences,appearance=preferences?.appearance,home=preferences?.home,privacy=preferences?.privacy;
    const appearanceKeys=["crtEnabled"],homeKeys=["summary","dailyPhrase","feed","friends","campaigns"],privacyKeys=[...Object.keys(privacyOptions),"trackProfileVisits"];
    if(!hasOnlyKeys(req.body,["preferences"])||!hasOnlyKeys(preferences,["appearance","home","privacy"])||!hasOnlyKeys(appearance,appearanceKeys)||Object.keys(appearance).length!==appearanceKeys.length||!hasOnlyKeys(home,homeKeys)||Object.keys(home).length!==homeKeys.length||!hasOnlyKeys(privacy,privacyKeys)||Object.keys(privacy).length!==privacyKeys.length||Object.values(appearance).some(value=>typeof value!=="boolean")||Object.values(home).some(value=>typeof value!=="boolean")||Object.entries(privacyOptions).some(([key,allowed])=>!allowed.includes(privacy[key]))||typeof privacy.trackProfileVisits!=="boolean")return sendError(res,400,"As preferências enviadas são inválidas.");
    try{
      const normalized=readUserSettings(preferences);
      const result=await db.query(
        "INSERT INTO anitos_user_settings(user_id,preferences,updated_at) VALUES($1,$2::jsonb,now()) ON CONFLICT(user_id) DO UPDATE SET preferences=EXCLUDED.preferences,updated_at=now() RETURNING preferences,updated_at",
        [req.user.id,JSON.stringify(normalized)]
      );
      return res.json({ok:true,preferences:readUserSettings(result.rows[0].preferences),updatedAt:result.rows[0].updated_at});
    }catch(err){
      console.error("[settings] Falha ao salvar preferências:",err.message);
      return sendError(res,500,"Não foi possível salvar suas configurações.");
    }
  });

  app.post("/api/membership/activate", databaseRequired, requireAuth, limitAuthAttempts(db), async (req, res) => {
    const submitted = typeof req.body?.key === "string" ? req.body.key.trim().toUpperCase() : "";
    const normalized = submitted.replace(/-/g, "");
    const configuredKey = String(process.env.ANITOS_DEV_KEY || "").trim().toUpperCase().replace(/-/g, "");
    if (!/^[A-Z0-9]{12}$/.test(configuredKey)) {
      return sendError(res, 503, "A ativação está temporariamente indisponível. Tente novamente mais tarde.");
    }
    if (!/^[A-Z0-9]{12}$/.test(normalized) || normalized !== configuredKey) {
      return sendError(res, 400, "Chave inválida. Confira os caracteres e tente novamente.");
    }

    const configuredPassword = String(process.env.ANITOS_DEV_PASSWORD || "");
    if (!configuredPassword) {
      return sendError(res, 503, "A ativação está temporariamente indisponível. Tente novamente mais tarde.");
    }
    const submittedPassword = typeof req.body?.password === "string" ? req.body.password : "";
    if (!submittedPassword) {
      return res.json({ok:true,requiresPassword:true,message:"Chave válida. Confirme sua senha para continuar."});
    }
    const expectedBuffer = Buffer.from(configuredPassword, "utf8");
    const submittedBuffer = Buffer.from(submittedPassword, "utf8");
    if (expectedBuffer.length !== submittedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, submittedBuffer)) {
      return sendError(res, 400, "Não foi possível validar a chave. Confira os dados e tente novamente.");
    }

    try {
      const result = await db.query("UPDATE anitos_users SET is_premium=true,is_dev=true WHERE id=$1 RETURNING id,display_name,employee_name,username,public_code,role,is_premium,is_dev", [req.user.id]);
      if (!result.rows[0]) return sendError(res, 404, "Conta não encontrada.");
      return res.json({ok:true,user:safeUser(result.rows[0]),message:"AnitOS Pro ativado com sucesso."});
    } catch (err) {
      console.error("[membership] Falha ao ativar Premium:", err.message);
      return sendError(res, 500, "Não foi possível ativar o Premium agora.");
    }
  });


  app.post("/api/auth/deactivate-account",databaseRequired,requireAuth,limitAuthAttempts(db,{ipLimit:3,userLimit:3,windowMs:60*60*1000}),async(req,res)=>{
    const password=typeof req.body?.currentPassword==="string"?req.body.currentPassword:"";
    if(!hasOnlyKeys(req.body,["currentPassword"])||password.length<8||password.length>200)return sendError(res,400,"Informe sua senha atual para desativar a conta.");
    if(!await consumeRateLimit(db,"auth:deactivate:"+req.user.id,3,60*60_000))return sendError(res,429,"Muitas tentativas de desativação. Aguarde antes de tentar novamente.");
    const client=await db.connect();
    try{
      await client.query("BEGIN");
      const found=await client.query("SELECT username,password_salt,password_hash,account_status FROM anitos_users WHERE id=$1 FOR UPDATE",[req.user.id]);
      const account=found.rows[0];
      if(!account){await client.query("ROLLBACK");return sendError(res,404,"Conta não encontrada.");}
      const candidate=await scrypt(password,account.password_salt,64),expected=Buffer.from(account.password_hash,"hex");
      if(candidate.length!==expected.length||!crypto.timingSafeEqual(candidate,expected)){await client.query("ROLLBACK");auditSecurity(req,"auth.account_deactivate","failure",{identity:account.username,userId:req.user.id,reason:"invalid_current_password"});return sendError(res,403,"A senha atual está incorreta.");}
      if(account.account_status==="deactivated"){await client.query("ROLLBACK");return sendError(res,409,"Esta conta já está desativada.");}
      await client.query("UPDATE anitos_users SET account_status='deactivated',deactivated_at=now() WHERE id=$1",[req.user.id]);
      await client.query("DELETE FROM anitos_sessions WHERE user_id=$1",[req.user.id]);
      await client.query("COMMIT");
      auditSecurity(req,"auth.account_deactivate","success",{identity:account.username,userId:req.user.id,dataPreserved:true});
      const io=req.app?.get("io");
      if(io?.sockets?.sockets)for(const socket of io.sockets.sockets.values())if(socket.data?.userId===req.user.id)socket.disconnect(true);
      clearSessionCookie(res);
      return res.json({deactivated:true,reactivation:"login"});
    }catch(err){
      await client.query("ROLLBACK");
      console.error("[auth] Falha ao desativar conta:",err.message);
      return sendError(res,500,"Não foi possível desativar a conta. Nenhuma alteração foi confirmada.");
    }finally{client.release();}
  });

  app.post("/api/auth/delete-account",databaseRequired,requireAuth,limitAuthAttempts(db,{ipLimit:3,userLimit:3,windowMs:60*60*1000}),async(req,res)=>{
    const currentPassword=typeof req.body?.currentPassword==="string"?req.body.currentPassword:"";
    const confirmUsername=typeof req.body?.confirmUsername==="string"?req.body.confirmUsername:"";
    if(!hasOnlyKeys(req.body,["currentPassword","confirmUsername"])||currentPassword.length<8||currentPassword.length>200||confirmUsername.length<2||confirmUsername.length>32)return sendError(res,400,"Informe sua senha atual e digite seu nome de usuário para confirmar a exclusão.");
    if(!await consumeRateLimit(db,"auth:delete-account:"+req.user.id,3,60*60_000))return sendError(res,429,"Muitas tentativas de exclusão. Aguarde antes de tentar novamente.");
    const client=await db.connect();
    let transfers={campaigns:0,communities:0,groups:0};
    try{
      await client.query("BEGIN");
      const found=await client.query("SELECT username,password_salt,password_hash FROM anitos_users WHERE id=$1 FOR UPDATE",[req.user.id]);
      const account=found.rows[0];
      if(!account){await client.query("ROLLBACK");return sendError(res,404,"Conta não encontrada.");}
      if(confirmUsername!==account.username){await client.query("ROLLBACK");return sendError(res,400,"O nome de usuário digitado não corresponde exatamente à sua conta.");}
      const candidate=await scrypt(currentPassword,account.password_salt,64),expected=Buffer.from(account.password_hash,"hex");
      if(candidate.length!==expected.length||!crypto.timingSafeEqual(candidate,expected)){await client.query("ROLLBACK");auditSecurity(req,"auth.account_delete","failure",{identity:account.username,userId:req.user.id,reason:"invalid_current_password"});return sendError(res,403,"A senha atual está incorreta.");}

      const campaigns=await client.query("SELECT id FROM anitos_campaigns WHERE owner_id=$1 FOR UPDATE",[req.user.id]);
      for(const campaign of campaigns.rows){
        const next=await client.query("SELECT m.user_id FROM anitos_campaign_members m JOIN anitos_users u ON u.id=m.user_id WHERE m.campaign_id=$1 AND m.user_id<>$2 AND u.account_status='active' AND u.moderation_status='active' ORDER BY m.joined_at,m.user_id LIMIT 1",[campaign.id,req.user.id]);
        if(next.rows[0]){
          await client.query("UPDATE anitos_campaigns SET owner_id=$2,updated_at=now() WHERE id=$1",[campaign.id,next.rows[0].user_id]);
          await client.query("UPDATE anitos_characters SET owner_id=$2 WHERE campaign_id=$1 AND owner_id=$3",[campaign.id,next.rows[0].user_id,req.user.id]);
          transfers.campaigns++;
        }
      }

      const communities=await client.query("SELECT id FROM anitos_communities WHERE owner_id=$1 FOR UPDATE",[req.user.id]);
      for(const community of communities.rows){
        const next=await client.query("SELECT m.user_id FROM anitos_community_members m JOIN anitos_users u ON u.id=m.user_id WHERE m.community_id=$1 AND m.user_id<>$2 AND u.account_status='active' AND u.moderation_status='active' ORDER BY CASE m.role WHEN 'moderator' THEN 0 ELSE 1 END,m.joined_at,m.user_id LIMIT 1",[community.id,req.user.id]);
        if(next.rows[0]){
          await client.query("UPDATE anitos_communities SET owner_id=$2,updated_at=now() WHERE id=$1",[community.id,next.rows[0].user_id]);
          await client.query("UPDATE anitos_community_members SET role='owner' WHERE community_id=$1 AND user_id=$2",[community.id,next.rows[0].user_id]);
          transfers.communities++;
        }
      }

      const groups=await client.query("SELECT id FROM anitos_chat_groups WHERE owner_id=$1 FOR UPDATE",[req.user.id]);
      for(const group of groups.rows){
        const next=await client.query("SELECT m.user_id FROM anitos_chat_group_members m JOIN anitos_users u ON u.id=m.user_id WHERE m.group_id=$1 AND m.user_id<>$2 AND u.account_status='active' AND u.moderation_status='active' ORDER BY m.joined_at,m.user_id LIMIT 1",[group.id,req.user.id]);
        if(next.rows[0]){
          await client.query("UPDATE anitos_chat_groups SET owner_id=$2,updated_at=now() WHERE id=$1",[group.id,next.rows[0].user_id]);
          await client.query("UPDATE anitos_chat_group_members SET role='owner' WHERE group_id=$1 AND user_id=$2",[group.id,next.rows[0].user_id]);
          transfers.groups++;
        }
      }

      await client.query("DELETE FROM anitos_chat_device_pairings WHERE user_id=$1",[req.user.id]);
      await client.query("DELETE FROM anitos_users WHERE id=$1",[req.user.id]);
      await client.query("COMMIT");
      auditSecurity(req,"auth.account_delete","success",{identity:account.username,userId:req.user.id,ownershipTransfers:transfers});
      const io=req.app?.get("io");
      if(io?.sockets?.sockets)for(const socket of io.sockets.sockets.values())if(socket.data?.userId===req.user.id)socket.disconnect(true);
      clearSessionCookie(res);
      return res.json({deleted:true,ownershipTransfers:transfers});
    }catch(err){
      await client.query("ROLLBACK");
      console.error("[auth] Falha ao excluir conta:",err.message);
      return sendError(res,500,"Não foi possível excluir a conta. Nenhuma alteração foi confirmada.");
    }finally{client.release();}
  });


  app.post("/api/auth/logout", databaseRequired, async (req, res) => {
    try {
      const token = readCookie(req, COOKIE);
      if (/^[a-f0-9]{64}$/.test(token))
        await db.query("DELETE FROM anitos_sessions WHERE token_hash=$1", [tokenHash(token)]);
      clearSessionCookie(res);
      res.json({ok: true});
    } catch (err) {
      console.error("[auth] Falha ao sair:", err.message);
      sendError(res, 500, "Não foi possível encerrar a sessão.");
    }
  });


  // Relacionamentos sociais persistidos no Supabase.
  async function findSocialUser(username) {
    const result=await db.query("SELECT id,username,display_name,employee_name,profile_photo_url FROM anitos_users WHERE lower(username)=lower($1) AND account_status='active' AND moderation_status<>'banned' LIMIT 1",[String(username||"").slice(0,32)]);
    return result.rows[0]||null;
  }
  function orderedPair(a,b){return a<b?[a,b]:[b,a];}
  async function getFriendship(a,b){
    const [one,two]=orderedPair(a,b);
    const result=await db.query("SELECT * FROM friendships WHERE user_id_1=$1 AND user_id_2=$2",[one,two]);
    return result.rows[0]||null;
  }
  async function blockedBetween(a,b){
    const relation=await getFriendship(a,b);
    return relation?.status==="blocked";
  }
  app.get("/api/mentions",requireAuth,async(req,res)=>{
    try{
      const result=await db.query("SELECT n.id,n.entity_type,n.entity_id,n.content_preview,n.created_at,n.read_at,u.username,coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username) AS display_name,u.profile_photo_url FROM anitos_user_mentions n JOIN anitos_users u ON u.id=n.actor_id WHERE n.user_id=$1 AND u.account_status='active' ORDER BY n.created_at DESC LIMIT 50",[req.user.id]);
      return res.json({mentions:result.rows});
    }catch(err){console.error("[privacy] Falha ao listar menções:",err.message);return sendError(res,500,"Não foi possível carregar suas menções.");}
  });
  app.post("/api/mentions/:id/read",requireAuth,async(req,res)=>{
    try{
      const result=await db.query("UPDATE anitos_user_mentions SET read_at=COALESCE(read_at,now()) WHERE id=$1 AND user_id=$2 RETURNING id",[req.params.id,req.user.id]);
      if(!result.rows[0])return sendError(res,404,"Menção não encontrada.");
      return res.json({ok:true});
    }catch(err){console.error("[privacy] Falha ao marcar menção:",err.message);return sendError(res,500,"Não foi possível atualizar a menção.");}
  });
  app.get("/api/profile/visitors",requireAuth,async(req,res)=>{try{const privacy=await getUserPrivacySettings(req.user.id);if(!privacy.trackProfileVisits)return res.json({visitors:[],trackingEnabled:false});const result=await db.query("SELECT v.visitor_user_id AS id,u.username,coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username) AS display_name,u.profile_photo_url,v.visited_at FROM anitos_profile_visitors v JOIN anitos_users u ON u.id=v.visitor_user_id WHERE v.profile_user_id=$1 AND u.account_status='active' ORDER BY v.visited_at DESC LIMIT 50",[req.user.id]);return res.json({visitors:result.rows,trackingEnabled:true});}catch(err){console.error("[privacy] Falha ao listar visitantes:",err.message);return sendError(res,500,"Não foi possível carregar seus visitantes.");}});

  app.get("/api/social/:username",requireAuth,async(req,res)=>{
    try{
      const target=await findSocialUser(req.params.username);
      if(!target)return sendError(res,404,"Perfil não encontrado.");
      if(target.id===req.user.id)return res.json({relationship:"self",userId:target.id});
      const relation=await getFriendship(req.user.id,target.id);
      if(!relation)return res.json({relationship:"none",userId:target.id});
      if(relation.status==="accepted")return res.json({relationship:"friends",userId:target.id});
      if(relation.status==="blocked")return res.json({relationship:relation.blocked_by===req.user.id?"blocked":"blocked_by_them",userId:target.id});
      return res.json({relationship:relation.requested_by===req.user.id?"sent":"received",userId:target.id});
    }catch(err){console.error("[social] Falha ao consultar relação:",err.message);sendError(res,500,"Não foi possível consultar o relacionamento.");}
  });

  app.post("/api/friends/requests/:username",requireAuth,async(req,res)=>{
    try{
      const target=await findSocialUser(req.params.username);
      if(!target)return sendError(res,404,"Usuário não encontrado.");
      if(target.id===req.user.id)return sendError(res,400,"Você não pode adicionar a si mesmo.");
      const requestPrivacy=await getUserPrivacySettings(target.id);
      if(requestPrivacy.friendRequestsFrom==="nobody")return sendError(res,403,"Esta pessoa não está recebendo novos pedidos de amizade.");
      if(requestPrivacy.friendRequestsFrom==="friends"){
        const mutual=await db.query("SELECT 1 FROM friendships requester_friend JOIN friendships target_friend ON (CASE WHEN requester_friend.user_id_1=$1 THEN requester_friend.user_id_2 ELSE requester_friend.user_id_1 END)=(CASE WHEN target_friend.user_id_1=$2 THEN target_friend.user_id_2 ELSE target_friend.user_id_1 END) WHERE (requester_friend.user_id_1=$1 OR requester_friend.user_id_2=$1) AND requester_friend.status='accepted' AND (target_friend.user_id_1=$2 OR target_friend.user_id_2=$2) AND target_friend.status='accepted' LIMIT 1",[req.user.id,target.id]);
        if(!mutual.rows[0])return sendError(res,403,"Somente pessoas com amigos em comum podem enviar pedidos para esta conta.");
      }
      const [one,two]=orderedPair(req.user.id,target.id);
      const existing=await getFriendship(req.user.id,target.id);
      if(existing?.status==="blocked")return sendError(res,403,"Não é possível enviar um pedido para esta pessoa.");
      if(existing?.status==="accepted")return res.json({relationship:"friends"});
      if(existing?.status==="pending"){
        if(existing.requested_by===req.user.id)return res.json({relationship:"sent",alreadySent:true});
        await db.query("UPDATE friendships SET status='accepted',requested_by=NULL,updated_at=now() WHERE user_id_1=$1 AND user_id_2=$2",[one,two]);
        return res.json({relationship:"friends",acceptedReciprocalRequest:true});
      }
      await db.query("INSERT INTO friendships(user_id_1,user_id_2,status,requested_by) VALUES($1,$2,'pending',$3)",[one,two,req.user.id]);
      res.status(201).json({relationship:"sent"});
    }catch(err){console.error("[social] Falha ao enviar pedido:",err.message);sendError(res,500,"Não foi possível enviar o pedido de amizade.");}
  });

  app.post("/api/friends/requests/:username/:action",requireAuth,async(req,res)=>{
    const action=String(req.params.action||"");
    if(!["accept","decline","cancel"].includes(action))return sendError(res,400,"Ação inválida.");
    try{
      const target=await findSocialUser(req.params.username);
      if(!target)return sendError(res,404,"Usuário não encontrado.");
      const [one,two]=orderedPair(req.user.id,target.id);
      const relation=await getFriendship(req.user.id,target.id);
      if(!relation||relation.status!=="pending")return sendError(res,404,"Pedido de amizade não encontrado.");
      if(action==="cancel"){
        if(relation.requested_by!==req.user.id)return sendError(res,403,"Você só pode cancelar um pedido enviado por você.");
        await db.query("DELETE FROM friendships WHERE user_id_1=$1 AND user_id_2=$2 AND status='pending' AND requested_by=$3",[one,two,req.user.id]);
        return res.json({relationship:"none"});
      }
      if(relation.requested_by===req.user.id)return sendError(res,404,"Pedido recebido não encontrado.");
      if(action==="accept"){
        await db.query("UPDATE friendships SET status='accepted',requested_by=NULL,updated_at=now() WHERE user_id_1=$1 AND user_id_2=$2",[one,two]);
        return res.json({relationship:"friends"});
      }
      await db.query("DELETE FROM friendships WHERE user_id_1=$1 AND user_id_2=$2",[one,two]);
      res.json({relationship:"none"});
    }catch(err){console.error("[social] Falha ao responder pedido:",err.message);sendError(res,500,"Não foi possível responder ao pedido.");}
  });

  app.get("/api/friends",requireAuth,async(req,res)=>{
    const view=["friends","blocked","received","sent"].includes(req.query.view)?req.query.view:"friends";
    try{
      const condition=view==="friends"?"(f.status='accepted' OR (f.status='blocked' AND f.previous_status='accepted'))":
        view==="blocked"?"f.status='blocked' AND f.blocked_by=$1":
        view==="received"?"f.status='pending' AND f.requested_by<>$1":
        "f.status='pending' AND f.requested_by=$1";
      const result=await db.query(
        "SELECT u.id,u.username,coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username) AS display_name,u.profile_photo_url,u.profile_details,f.status,f.previous_status,f.blocked_by,f.created_at "+
        "FROM friendships f JOIN anitos_users u ON u.id=CASE WHEN f.user_id_1=$1 THEN f.user_id_2 ELSE f.user_id_1 END "+
        "WHERE (f.user_id_1=$1 OR f.user_id_2=$1) AND u.account_status='active' AND "+condition+" ORDER BY f.updated_at DESC LIMIT 300",
        [req.user.id]
      );
      res.json({users:result.rows,view});
    }catch(err){console.error("[social] Falha ao listar relações:",err.message);sendError(res,500,"Não foi possível carregar seus relacionamentos.");}
  });

  // EDWARD v3: clientes antigos não podem acessar rotas de conversas protegidas.
  // A Sala Global continua explicitamente fora do E2EE e permanece acessível.
  app.use("/api/chat",(req,res,next)=>{
    const path=String(req.originalUrl||"").split("?")[0];
    if(path==="/api/chat/global"||path.startsWith("/api/chat/global/")||path==="/api/chat/presence"||path==="/api/chat/contacts")return next();
    const protocol=String(req.get("x-anitope-protocol")||"");
    if(protocol!=="3")return res.status(426).json({error:"Este cliente do ANITOPE MSN está desatualizado. Atualize a página para usar o protocolo EDWARD v3.",requiredProtocol:3});
    res.setHeader("X-Anitope-Protocol","3");
    return next();
  });

  app.get("/api/messenger/unread-count",requireAuth,async(req,res)=>{
    try{
      await db.query("INSERT INTO anitos_chat_user_read_state(user_id) VALUES($1) ON CONFLICT(user_id) DO NOTHING",[req.user.id]);
      const cursor=await db.query("SELECT last_read_at FROM anitos_chat_user_read_state WHERE user_id=$1",[req.user.id]);
      const lastReadAt=cursor.rows[0]?.last_read_at||new Date(0).toISOString();
      const result=await db.query(
        "SELECT ("+
        "(SELECT count(*) FROM anitos_chat_messages WHERE recipient_id=$1 AND created_at>$2) + "+
        "(SELECT count(*) FROM anitos_chat_group_messages gm JOIN anitos_chat_group_members member ON member.group_id=gm.group_id AND member.user_id=$1 AND member.joined_at<=gm.created_at WHERE gm.sender_id<>$1 AND gm.created_at>$2) + "+
        "(SELECT count(*) FROM anitos_chat_global_messages WHERE sender_id<>$1 AND created_at>$2)"+
        ")::int AS unread_count",
        [req.user.id,lastReadAt]
      );
      return res.json({unreadCount:Number(result.rows[0]?.unread_count||0)});
    }catch(err){console.error("[messenger] Falha ao contar mensagens novas:",err.message);return sendError(res,500,"Não foi possível carregar o contador de mensagens.");}
  });
  app.post("/api/messenger/read",requireAuth,async(req,res)=>{
    try{
      const result=await db.query(
        "INSERT INTO anitos_chat_user_read_state(user_id,last_read_at) VALUES($1,now()) ON CONFLICT(user_id) DO UPDATE SET last_read_at=now() RETURNING last_read_at",
        [req.user.id]
      );
      return res.json({readAt:result.rows[0]?.last_read_at||null});
    }catch(err){console.error("[messenger] Falha ao atualizar leitura:",err.message);return sendError(res,500,"Não foi possível atualizar o estado de leitura.");}
  });

  // ANITOPE MSN: o servidor recebe e armazena somente envelopes cifrados.
  app.get("/api/chat/keys/me",requireAuth,async(req,res)=>{
    try{
      const result=await db.query("SELECT public_jwk,signing_jwk,fingerprint FROM anitos_chat_keys WHERE user_id=$1",[req.user.id]);
      return res.json({publicKey:result.rows[0]?.public_jwk||null,signingPublicKey:result.rows[0]?.signing_jwk||null,fingerprint:result.rows[0]?.fingerprint||null});
    }catch(err){console.error("[chat] Falha ao consultar chave:",err.message);return sendError(res,500,"Não foi possível consultar a chave E2EE.");}
  });
  app.put("/api/chat/keys",requireAuth,async(req,res)=>{
    const key=req.body?.publicKey,signingKey=req.body?.signingPublicKey;
    const validPublicJwk=value=>isPlainObject(value)&&value.kty==="EC"&&value.crv==="P-256"&&typeof value.x==="string"&&typeof value.y==="string"&&value.d===undefined&&/^[A-Za-z0-9_-]{43}$/.test(value.x)&&/^[A-Za-z0-9_-]{43}$/.test(value.y);
    if(!hasOnlyKeys(req.body,["publicKey","signingPublicKey"])||!validPublicJwk(key)||!validPublicJwk(signingKey))return sendError(res,400,"As chaves públicas E2EE são inválidas.");
    try{
      const publicJwk={kty:"EC",crv:"P-256",x:key.x,y:key.y,ext:true,key_ops:[]};
      const signingJwk={kty:"EC",crv:"P-256",x:signingKey.x,y:signingKey.y,ext:true,key_ops:["verify"]};
      const fingerprint=crypto.createHash("sha256").update(Buffer.concat([Buffer.from(key.x,"base64url"),Buffer.from(key.y,"base64url"),Buffer.from(signingKey.x,"base64url"),Buffer.from(signingKey.y,"base64url")])).digest("hex");
      await db.query("INSERT INTO anitos_chat_keys(user_id,public_jwk,signing_jwk,fingerprint) VALUES($1,$2,$3,$4) ON CONFLICT(user_id) DO UPDATE SET signing_jwk=COALESCE(anitos_chat_keys.signing_jwk,EXCLUDED.signing_jwk),fingerprint=EXCLUDED.fingerprint WHERE anitos_chat_keys.public_jwk=EXCLUDED.public_jwk AND (anitos_chat_keys.signing_jwk IS NULL OR anitos_chat_keys.signing_jwk=EXCLUDED.signing_jwk)",[req.user.id,JSON.stringify(publicJwk),JSON.stringify(signingJwk),fingerprint]);
      const saved=await db.query("SELECT public_jwk,signing_jwk,fingerprint FROM anitos_chat_keys WHERE user_id=$1",[req.user.id]);
      if(saved.rows[0]?.fingerprint!==fingerprint)return sendError(res,409,"Esta conta já possui outras chaves E2EE. As chaves existentes não foram substituídas.");
      await db.query(
        "INSERT INTO anitos_chat_devices(user_id,device_id,label,public_jwk,signing_jwk,fingerprint) VALUES($1,'legacy-primary','Dispositivo original',$2,$3,$4) "+
        "ON CONFLICT(user_id,device_id) DO UPDATE SET signing_jwk=COALESCE(anitos_chat_devices.signing_jwk,EXCLUDED.signing_jwk),fingerprint=EXCLUDED.fingerprint,last_seen_at=now() "+
        "WHERE anitos_chat_devices.status='active' AND anitos_chat_devices.public_jwk=EXCLUDED.public_jwk AND (anitos_chat_devices.signing_jwk IS NULL OR anitos_chat_devices.signing_jwk=EXCLUDED.signing_jwk)",
        [req.user.id,JSON.stringify(publicJwk),JSON.stringify(signingJwk),fingerprint]
      );
      return res.json({registered:true,publicKey:saved.rows[0].public_jwk,signingPublicKey:saved.rows[0].signing_jwk,fingerprint});
    }catch(err){console.error("[chat] Falha ao registrar chave:",err.message);return sendError(res,500,"Não foi possível registrar a chave E2EE.");}
  });
  // ANITOPE MSN: registro e autorização criptográfica de dispositivos adicionais.
  app.get("/api/chat/devices",requireAuth,async(req,res)=>{
    try{
      const currentDeviceId=typeof req.query.deviceId==="string"?req.query.deviceId:"";
      if(currentDeviceId&&currentDeviceId.length<=128){
        await db.query("UPDATE anitos_chat_devices SET last_seen_at=now(),last_ip=$3 WHERE user_id=$1 AND device_id=$2 AND status='active'",[req.user.id,currentDeviceId,String(req.ip||req.socket?.remoteAddress||"").slice(0,64)||null]);
      }
      const [devices,pairings]=await Promise.all([
        db.query(
          "SELECT device_id,label,public_jwk,signing_jwk,fingerprint,status,created_at,last_seen_at,last_ip,revoked_at "+
          "FROM anitos_chat_devices WHERE user_id=$1 ORDER BY created_at ASC,device_id ASC",[req.user.id]
        ),
        db.query(
          "SELECT id,label,fingerprint,nonce,expires_at,public_jwk,signing_jwk,import_history "+
          "FROM anitos_chat_device_pairings WHERE user_id=$1 AND status='pending' AND expires_at>now() ORDER BY created_at ASC",[req.user.id]
        )
      ]);
      return res.json({devices:devices.rows,pendingPairings:pairings.rows});
    }catch(err){console.error("[chat] Falha ao listar dispositivos:",err.message);return sendError(res,500,"Não foi possível listar os dispositivos.");}
  });

  app.post("/api/chat/devices/pairings",requireAuth,async(req,res)=>{
    const publicKey=req.body?.publicKey,signingKey=req.body?.signingPublicKey;
    const validPublicJwk=value=>isPlainObject(value)&&hasOnlyKeys(value,["kty","crv","x","y","ext","key_ops"])&&value.kty==="EC"&&value.crv==="P-256"&&typeof value.x==="string"&&typeof value.y==="string"&&value.d===undefined&&/^[A-Za-z0-9_-]{43}$/.test(value.x)&&/^[A-Za-z0-9_-]{43}$/.test(value.y);
    if(!hasOnlyKeys(req.body,["publicKey","signingPublicKey","label","importHistory"])||!validPublicJwk(publicKey)||!validPublicJwk(signingKey)||typeof req.body.importHistory!=="boolean")return sendError(res,400,"As chaves públicas do novo dispositivo são inválidas.");
    const label=typeof req.body.label==="string"?req.body.label.replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,80):"Novo dispositivo";
    try{
      const allowed=await consumeRateLimit(db,"chat:device-pair:"+req.user.id,5,60_000);
      if(!allowed)return sendError(res,429,"Muitas solicitações de pareamento. Aguarde um minuto.");
      await db.query("UPDATE anitos_chat_device_pairings SET status='expired' WHERE user_id=$1 AND status='pending' AND expires_at<=now()",[req.user.id]);
      const count=await db.query("SELECT count(*)::int AS total FROM anitos_chat_devices WHERE user_id=$1 AND status='active'",[req.user.id]);
      if(count.rows[0].total>=8)return sendError(res,409,"Esta conta já atingiu o limite de oito dispositivos ativos.");
      const fingerprint=crypto.createHash("sha256").update(Buffer.concat([Buffer.from(publicKey.x,"base64url"),Buffer.from(publicKey.y,"base64url"),Buffer.from(signingKey.x,"base64url"),Buffer.from(signingKey.y,"base64url")])).digest("hex");
      const id=crypto.randomUUID(),nonce=crypto.randomBytes(32).toString("base64url");
      const expiresAt=new Date(Date.now()+5*60_000);
      const saved=await db.query(
        "INSERT INTO anitos_chat_device_pairings(id,user_id,public_jwk,signing_jwk,fingerprint,label,nonce,expires_at,import_history) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,nonce,expires_at,import_history",
        [id,req.user.id,JSON.stringify(publicKey),JSON.stringify(signingKey),fingerprint,label||"Novo dispositivo",nonce,expiresAt,req.body.importHistory]
      );
      return res.status(201).json({pairing:saved.rows[0],fingerprint,publicKey,signingPublicKey:signingKey});
    }catch(err){console.error("[chat] Falha ao iniciar pareamento:",err.message);return sendError(res,500,"Não foi possível iniciar o pareamento.");}
  });

  app.get("/api/chat/devices/pairings/:id",requireAuth,async(req,res)=>{
    try{
      const result=await db.query(
        "SELECT id,status,label,fingerprint,nonce,expires_at,approved_at,new_device_id,encrypted_transfer,public_jwk,signing_jwk,import_history "+
        "FROM anitos_chat_device_pairings WHERE id=$1 AND user_id=$2",[req.params.id,req.user.id]
      );
      if(!result.rows.length)return sendError(res,404,"Solicitação de pareamento não encontrada.");
      const pairing=result.rows[0];
      if(pairing.status==="approved"&&pairing.new_device_id){
        await db.query("UPDATE anitos_chat_devices SET last_seen_at=now(),last_ip=$3 WHERE user_id=$1 AND device_id=$2 AND status='active'",[req.user.id,pairing.new_device_id,String(req.ip||req.socket?.remoteAddress||"").slice(0,64)||null]);
      }
      if(pairing.status==="pending"&&new Date(pairing.expires_at).getTime()<=Date.now()){
        await db.query("UPDATE anitos_chat_device_pairings SET status='expired' WHERE id=$1 AND status='pending'",[pairing.id]);
        pairing.status="expired";
      }
      return res.json({pairing});
    }catch(err){console.error("[chat] Falha ao consultar pareamento:",err.message);return sendError(res,500,"Não foi possível consultar o pareamento.");}
  });

  app.post("/api/chat/devices/pairings/:id/approve",requireAuth,async(req,res)=>{
    const deviceId=typeof req.body?.deviceId==="string"?req.body.deviceId:"";
    const signature=typeof req.body?.signature==="string"?req.body.signature:"";
    const transfer=req.body?.encryptedTransfer;
    const b64=value=>typeof value==="string"&&value.length>=16&&value.length<=2_000_000&&/^[A-Za-z0-9_-]+$/.test(value);
    const validJwk=value=>isPlainObject(value)&&value.kty==="EC"&&value.crv==="P-256"&&typeof value.x==="string"&&typeof value.y==="string"&&value.d===undefined&&/^[A-Za-z0-9_-]{43}$/.test(value.x)&&/^[A-Za-z0-9_-]{43}$/.test(value.y);
    if(!hasOnlyKeys(req.body,["deviceId","signature","encryptedTransfer"])||!deviceId||deviceId.length>128||!b64(signature)||!isPlainObject(transfer)||!hasOnlyKeys(transfer,["version","ephemeralPublicKey","iv","ciphertext"])||transfer.version!==1||!validJwk(transfer.ephemeralPublicKey)||typeof transfer.iv!=="string"||!/^[A-Za-z0-9_-]{16}$/.test(transfer.iv)||!b64(transfer.ciphertext))return sendError(res,400,"A aprovação ou o pacote criptografado é inválido.");
    try{
      const allowed=await consumeRateLimit(db,"chat:device-approve:"+req.user.id,10,60_000);
      if(!allowed)return sendError(res,429,"Muitas aprovações de dispositivos. Aguarde um minuto.");
      const client=await db.connect();
      try{
        await client.query("BEGIN");
        const pairingResult=await client.query("SELECT * FROM anitos_chat_device_pairings WHERE id=$1 AND user_id=$2 FOR UPDATE",[req.params.id,req.user.id]);
        const pairing=pairingResult.rows[0];
        if(!pairing){await client.query("ROLLBACK");return sendError(res,404,"Solicitação de pareamento não encontrada.");}
        if(pairing.status!=="pending"||new Date(pairing.expires_at).getTime()<=Date.now()){
          if(pairing.status==="pending")await client.query("UPDATE anitos_chat_device_pairings SET status='expired' WHERE id=$1",[pairing.id]);
          await client.query("COMMIT");return sendError(res,409,"A solicitação expirou ou já foi utilizada.");
        }
        const approverResult=await client.query("SELECT signing_jwk,status FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 FOR SHARE",[req.user.id,deviceId]);
        const approver=approverResult.rows[0];
        if(!approver||approver.status!=="active"||!approver.signing_jwk){await client.query("ROLLBACK");return sendError(res,403,"Este dispositivo não está autorizado a aprovar pareamentos.");}
        const encryptedTransferHash=crypto.createHash("sha256").update(stableJson(transfer)).digest("hex");
        const document={action:"ANITOPE_MSN_DEVICE_PAIR_V1",userId:req.user.id,challengeId:pairing.id,nonce:pairing.nonce,publicKey:pairing.public_jwk,signingPublicKey:pairing.signing_jwk,fingerprint:pairing.fingerprint,label:pairing.label,expiresAt:new Date(pairing.expires_at).toISOString(),importHistory:pairing.import_history===true,encryptedTransferHash};
        const valid=verifyDeviceSignature(approver.signing_jwk,document,signature);
        if(!valid){await client.query("ROLLBACK");return sendError(res,403,"A assinatura do dispositivo aprovador é inválida.");}
        await client.query("SELECT id FROM anitos_users WHERE id=$1 FOR UPDATE",[req.user.id]);
        const activeCount=await client.query("SELECT count(*)::int AS total FROM anitos_chat_devices WHERE user_id=$1 AND status='active'",[req.user.id]);
        if(activeCount.rows[0].total>=8){await client.query("ROLLBACK");return sendError(res,409,"Esta conta já atingiu o limite de oito dispositivos ativos.");}
        const newDeviceId=crypto.randomUUID();
        const inserted=await client.query(
          "INSERT INTO anitos_chat_devices(user_id,device_id,label,public_jwk,signing_jwk,fingerprint,history_import_enabled) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(user_id,device_id) DO NOTHING RETURNING device_id",
          [req.user.id,newDeviceId,pairing.label,JSON.stringify(pairing.public_jwk),JSON.stringify(pairing.signing_jwk),pairing.fingerprint,pairing.import_history===true]
        );
        if(!inserted.rows.length){await client.query("ROLLBACK");return sendError(res,409,"Este dispositivo já foi cadastrado.");}
        await client.query(
          "UPDATE anitos_chat_device_pairings SET status='approved',approved_by_device_id=$2,new_device_id=$3,approval_signature=$4,encrypted_transfer=$5,approved_at=now() WHERE id=$1",
          [pairing.id,deviceId,newDeviceId,signature,JSON.stringify(transfer)]
        );
        await client.query("COMMIT");
        return res.json({approved:true});
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
    }catch(err){console.error("[chat] Falha ao aprovar dispositivo:",err.message);return sendError(res,500,"Não foi possível aprovar o dispositivo.");}
  });

  app.post("/api/chat/devices/revoke-others",requireAuth,async(req,res)=>{
    const {deviceId,deviceIds,signature}=req.body||{};
    const validIds=Array.isArray(deviceIds)&&deviceIds.length>=1&&deviceIds.length<=7&&deviceIds.every(id=>typeof id==="string"&&id.length>0&&id.length<=128&&id!==deviceId)&&new Set(deviceIds).size===deviceIds.length;
    if(!hasOnlyKeys(req.body,["deviceId","deviceIds","signature"])||typeof deviceId!=="string"||!deviceId||deviceId.length>128||!validIds||typeof signature!=="string"||!/^[A-Za-z0-9_-]{80,100}$/.test(signature))return sendError(res,400,"A solicitação de revogação é inválida.");
    try{
      const allowed=await consumeRateLimit(db,"chat:device-revoke-all:"+req.user.id,5,60_000);
      if(!allowed)return sendError(res,429,"Muitas revogações de dispositivos. Aguarde um minuto.");
      const client=await db.connect();
      try{
        await client.query("BEGIN");
        await client.query("SELECT id FROM anitos_users WHERE id=$1 FOR UPDATE",[req.user.id]);
        const signer=await client.query("SELECT signing_jwk,status FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 FOR UPDATE",[req.user.id,deviceId]);
        if(!signer.rows[0]||signer.rows[0].status!=="active"||!signer.rows[0].signing_jwk){await client.query("ROLLBACK");return sendError(res,403,"Este navegador não está autorizado a revogar dispositivos.");}
        const active=await client.query("SELECT device_id FROM anitos_chat_devices WHERE user_id=$1 AND status='active' ORDER BY device_id FOR UPDATE",[req.user.id]);
        const activeIds=new Set(active.rows.map(row=>row.device_id));
        if(deviceIds.some(id=>!activeIds.has(id))){await client.query("ROLLBACK");return sendError(res,404,"Um dos dispositivos selecionados não está ativo.");}
        if(deviceIds.length!==active.rows.length-1||activeIds.size<2||deviceIds.includes(deviceId)){await client.query("ROLLBACK");return sendError(res,409,"A lista de revogação não corresponde a todos os outros dispositivos ativos.");}
        const document={action:"ANITOPE_MSN_DEVICE_REVOKE_OTHERS_V1",userId:req.user.id,deviceId,deviceIds:deviceIds.slice().sort()};
        if(!verifyDeviceSignature(signer.rows[0].signing_jwk,document,signature)){await client.query("ROLLBACK");return sendError(res,403,"A assinatura da revogação é inválida.");}
        await client.query("UPDATE anitos_chat_devices SET status='revoked',revoked_at=now() WHERE user_id=$1 AND device_id=ANY($2::text[])",[req.user.id,deviceIds]);
        await client.query("DELETE FROM anitos_chat_account_vault_device_envelopes WHERE user_id=$1 AND device_id=ANY($2::text[])",[req.user.id,deviceIds]);
        await client.query("DELETE FROM anitos_chat_message_device_envelopes WHERE user_id=$1 AND device_id=ANY($2::text[])",[req.user.id,deviceIds]);
        await client.query("DELETE FROM anitos_chat_group_message_device_envelopes WHERE user_id=$1 AND device_id=ANY($2::text[])",[req.user.id,deviceIds]);
        await client.query("COMMIT");
        return res.json({revoked:true,revokedDeviceIds:deviceIds});
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
    }catch(err){console.error("[chat] Falha ao revogar outros dispositivos:",err.message);return sendError(res,500,"Não foi possível revogar os outros dispositivos.");}
  });

  app.post("/api/chat/devices/:deviceId/revoke",requireAuth,async(req,res)=>{
    const approverId=typeof req.body?.approverDeviceId==="string"?req.body.approverDeviceId:"";
    const signature=typeof req.body?.signature==="string"?req.body.signature:"";
    if(!hasOnlyKeys(req.body,["approverDeviceId","signature"])||!approverId||approverId.length>128||typeof signature!=="string"||!/^[A-Za-z0-9_-]{80,100}$/.test(signature))return sendError(res,400,"A solicitação de revogação é inválida.");
    try{
      const allowed=await consumeRateLimit(db,"chat:device-revoke:"+req.user.id,5,60_000);
      if(!allowed)return sendError(res,429,"Muitas revogações de dispositivos. Aguarde um minuto.");
      const client=await db.connect();
      try{
        await client.query("BEGIN");
        await client.query("SELECT id FROM anitos_users WHERE id=$1 FOR UPDATE",[req.user.id]);
        const vault=await client.query("SELECT current_key_version FROM anitos_chat_account_vaults WHERE user_id=$1 FOR UPDATE",[req.user.id]);
        if(vault.rows.length){await client.query("ROLLBACK");return sendError(res,409,"Esta conta usa EDWARD Account Vault. A revogação exige rotação da chave de arquivo; use o fluxo de rotação do Vault.");}
        const target=await client.query("SELECT device_id,status FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 FOR UPDATE",[req.user.id,req.params.deviceId]);
        const approver=await client.query("SELECT signing_jwk,status FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 FOR SHARE",[req.user.id,approverId]);
        if(!target.rows[0]||target.rows[0].status!=="active"){await client.query("ROLLBACK");return sendError(res,404,"Dispositivo ativo não encontrado.");}
        if(!approver.rows[0]||approver.rows[0].status!=="active"||!approver.rows[0].signing_jwk){await client.query("ROLLBACK");return sendError(res,403,"O dispositivo aprovador não está autorizado.");}
        if(req.params.deviceId===approverId){await client.query("ROLLBACK");return sendError(res,400,"Use outro dispositivo ativo para revogar este dispositivo.");}
        const count=await client.query("SELECT count(*)::int AS total FROM anitos_chat_devices WHERE user_id=$1 AND status='active'",[req.user.id]);
        if(count.rows[0].total<=1){await client.query("ROLLBACK");return sendError(res,409,"A conta precisa manter ao menos um dispositivo ativo.");}
        const document={action:"ANITOPE_MSN_DEVICE_REVOKE_V1",userId:req.user.id,targetDeviceId:req.params.deviceId,approverDeviceId:approverId};
        const valid=verifyDeviceSignature(approver.rows[0].signing_jwk,document,signature);
        if(!valid){await client.query("ROLLBACK");return sendError(res,403,"A assinatura da revogação é inválida.");}
        await client.query("UPDATE anitos_chat_devices SET status='revoked',revoked_at=now() WHERE user_id=$1 AND device_id=$2",[req.user.id,req.params.deviceId]);
        await client.query("COMMIT");
        return res.json({revoked:true});
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
    }catch(err){console.error("[chat] Falha ao revogar dispositivo:",err.message);return sendError(res,500,"Não foi possível revogar o dispositivo.");}
  });

  // EDWARD Account Vault: ciphertext-only account archive key management.
  app.get("/api/chat/account-vault",requireAuth,async(req,res)=>{
    const deviceId=typeof req.query.deviceId==="string"?req.query.deviceId:"";
    if(!deviceId||deviceId.length>128)return sendError(res,400,"Dispositivo inválido.");
    try{
      const device=await db.query("SELECT 1 FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 AND status='active'",[req.user.id,deviceId]);
      if(!device.rows.length)return sendError(res,403,"Este dispositivo não está ativo.");
      const result=await db.query(
        "SELECT v.vault_version,v.current_key_version,k.key_version,k.recovery_wrap,e.envelope "+
        "FROM anitos_chat_account_vaults v "+
        "JOIN anitos_chat_account_vault_key_versions k ON k.user_id=v.user_id "+
        "LEFT JOIN anitos_chat_account_vault_device_envelopes e ON e.user_id=v.user_id AND e.key_version=k.key_version AND e.device_id=$2 "+
        "WHERE v.user_id=$1 ORDER BY k.key_version ASC",[req.user.id,deviceId]
      );
      if(!result.rows.length)return res.json({exists:false});
      const first=result.rows[0];
      return res.json({exists:true,vaultVersion:first.vault_version,keyVersion:first.current_key_version,keyVersions:result.rows.map(row=>({keyVersion:row.key_version,recoveryWrap:row.recovery_wrap,deviceEnvelope:row.envelope||null}))});
    }catch(err){console.error("[chat] Falha ao consultar Account Vault:",err.message);return sendError(res,500,"Não foi possível consultar o Account Vault.");}
  });

  app.post("/api/chat/account-vault/password-wraps",requireAuth,async(req,res)=>{
    const {deviceId,wraps,recoveryProof,signature}=req.body||{};
    const valid=Array.isArray(wraps)&&wraps.length>=1&&wraps.length<=MAX_RECOVERY_EPOCHS&&
      wraps.every(item=>isPlainObject(item)&&hasOnlyKeys(item,["keyVersion","recoveryWrap"])&&Number.isSafeInteger(item.keyVersion)&&item.keyVersion>0&&isRecoveryWrap(item.recoveryWrap)&&item.recoveryWrap.kdf==="ACCOUNT-PASSWORD-PBKDF2-SHA256")&&
      new Set(wraps.map(item=>item.keyVersion)).size===wraps.length;
    if(!hasOnlyKeys(req.body,["deviceId","wraps","recoveryProof","signature"])||typeof deviceId!=="string"||!deviceId||deviceId.length>128||!valid||typeof recoveryProof!=="string"||! /^[A-Za-z0-9_-]{43}$/.test(recoveryProof)||typeof signature!=="string"||!/^([A-Za-z0-9_-]{80,100})$/.test(signature))
      return sendError(res,400,"Os novos envelopes de senha do Account Vault são inválidos.");
    try{
      const client=await db.connect();
      try{
        await client.query("BEGIN");
        await client.query("SELECT id FROM anitos_users WHERE id=$1 FOR UPDATE",[req.user.id]);
        const signer=await client.query("SELECT signing_jwk,status FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 FOR SHARE",[req.user.id,deviceId]);
        if(!signer.rows[0]||signer.rows[0].status!=="active"||!signer.rows[0].signing_jwk){await client.query("ROLLBACK");return sendError(res,403,"O dispositivo solicitante não está ativo.");}
        const vault=await client.query("SELECT recovery_verifier FROM anitos_chat_account_vaults WHERE user_id=$1 FOR UPDATE",[req.user.id]);
        const storedProof=Buffer.from(vault.rows[0]?.recovery_verifier||"","base64url"),providedProof=Buffer.from(recoveryProof,"base64url");
        if(!storedProof.length||storedProof.length!==providedProof.length||!crypto.timingSafeEqual(storedProof,providedProof)){await client.query("ROLLBACK");return sendError(res,403,"A prova da chave atual do Vault é inválida.");}
        const existing=await client.query("SELECT key_version FROM anitos_chat_account_vault_key_versions WHERE user_id=$1 ORDER BY key_version FOR UPDATE",[req.user.id]);
        const expected=existing.rows.map(row=>row.key_version),provided=wraps.map(item=>item.keyVersion).sort((a,b)=>a-b);
        if(expected.length!==provided.length||expected.some((value,index)=>value!==provided[index])){await client.query("ROLLBACK");return sendError(res,409,"A migração precisa incluir todas as épocas existentes do Vault.");}
        const document={action:"ANITOPE_ACCOUNT_VAULT_PASSWORD_MIGRATE_V1",userId:req.user.id,deviceId,wraps:wraps.slice().sort((a,b)=>a.keyVersion-b.keyVersion),recoveryProof};
        if(!verifyVaultSignature(signer.rows[0].signing_jwk,document,signature)){await client.query("ROLLBACK");return sendError(res,403,"A assinatura da migração de recuperação é inválida.");}
        for(const item of wraps)await client.query("UPDATE anitos_chat_account_vault_key_versions SET recovery_wrap=$3 WHERE user_id=$1 AND key_version=$2",[req.user.id,item.keyVersion,JSON.stringify(item.recoveryWrap)]);
        await client.query("COMMIT");
        return res.json({migrated:true,epochs:wraps.length});
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
    }catch(err){console.error("[chat] Falha ao migrar proteção do Vault:",err.message);return sendError(res,500,"Não foi possível vincular a recuperação do Vault à conta.");}
  });

  app.post("/api/chat/account-vault/bootstrap",requireAuth,async(req,res)=>{
    const {deviceId,keyVersion,recoveryWrap,deviceEnvelope,recoveryProof,signature}=req.body||{};
    if(!hasOnlyKeys(req.body,["deviceId","keyVersion","recoveryWrap","deviceEnvelope","recoveryProof","signature"])||
      typeof deviceId!=="string"||!deviceId||deviceId.length>128||keyVersion!==1||
      !isRecoveryWrap(recoveryWrap)||!isDeviceEnvelope(deviceEnvelope)||
      typeof recoveryProof!=="string"||! /^[A-Za-z0-9_-]{43}$/.test(recoveryProof)||
      typeof signature!=="string"||!/^([A-Za-z0-9_-]{80,100})$/.test(signature))
      return sendError(res,400,"Os dados de inicialização do Account Vault são inválidos.");
    try{
      const client=await db.connect();
      try{
        await client.query("BEGIN");
        await client.query("SELECT id FROM anitos_users WHERE id=$1 FOR UPDATE",[req.user.id]);
        const device=await client.query("SELECT signing_jwk,status FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 FOR UPDATE",[req.user.id,deviceId]);
        if(!device.rows[0]||device.rows[0].status!=="active"||!device.rows[0].signing_jwk){await client.query("ROLLBACK");return sendError(res,403,"O dispositivo não está autorizado para inicializar o Vault.");}
        const exists=await client.query("SELECT current_key_version FROM anitos_chat_account_vaults WHERE user_id=$1 FOR UPDATE",[req.user.id]);
        if(exists.rows.length){await client.query("ROLLBACK");return sendError(res,409,"O Account Vault já foi inicializado.");}
        const document={action:"ANITOPE_ACCOUNT_VAULT_BOOTSTRAP_V1",userId:req.user.id,deviceId,keyVersion,recoveryWrap,deviceEnvelope,recoveryProof};
        if(!verifyVaultSignature(device.rows[0].signing_jwk,document,signature)){await client.query("ROLLBACK");return sendError(res,403,"A assinatura de inicialização do Vault é inválida.");}
        await client.query("INSERT INTO anitos_chat_account_vaults(user_id,vault_version,current_key_version,recovery_verifier) VALUES($1,1,1,$2)",[req.user.id,recoveryProof]);
        await client.query("INSERT INTO anitos_chat_account_vault_key_versions(user_id,key_version,recovery_wrap) VALUES($1,1,$2)",[req.user.id,JSON.stringify(recoveryWrap)]);
        await client.query("INSERT INTO anitos_chat_account_vault_device_envelopes(user_id,device_id,key_version,envelope) VALUES($1,$2,1,$3)",[req.user.id,deviceId,JSON.stringify(deviceEnvelope)]);
        await client.query("COMMIT");
        return res.json({created:true,keyVersion:1});
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
    }catch(err){console.error("[chat] Falha ao inicializar Account Vault:",err.message);return sendError(res,500,"Não foi possível inicializar o Account Vault.");}
  });

  app.get("/api/chat/account-vault/recovery",requireAuth,async(req,res)=>{
    try{
      const vault=await db.query("SELECT v.vault_version,v.current_key_version,k.key_version,k.recovery_wrap FROM anitos_chat_account_vaults v JOIN anitos_chat_account_vault_key_versions k ON k.user_id=v.user_id WHERE v.user_id=$1 ORDER BY k.key_version ASC",[req.user.id]);
      if(!vault.rows.length)return sendError(res,404,"O Account Vault ainda não foi inicializado nesta conta.");
      return res.json({exists:true,keyVersion:vault.rows[0].current_key_version,keyVersions:vault.rows.map(row=>({keyVersion:row.key_version,recoveryWrap:row.recovery_wrap}))});
    }catch(err){console.error("[chat] Falha ao consultar recuperação do Vault:",err.message);return sendError(res,500,"Não foi possível consultar a recuperação do Vault.");}
  });

  app.post("/api/chat/account-vault/recover-device",requireAuth,async(req,res)=>{
    const {deviceId,publicKey,signingPublicKey,label,fingerprint,expectedKeyVersion,keyVersion,recoveryProof,nextRecoveryProof,recoveryWrap,deviceEnvelopes,signature}=req.body||{};
    const validLabel=typeof label==="string"&&label.length>=1&&label.length<=80;
    const validEntries=Array.isArray(deviceEnvelopes)&&deviceEnvelopes.length>=1&&deviceEnvelopes.length<=MAX_RECOVERY_EPOCHS&&deviceEnvelopes.every(item=>isPlainObject(item)&&hasOnlyKeys(item,["keyVersion","envelope"])&&Number.isSafeInteger(item.keyVersion)&&item.keyVersion>0&&isDeviceEnvelope(item.envelope))&&new Set(deviceEnvelopes.map(item=>item.keyVersion)).size===deviceEnvelopes.length;
    if(!hasOnlyKeys(req.body,["deviceId","publicKey","signingPublicKey","label","fingerprint","expectedKeyVersion","keyVersion","recoveryProof","nextRecoveryProof","recoveryWrap","deviceEnvelopes","signature"])||
      typeof deviceId!=="string"||!deviceId||deviceId.length>128||!isP256PublicJwk(publicKey)||!isP256PublicJwk(signingPublicKey)||
      !validLabel||typeof fingerprint!=="string"||!/^[a-f0-9]{64}$/.test(fingerprint)||
      !Number.isSafeInteger(expectedKeyVersion)||expectedKeyVersion<1||keyVersion!==expectedKeyVersion+1||
      typeof recoveryProof!=="string"||! /^[A-Za-z0-9_-]{43}$/.test(recoveryProof)||
      typeof nextRecoveryProof!=="string"||! /^[A-Za-z0-9_-]{43}$/.test(nextRecoveryProof)||
      !isRecoveryWrap(recoveryWrap)||!validEntries||
      typeof signature!=="string"||!/^([A-Za-z0-9_-]{80,100})$/.test(signature))
      return sendError(res,400,"Os dados de recuperação e cadastro do dispositivo são inválidos.");
    try{
      const allowed=await consumeRateLimit(db,"chat:vault-recover:"+req.user.id,5,60*60_000);
      if(!allowed)return sendError(res,429,"Muitas tentativas de recuperação. Aguarde uma hora.");
      const client=await db.connect();
      try{
        await client.query("BEGIN");
        await client.query("SELECT id FROM anitos_users WHERE id=$1 FOR UPDATE",[req.user.id]);
        const vault=await client.query("SELECT current_key_version,recovery_verifier FROM anitos_chat_account_vaults WHERE user_id=$1 FOR UPDATE",[req.user.id]);
        if(!vault.rows[0]||vault.rows[0].current_key_version!==expectedKeyVersion||!vault.rows[0].recovery_verifier){await client.query("ROLLBACK");return sendError(res,409,"A recuperação do Vault não está disponível ou a versão mudou.");}
        const expectedFingerprint=crypto.createHash("sha256").update(Buffer.concat([Buffer.from(publicKey.x,"base64url"),Buffer.from(publicKey.y,"base64url"),Buffer.from(signingPublicKey.x,"base64url"),Buffer.from(signingPublicKey.y,"base64url")])).digest("hex");
        if(expectedFingerprint!==fingerprint){await client.query("ROLLBACK");return sendError(res,400,"A fingerprint do novo dispositivo é inválida.");}
        const stored=Buffer.from(vault.rows[0].recovery_verifier,"base64url"),provided=Buffer.from(recoveryProof,"base64url");
        if(stored.length!==provided.length||!crypto.timingSafeEqual(stored,provided)){await client.query("ROLLBACK");return sendError(res,403,"O código de recuperação não foi validado.");}
        const versions=await client.query("SELECT key_version FROM anitos_chat_account_vault_key_versions WHERE user_id=$1 ORDER BY key_version",[req.user.id]);
        if(versions.rows.length>=MAX_RECOVERY_EPOCHS){await client.query("ROLLBACK");return sendError(res,409,"O Vault atingiu o limite seguro de épocas recuperáveis. É necessária uma migração de formato antes de novas rotações.");}
        const expectedVersions=[...versions.rows.map(row=>row.key_version),keyVersion].sort((a,b)=>a-b);
        const suppliedVersions=deviceEnvelopes.map(item=>item.keyVersion).sort((a,b)=>a-b);
        if(expectedVersions.length!==suppliedVersions.length||expectedVersions.some((value,index)=>value!==suppliedVersions[index])){await client.query("ROLLBACK");return sendError(res,409,"A recuperação precisa incluir envelopes para todas as épocas do arquivo.");}
        const document={action:"ANITOPE_ACCOUNT_VAULT_RECOVER_DEVICE_V1",userId:req.user.id,deviceId,publicKey,signingPublicKey,label,fingerprint,expectedKeyVersion,keyVersion,recoveryProof,nextRecoveryProof,recoveryWrap,deviceEnvelopes};
        if(!verifyVaultSignature(signingPublicKey,document,signature)){await client.query("ROLLBACK");return sendError(res,403,"A assinatura de recuperação do novo dispositivo é inválida.");}
        await client.query("UPDATE anitos_chat_devices SET status='revoked',revoked_at=now() WHERE user_id=$1 AND status='active'",[req.user.id]);
        const inserted=await client.query("INSERT INTO anitos_chat_devices(user_id,device_id,label,public_jwk,signing_jwk,fingerprint,history_import_enabled) VALUES($1,$2,$3,$4,$5,$6,true) ON CONFLICT(user_id,device_id) DO NOTHING RETURNING device_id",[req.user.id,deviceId,label,JSON.stringify(publicKey),JSON.stringify(signingPublicKey),fingerprint]);
        if(!inserted.rows.length){await client.query("ROLLBACK");return sendError(res,409,"O novo dispositivo já está cadastrado.");}
        await client.query("INSERT INTO anitos_chat_account_vault_key_versions(user_id,key_version,recovery_wrap) VALUES($1,$2,$3)",[req.user.id,keyVersion,JSON.stringify(recoveryWrap)]);
        for(const item of deviceEnvelopes)await client.query("INSERT INTO anitos_chat_account_vault_device_envelopes(user_id,device_id,key_version,envelope) VALUES($1,$2,$3,$4)",[req.user.id,deviceId,item.keyVersion,JSON.stringify(item.envelope)]);
        await client.query("UPDATE anitos_chat_account_vaults SET current_key_version=$2,recovery_verifier=$3,updated_at=now() WHERE user_id=$1",[req.user.id,keyVersion,nextRecoveryProof]);
        await client.query("COMMIT");
        return res.json({recovered:true,deviceId,keyVersion,revokedPreviousDevices:true});
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
    }catch(err){console.error("[chat] Falha ao recuperar dispositivos do Vault:",err.message);return sendError(res,500,"Não foi possível recuperar a conta EDWARD.");}
  });

  app.post("/api/chat/account-vault/device-envelope",requireAuth,async(req,res)=>{
    const {deviceId,keyVersion,envelope,signature}=req.body||{};
    if(!hasOnlyKeys(req.body,["deviceId","keyVersion","envelope","signature"])||
      typeof deviceId!=="string"||!deviceId||deviceId.length>128||
      !Number.isSafeInteger(keyVersion)||keyVersion<1||!isDeviceEnvelope(envelope)||
      typeof signature!=="string"||!/^([A-Za-z0-9_-]{80,100})$/.test(signature))
      return sendError(res,400,"O envelope de dispositivo do Vault é inválido.");
    try{
      const client=await db.connect();
      try{
        await client.query("BEGIN");
        const vault=await client.query("SELECT current_key_version FROM anitos_chat_account_vaults WHERE user_id=$1 FOR UPDATE",[req.user.id]);
        const epoch=await client.query("SELECT 1 FROM anitos_chat_account_vault_key_versions WHERE user_id=$1 AND key_version=$2",[req.user.id,keyVersion]);
        if(!vault.rows[0]||!epoch.rows.length){await client.query("ROLLBACK");return sendError(res,409,"A versão solicitada do Vault não existe.");}
        const device=await client.query("SELECT signing_jwk,status FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 FOR UPDATE",[req.user.id,deviceId]);
        if(!device.rows[0]||device.rows[0].status!=="active"||!device.rows[0].signing_jwk){await client.query("ROLLBACK");return sendError(res,403,"Este dispositivo não está ativo.");}
        const document={action:"ANITOPE_ACCOUNT_VAULT_DEVICE_ENVELOPE_V1",userId:req.user.id,deviceId,keyVersion,envelope};
        if(!verifyVaultSignature(device.rows[0].signing_jwk,document,signature)){await client.query("ROLLBACK");return sendError(res,403,"A assinatura do envelope do Vault é inválida.");}
        await client.query("INSERT INTO anitos_chat_account_vault_device_envelopes(user_id,device_id,key_version,envelope) VALUES($1,$2,$3,$4) ON CONFLICT(user_id,device_id,key_version) DO UPDATE SET envelope=EXCLUDED.envelope,created_at=now()",[req.user.id,deviceId,keyVersion,JSON.stringify(envelope)]);
        await client.query("COMMIT");
        return res.json({saved:true,keyVersion});
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
    }catch(err){console.error("[chat] Falha ao salvar envelope do Vault:",err.message);return sendError(res,500,"Não foi possível salvar o envelope deste dispositivo.");}
  });

  app.post("/api/chat/account-vault/rotate",requireAuth,async(req,res)=>{
    const {deviceId,expectedKeyVersion,keyVersion,recoveryWrap,deviceEnvelopes,revokedDeviceId=null,recoveryProof,previousRecoveryProof,signature}=req.body||{};
    const validEntries=Array.isArray(deviceEnvelopes)&&deviceEnvelopes.length>=1&&deviceEnvelopes.length<=8&&
      deviceEnvelopes.every(item=>isPlainObject(item)&&hasOnlyKeys(item,["deviceId","envelope"])&&typeof item.deviceId==="string"&&item.deviceId.length>0&&item.deviceId.length<=128&&isDeviceEnvelope(item.envelope))&&
      new Set(deviceEnvelopes.map(item=>item.deviceId)).size===deviceEnvelopes.length;
    if(!hasOnlyKeys(req.body,["deviceId","expectedKeyVersion","keyVersion","recoveryWrap","deviceEnvelopes","revokedDeviceId","recoveryProof","previousRecoveryProof","signature"])||
      typeof deviceId!=="string"||!deviceId||deviceId.length>128||
      !Number.isSafeInteger(expectedKeyVersion)||expectedKeyVersion<1||keyVersion!==expectedKeyVersion+1||
      !isRecoveryWrap(recoveryWrap)||typeof recoveryProof!=="string"||! /^[A-Za-z0-9_-]{43}$/.test(recoveryProof)||typeof previousRecoveryProof!=="string"||! /^[A-Za-z0-9_-]{43}$/.test(previousRecoveryProof)||!validEntries||
      (revokedDeviceId!==null&&(typeof revokedDeviceId!=="string"||!revokedDeviceId||revokedDeviceId.length>128||revokedDeviceId===deviceId))||
      typeof signature!=="string"||!/^([A-Za-z0-9_-]{80,100})$/.test(signature))
      return sendError(res,400,"Os dados de rotação do Account Vault são inválidos.");
    try{
      const allowed=await consumeRateLimit(db,"chat:vault-rotate:"+req.user.id,5,60_000);
      if(!allowed)return sendError(res,429,"Muitas rotações do Account Vault. Aguarde um minuto.");
      const client=await db.connect();
      try{
        await client.query("BEGIN");
        await client.query("SELECT id FROM anitos_users WHERE id=$1 FOR UPDATE",[req.user.id]);
        const vault=await client.query("SELECT current_key_version,recovery_verifier FROM anitos_chat_account_vaults WHERE user_id=$1 FOR UPDATE",[req.user.id]);
        if(!vault.rows[0]||vault.rows[0].current_key_version!==expectedKeyVersion){await client.query("ROLLBACK");return sendError(res,409,"A versão do Vault mudou. Recarregue e tente novamente.");}
        const storedRecovery=Buffer.from(vault.rows[0].recovery_verifier||"","base64url"),providedRecovery=Buffer.from(previousRecoveryProof,"base64url");
        if(!storedRecovery.length||storedRecovery.length!==providedRecovery.length||!crypto.timingSafeEqual(storedRecovery,providedRecovery)){await client.query("ROLLBACK");return sendError(res,403,"A prova da chave de recuperação atual é inválida.");}
        const epochCount=await client.query("SELECT COUNT(*)::int AS count FROM anitos_chat_account_vault_key_versions WHERE user_id=$1",[req.user.id]);
        if(Number(epochCount.rows[0]?.count||0)>=MAX_RECOVERY_EPOCHS){await client.query("ROLLBACK");return sendError(res,409,"O Vault atingiu o limite seguro de épocas recuperáveis. É necessária uma migração de formato antes de novas rotações.");}
        const signer=await client.query("SELECT signing_jwk,status FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 FOR SHARE",[req.user.id,deviceId]);
        if(!signer.rows[0]||signer.rows[0].status!=="active"||!signer.rows[0].signing_jwk){await client.query("ROLLBACK");return sendError(res,403,"O dispositivo solicitante não está ativo.");}
        const active=await client.query("SELECT device_id FROM anitos_chat_devices WHERE user_id=$1 AND status='active' ORDER BY device_id",[req.user.id]);
        if(revokedDeviceId&&!active.rows.some(row=>row.device_id===revokedDeviceId)){await client.query("ROLLBACK");return sendError(res,404,"O dispositivo a revogar não está ativo.");}
        const expected=active.rows.filter(row=>row.device_id!==revokedDeviceId).map(row=>row.device_id).sort();
        const supplied=deviceEnvelopes.map(item=>item.deviceId).sort();
        if(expected.length!==supplied.length||expected.some((id,index)=>id!==supplied[index])){await client.query("ROLLBACK");return sendError(res,409,"Os envelopes não correspondem exatamente aos dispositivos que permanecerão ativos.");}
        const document=vaultMutationDocument({action:"ANITOPE_ACCOUNT_VAULT_ROTATE_V1",userId:req.user.id,deviceId,keyVersion,recoveryWrap,deviceEnvelopes,revokedDeviceId,recoveryProof,previousRecoveryProof});
        if(!verifyVaultSignature(signer.rows[0].signing_jwk,document,signature)){await client.query("ROLLBACK");return sendError(res,403,"A assinatura da rotação do Vault é inválida.");}
        await client.query("INSERT INTO anitos_chat_account_vault_key_versions(user_id,key_version,recovery_wrap) VALUES($1,$2,$3)",[req.user.id,keyVersion,JSON.stringify(recoveryWrap)]);
        for(const item of deviceEnvelopes)await client.query("INSERT INTO anitos_chat_account_vault_device_envelopes(user_id,device_id,key_version,envelope) VALUES($1,$2,$3,$4)",[req.user.id,item.deviceId,keyVersion,JSON.stringify(item.envelope)]);
        await client.query("UPDATE anitos_chat_account_vaults SET current_key_version=$2,recovery_verifier=$3,updated_at=now() WHERE user_id=$1",[req.user.id,keyVersion,recoveryProof]);
        if(revokedDeviceId)await client.query("UPDATE anitos_chat_devices SET status='revoked',revoked_at=now() WHERE user_id=$1 AND device_id=$2",[req.user.id,revokedDeviceId]);
        await client.query("COMMIT");
        return res.json({rotated:true,keyVersion,revoked:!!revokedDeviceId});
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
    }catch(err){console.error("[chat] Falha ao rotacionar Account Vault:",err.message);return sendError(res,500,"Não foi possível rotacionar o Account Vault.");}
  });

  // Account archive envelopes: one opaque archive-key envelope per account and message.
  app.post("/api/chat/account-vault/archive/private",requireAuth,async(req,res)=>{
    const entries=req.body?.envelopes;
    const validEntry=e=>isPlainObject(e)&&hasOnlyKeys(e,["messageId","keyVersion","iv","ciphertext","signature"])&&typeof e.messageId==="string"&&e.messageId.length>0&&e.messageId.length<=128&&Number.isSafeInteger(e.keyVersion)&&e.keyVersion>0&&typeof e.iv==="string"&&/^[A-Za-z0-9_-]{16}$/.test(e.iv)&&typeof e.ciphertext==="string"&&/^[A-Za-z0-9_-]{64,4096}$/.test(e.ciphertext)&&typeof e.signature==="string"&&/^[A-Za-z0-9_-]{80,100}$/.test(e.signature);
    if(!hasOnlyKeys(req.body,["deviceId","envelopes"])||typeof req.body.deviceId!=="string"||!req.body.deviceId||req.body.deviceId.length>128||!Array.isArray(entries)||entries.length<1||entries.length>50||!entries.every(validEntry)||new Set(entries.map(e=>e.messageId)).size!==entries.length)return sendError(res,400,"Os envelopes de arquivo privados são inválidos.");
    try{
      const allowed=await consumeRateLimit(db,"chat:vault-archive-private:"+req.user.id,500,60_000);
      if(!allowed)return sendError(res,429,"Muitas operações de arquivo privado. Aguarde um minuto.");
      const device=await db.query("SELECT signing_jwk,status FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2",[req.user.id,req.body.deviceId]);
      if(!device.rows[0]||device.rows[0].status!=="active"||!device.rows[0].signing_jwk)return sendError(res,403,"Este dispositivo não está ativo.");
      const ids=entries.map(e=>e.messageId);
      const accessible=await db.query("SELECT m.id FROM anitos_chat_messages m JOIN friendships f ON ((f.user_id_1=m.sender_id AND f.user_id_2=m.recipient_id) OR (f.user_id_1=m.recipient_id AND f.user_id_2=m.sender_id)) WHERE m.id=ANY($1::text[]) AND (m.sender_id=$2 OR m.recipient_id=$2) AND f.status='accepted'",[ids,req.user.id]);
      if(accessible.rows.length!==ids.length)return sendError(res,403,"Uma ou mais mensagens não pertencem ao histórico acessível desta conta.");
      for(const entry of entries){
        const document={action:"ANITOPE_ACCOUNT_VAULT_PRIVATE_ARCHIVE_ENVELOPE_V1",userId:req.user.id,messageId:entry.messageId,keyVersion:entry.keyVersion,iv:entry.iv,ciphertext:entry.ciphertext};
        if(!verifyVaultSignature(device.rows[0].signing_jwk,document,entry.signature))return sendError(res,403,"A assinatura de um envelope privado do arquivo é inválida.");
      }
      const client=await db.connect();
      try{
        await client.query("BEGIN");
        const vault=await client.query("SELECT current_key_version FROM anitos_chat_account_vaults WHERE user_id=$1 FOR SHARE",[req.user.id]);
        if(!vault.rows[0]||entries.some(e=>e.keyVersion!==vault.rows[0].current_key_version)){await client.query("ROLLBACK");return sendError(res,409,"A versão do Account Vault mudou.");}
        for(const entry of entries){
          const envelope={version:1,keyVersion:entry.keyVersion,iv:entry.iv,ciphertext:entry.ciphertext,sourceDeviceId:req.body.deviceId,signature:entry.signature};
          await client.query("INSERT INTO anitos_chat_message_archive_envelopes(message_id,user_id,key_version,envelope) VALUES($1,$2,$3,$4) ON CONFLICT(message_id,user_id,key_version) DO UPDATE SET envelope=EXCLUDED.envelope,created_at=now()",[entry.messageId,req.user.id,entry.keyVersion,JSON.stringify(envelope)]);
        }
        await client.query("COMMIT");
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
      return res.json({saved:entries.length});
    }catch(err){console.error("[chat] Falha ao salvar arquivo privado:",err.message);return sendError(res,500,"Não foi possível salvar os envelopes do arquivo privado.");}
  });

  app.get("/api/chat/account-vault/archive/private/:username/:deviceId",requireAuth,async(req,res)=>{
    try{
      const target=await findSocialUser(req.params.username);
      if(!target||target.id===req.user.id)return sendError(res,404,"Conversa não encontrada.");
      const relation=await getFriendship(req.user.id,target.id);
      if(!relation||relation.status!=="accepted")return sendError(res,403,"O histórico está disponível somente entre amigos.");
      const device=await db.query("SELECT signing_jwk,history_import_enabled,created_at FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 AND status='active'",[req.user.id,req.params.deviceId]);
      if(!device.rows.length||!device.rows[0].signing_jwk)return sendError(res,403,"Este dispositivo não está ativo.");
      const signature=typeof req.query.signature==="string"?req.query.signature:"";
      const readDocument={action:"ANITOPE_ACCOUNT_VAULT_ARCHIVE_READ_PRIVATE_V1",userId:req.user.id,deviceId:req.params.deviceId,conversationUserId:target.id};
      if(!verifyDeviceSignature(device.rows[0].signing_jwk,readDocument,signature))return sendError(res,403,"A assinatura de leitura do arquivo privado é inválida.");
      const limit=Math.min(500,Math.max(1,Number.parseInt(req.query.limit,10)||200));
      const beforeAt=typeof req.query.beforeAt==="string"?req.query.beforeAt:null;
      const beforeId=typeof req.query.beforeId==="string"?req.query.beforeId:null;
      const beforeVersion=Number.parseInt(req.query.beforeVersion,10)||0;
      if((beforeAt&&!Number.isFinite(Date.parse(beforeAt)))||(beforeAt&&(!beforeId||beforeId.length>128||beforeVersion<1))||(!beforeAt&&(beforeId||beforeVersion)))return sendError(res,400,"O cursor do arquivo privado é inválido.");
      const result=await db.query("SELECT e.message_id,e.key_version,e.envelope,m.created_at FROM anitos_chat_message_archive_envelopes e JOIN anitos_chat_messages m ON m.id=e.message_id WHERE e.user_id=$1 AND ((m.sender_id=$1 AND m.recipient_id=$2) OR (m.sender_id=$2 AND m.recipient_id=$1)) AND ($4::boolean=true OR m.created_at>=$3) AND ($5::timestamptz IS NULL OR (m.created_at,e.message_id,e.key_version)>($5::timestamptz,$6::text,$7::int)) ORDER BY m.created_at ASC,e.message_id ASC,e.key_version ASC LIMIT $8",[req.user.id,target.id,device.rows[0].created_at,device.rows[0].history_import_enabled,beforeAt,beforeId,beforeVersion,limit+1]);
      const hasMore=result.rows.length>limit,rows=hasMore?result.rows.slice(0,limit):result.rows,last=rows[rows.length-1];
      return res.json({envelopes:rows.map(({message_id,key_version,envelope})=>({message_id,key_version,envelope})),hasMore,nextCursor:hasMore&&last?{beforeAt:last.created_at,beforeId:last.message_id,beforeVersion:last.key_version}:null});
    }catch(err){console.error("[chat] Falha ao carregar arquivo privado:",err.message);return sendError(res,500,"Não foi possível carregar o arquivo privado.");}
  });

  app.post("/api/chat/account-vault/archive/groups/:groupId",requireAuth,async(req,res)=>{
    const entries=req.body?.envelopes;
    const validEntry=e=>isPlainObject(e)&&hasOnlyKeys(e,["messageId","keyVersion","iv","ciphertext","signature"])&&typeof e.messageId==="string"&&e.messageId.length>0&&e.messageId.length<=128&&Number.isSafeInteger(e.keyVersion)&&e.keyVersion>0&&typeof e.iv==="string"&&/^[A-Za-z0-9_-]{16}$/.test(e.iv)&&typeof e.ciphertext==="string"&&/^[A-Za-z0-9_-]{64,4096}$/.test(e.ciphertext)&&typeof e.signature==="string"&&/^[A-Za-z0-9_-]{80,100}$/.test(e.signature);
    if(!hasOnlyKeys(req.body,["deviceId","envelopes"])||typeof req.body.deviceId!=="string"||!req.body.deviceId||req.body.deviceId.length>128||!Array.isArray(entries)||entries.length<1||entries.length>50||!entries.every(validEntry)||new Set(entries.map(e=>e.messageId)).size!==entries.length)return sendError(res,400,"Os envelopes de arquivo do grupo são inválidos.");
    try{
      const allowed=await consumeRateLimit(db,"chat:vault-archive-group:"+req.user.id,500,60_000);
      if(!allowed)return sendError(res,429,"Muitas operações de arquivo de grupo. Aguarde um minuto.");
      const member=await db.query("SELECT 1 FROM anitos_chat_group_members WHERE group_id=$1 AND user_id=$2",[req.params.groupId,req.user.id]);
      if(!member.rows.length)return sendError(res,404,"Grupo não encontrado.");
      const device=await db.query("SELECT signing_jwk,status FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2",[req.user.id,req.body.deviceId]);
      if(!device.rows[0]||device.rows[0].status!=="active"||!device.rows[0].signing_jwk)return sendError(res,403,"Este dispositivo não está ativo.");
      const ids=entries.map(e=>e.messageId);
      const accessible=await db.query("SELECT id FROM anitos_chat_group_messages WHERE group_id=$1 AND id=ANY($2::text[])",[req.params.groupId,ids]);
      if(accessible.rows.length!==ids.length)return sendError(res,403,"Uma ou mais mensagens não pertencem a este grupo.");
      for(const entry of entries){
        const document={action:"ANITOPE_ACCOUNT_VAULT_GROUP_ARCHIVE_ENVELOPE_V1",userId:req.user.id,groupId:req.params.groupId,messageId:entry.messageId,keyVersion:entry.keyVersion,iv:entry.iv,ciphertext:entry.ciphertext};
        if(!verifyVaultSignature(device.rows[0].signing_jwk,document,entry.signature))return sendError(res,403,"A assinatura de um envelope do arquivo do grupo é inválida.");
      }
      const client=await db.connect();
      try{
        await client.query("BEGIN");
        const vault=await client.query("SELECT current_key_version FROM anitos_chat_account_vaults WHERE user_id=$1 FOR SHARE",[req.user.id]);
        if(!vault.rows[0]||entries.some(e=>e.keyVersion!==vault.rows[0].current_key_version)){await client.query("ROLLBACK");return sendError(res,409,"A versão do Account Vault mudou.");}
        for(const entry of entries){
          const envelope={version:1,keyVersion:entry.keyVersion,iv:entry.iv,ciphertext:entry.ciphertext,sourceDeviceId:req.body.deviceId,signature:entry.signature};
          await client.query("INSERT INTO anitos_chat_group_message_archive_envelopes(message_id,user_id,key_version,envelope) VALUES($1,$2,$3,$4) ON CONFLICT(message_id,user_id,key_version) DO UPDATE SET envelope=EXCLUDED.envelope,created_at=now()",[entry.messageId,req.user.id,entry.keyVersion,JSON.stringify(envelope)]);
        }
        await client.query("COMMIT");
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
      return res.json({saved:entries.length});
    }catch(err){console.error("[chat] Falha ao salvar arquivo de grupo:",err.message);return sendError(res,500,"Não foi possível salvar os envelopes do arquivo do grupo.");}
  });

  app.get("/api/chat/account-vault/archive/groups/:groupId/:deviceId",requireAuth,async(req,res)=>{
    try{
      const member=await db.query("SELECT 1 FROM anitos_chat_group_members WHERE group_id=$1 AND user_id=$2",[req.params.groupId,req.user.id]);
      if(!member.rows.length)return sendError(res,404,"Grupo não encontrado.");
      const device=await db.query("SELECT signing_jwk,history_import_enabled,created_at FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 AND status='active'",[req.user.id,req.params.deviceId]);
      if(!device.rows.length||!device.rows[0].signing_jwk)return sendError(res,403,"Este dispositivo não está ativo.");
      const signature=typeof req.query.signature==="string"?req.query.signature:"";
      const readDocument={action:"ANITOPE_ACCOUNT_VAULT_ARCHIVE_READ_GROUP_V1",userId:req.user.id,deviceId:req.params.deviceId,groupId:req.params.groupId};
      if(!verifyDeviceSignature(device.rows[0].signing_jwk,readDocument,signature))return sendError(res,403,"A assinatura de leitura do arquivo do grupo é inválida.");
      const limit=Math.min(500,Math.max(1,Number.parseInt(req.query.limit,10)||200));
      const beforeAt=typeof req.query.beforeAt==="string"?req.query.beforeAt:null;
      const beforeId=typeof req.query.beforeId==="string"?req.query.beforeId:null;
      const beforeVersion=Number.parseInt(req.query.beforeVersion,10)||0;
      if((beforeAt&&!Number.isFinite(Date.parse(beforeAt)))||(beforeAt&&(!beforeId||beforeId.length>128||beforeVersion<1))||(!beforeAt&&(beforeId||beforeVersion)))return sendError(res,400,"O cursor do arquivo de grupo é inválido.");
      const result=await db.query("SELECT e.message_id,e.key_version,e.envelope,m.created_at FROM anitos_chat_group_message_archive_envelopes e JOIN anitos_chat_group_messages m ON m.id=e.message_id WHERE e.user_id=$1 AND m.group_id=$2 AND ($4::boolean=true OR m.created_at>=$3) AND ($5::timestamptz IS NULL OR (m.created_at,e.message_id,e.key_version)>($5::timestamptz,$6::text,$7::int)) ORDER BY m.created_at ASC,e.message_id ASC,e.key_version ASC LIMIT $8",[req.user.id,req.params.groupId,device.rows[0].created_at,device.rows[0].history_import_enabled,beforeAt,beforeId,beforeVersion,limit+1]);
      const hasMore=result.rows.length>limit,rows=hasMore?result.rows.slice(0,limit):result.rows,last=rows[rows.length-1];
      return res.json({envelopes:rows.map(({message_id,key_version,envelope})=>({message_id,key_version,envelope})),hasMore,nextCursor:hasMore&&last?{beforeAt:last.created_at,beforeId:last.message_id,beforeVersion:last.key_version}:null});
    }catch(err){console.error("[chat] Falha ao carregar arquivo de grupo:",err.message);return sendError(res,500,"Não foi possível carregar o arquivo do grupo.");}
  });

  app.post("/api/chat/devices/:deviceId/history-import",requireAuth,async(req,res)=>{
    const sourceDeviceId=typeof req.body?.sourceDeviceId==="string"?req.body.sourceDeviceId:"";
    const signature=typeof req.body?.signature==="string"?req.body.signature:"";
    if(!hasOnlyKeys(req.body,["sourceDeviceId","signature"])||!sourceDeviceId||sourceDeviceId.length>128||typeof signature!=="string"||!/^([A-Za-z0-9_-]{80,100})$/.test(signature))return sendError(res,400,"A autorização de importação do histórico é inválida.");
    try{
      const [source,target]=await Promise.all([
        db.query("SELECT signing_jwk,status FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2",[req.user.id,sourceDeviceId]),
        db.query("SELECT status FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2",[req.user.id,req.params.deviceId])
      ]);
      if(!source.rows[0]||source.rows[0].status!=="active"||!source.rows[0].signing_jwk||!target.rows[0]||target.rows[0].status!=="active")return sendError(res,403,"Os dispositivos de origem e destino precisam estar ativos.");
      if(sourceDeviceId===req.params.deviceId)return sendError(res,400,"A origem e o destino do histórico devem ser dispositivos diferentes.");
      const document={action:"ANITOPE_MSN_HISTORY_IMPORT_ENABLE_V1",userId:req.user.id,sourceDeviceId,targetDeviceId:req.params.deviceId};
      if(!verifyDeviceSignature(source.rows[0].signing_jwk,document,signature))return sendError(res,403,"A assinatura da autorização de importação é inválida.");
      await db.query("UPDATE anitos_chat_devices SET history_import_enabled=true WHERE user_id=$1 AND device_id=$2",[req.user.id,req.params.deviceId]);
      return res.json({enabled:true});
    }catch(err){console.error("[chat] Falha ao autorizar importação do histórico:",err.message);return sendError(res,500,"Não foi possível autorizar a importação do histórico.");}
  });

  // Sidecars do histórico: envelopes assinados e cifrados para um dispositivo específico.
  app.post("/api/chat/device-envelopes/private",requireAuth,async(req,res)=>{
    const targetDeviceId=typeof req.body?.deviceId==="string"?req.body.deviceId:"";
    const sourceDeviceId=typeof req.body?.sourceDeviceId==="string"?req.body.sourceDeviceId:"";
    const entries=req.body?.envelopes;
    const b64=value=>typeof value==="string"&&value.length>=16&&value.length<=700_000&&/^[A-Za-z0-9_-]+$/.test(value);
    const validJwk=value=>isPlainObject(value)&&value.kty==="EC"&&value.crv==="P-256"&&typeof value.x==="string"&&typeof value.y==="string"&&value.d===undefined&&/^[A-Za-z0-9_-]{43}$/.test(value.x)&&/^[A-Za-z0-9_-]{43}$/.test(value.y);
    const validEnvelope=e=>isPlainObject(e)&&hasOnlyKeys(e,["messageId","version","ephemeralPublicKey","iv","ciphertext","signature"])&&typeof e.messageId==="string"&&e.messageId.length<=128&&e.version===1&&validJwk(e.ephemeralPublicKey)&&typeof e.iv==="string"&&/^[A-Za-z0-9_-]{16}$/.test(e.iv)&&b64(e.ciphertext)&&b64(e.signature);
    if(!hasOnlyKeys(req.body,["deviceId","sourceDeviceId","envelopes"])||!targetDeviceId||!sourceDeviceId||targetDeviceId===sourceDeviceId||!Array.isArray(entries)||entries.length<1||entries.length>50||!entries.every(validEnvelope)||new Set(entries.map(e=>e.messageId)).size!==entries.length)return sendError(res,400,"Os envelopes privados do histórico são inválidos.");
    try{
      const allowed=await consumeRateLimit(db,"chat:history-private:"+req.user.id,20,60_000);
      if(!allowed)return sendError(res,429,"Muitas operações de sincronização do histórico. Aguarde um minuto.");
      const [target,source]=await Promise.all([
        db.query("SELECT history_import_enabled FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 AND status='active'",[req.user.id,targetDeviceId]),
        db.query("SELECT signing_jwk FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 AND status='active'",[req.user.id,sourceDeviceId])
      ]);
      if(!target.rows.length||!source.rows[0]?.signing_jwk)return sendError(res,403,"Os dispositivos de origem e destino precisam estar ativos na conta.");
      if(target.rows[0].history_import_enabled!==true)return sendError(res,403,"Este dispositivo recusou a importação do histórico.");
      const ids=entries.map(e=>e.messageId);
      const accessible=await db.query(
        "SELECT m.id FROM anitos_chat_messages m JOIN friendships f ON ((f.user_id_1=m.sender_id AND f.user_id_2=m.recipient_id) OR (f.user_id_1=m.recipient_id AND f.user_id_2=m.sender_id)) "+
        "WHERE m.id=ANY($1::text[]) AND (m.sender_id=$2 OR m.recipient_id=$2) AND f.status='accepted'",[ids,req.user.id]
      );
      if(accessible.rows.length!==ids.length)return sendError(res,403,"Uma ou mais mensagens não pertencem ao histórico acessível desta conta.");
      for(const entry of entries){
        const document={action:"ANITOPE_MSN_PRIVATE_HISTORY_ENVELOPE_V1",userId:req.user.id,messageId:entry.messageId,targetDeviceId,ephemeralPublicKey:entry.ephemeralPublicKey,iv:entry.iv,ciphertext:entry.ciphertext};
        if(!verifyDeviceSignature(source.rows[0].signing_jwk,document,entry.signature))return sendError(res,403,"A assinatura de um envelope privado do histórico é inválida.");
      }
      const client=await db.connect();
      try{
        await client.query("BEGIN");
        for(const entry of entries){
          const envelope={version:entry.version,ephemeralPublicKey:entry.ephemeralPublicKey,iv:entry.iv,ciphertext:entry.ciphertext,sourceDeviceId,signature:entry.signature};
          await client.query(
            "INSERT INTO anitos_chat_message_device_envelopes(message_id,user_id,device_id,envelope) VALUES($1,$2,$3,$4) "+
            "ON CONFLICT(message_id,user_id,device_id) DO UPDATE SET envelope=EXCLUDED.envelope,created_at=now()",
            [entry.messageId,req.user.id,targetDeviceId,JSON.stringify(envelope)]
          );
        }
        await client.query("COMMIT");
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
      return res.json({saved:entries.length});
    }catch(err){console.error("[chat] Falha ao salvar envelopes privados do histórico:",err.message);return sendError(res,500,"Não foi possível sincronizar este trecho do histórico privado.");}
  });

  app.get("/api/chat/device-envelopes/private/:username/:deviceId",requireAuth,async(req,res)=>{
    try{
      const target=await findSocialUser(req.params.username);
      if(!target||target.id===req.user.id)return sendError(res,404,"Conversa não encontrada.");
      const relation=await getFriendship(req.user.id,target.id);
      if(!relation||relation.status!=="accepted")return sendError(res,403,"O histórico está disponível somente entre amigos.");
      const device=await db.query("SELECT 1 FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 AND status='active'",[req.user.id,req.params.deviceId]);
      if(!device.rows.length)return sendError(res,403,"Este dispositivo não está ativo.");
      const result=await db.query(
        "SELECT e.message_id,e.envelope FROM anitos_chat_message_device_envelopes e JOIN anitos_chat_messages m ON m.id=e.message_id "+
        "WHERE e.user_id=$1 AND e.device_id=$2 AND ((m.sender_id=$1 AND m.recipient_id=$3) OR (m.sender_id=$3 AND m.recipient_id=$1)) ORDER BY m.created_at ASC",
        [req.user.id,req.params.deviceId,target.id]
      );
      return res.json({envelopes:result.rows});
    }catch(err){console.error("[chat] Falha ao carregar envelopes privados:",err.message);return sendError(res,500,"Não foi possível carregar os envelopes privados deste dispositivo.");}
  });

  app.post("/api/chat/device-envelopes/groups/:groupId",requireAuth,async(req,res)=>{
    const targetDeviceId=typeof req.body?.deviceId==="string"?req.body.deviceId:"";
    const sourceDeviceId=typeof req.body?.sourceDeviceId==="string"?req.body.sourceDeviceId:"";
    const entries=req.body?.envelopes;
    const b64=value=>typeof value==="string"&&value.length>=16&&value.length<=700_000&&/^[A-Za-z0-9_-]+$/.test(value);
    const validJwk=value=>isPlainObject(value)&&value.kty==="EC"&&value.crv==="P-256"&&typeof value.x==="string"&&typeof value.y==="string"&&value.d===undefined&&/^[A-Za-z0-9_-]{43}$/.test(value.x)&&/^[A-Za-z0-9_-]{43}$/.test(value.y);
    const validEnvelope=e=>isPlainObject(e)&&hasOnlyKeys(e,["messageId","version","ephemeralPublicKey","iv","ciphertext","signature"])&&typeof e.messageId==="string"&&e.messageId.length<=128&&e.version===1&&validJwk(e.ephemeralPublicKey)&&typeof e.iv==="string"&&/^[A-Za-z0-9_-]{16}$/.test(e.iv)&&b64(e.ciphertext)&&b64(e.signature);
    if(!hasOnlyKeys(req.body,["deviceId","sourceDeviceId","envelopes"])||!targetDeviceId||!sourceDeviceId||targetDeviceId===sourceDeviceId||!Array.isArray(entries)||entries.length<1||entries.length>50||!entries.every(validEnvelope)||new Set(entries.map(e=>e.messageId)).size!==entries.length)return sendError(res,400,"Os envelopes do histórico do grupo são inválidos.");
    try{
      const allowed=await consumeRateLimit(db,"chat:history-group:"+req.user.id,20,60_000);
      if(!allowed)return sendError(res,429,"Muitas operações de sincronização do histórico. Aguarde um minuto.");
      const member=await db.query("SELECT 1 FROM anitos_chat_group_members WHERE group_id=$1 AND user_id=$2",[req.params.groupId,req.user.id]);
      if(!member.rows.length)return sendError(res,404,"Grupo não encontrado.");
      const [target,source]=await Promise.all([
        db.query("SELECT history_import_enabled FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 AND status='active'",[req.user.id,targetDeviceId]),
        db.query("SELECT signing_jwk FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 AND status='active'",[req.user.id,sourceDeviceId])
      ]);
      if(!target.rows.length||!source.rows[0]?.signing_jwk)return sendError(res,403,"Os dispositivos de origem e destino precisam estar ativos na conta.");
      if(target.rows[0].history_import_enabled!==true)return sendError(res,403,"Este dispositivo recusou a importação do histórico.");
      const ids=entries.map(e=>e.messageId);
      const accessible=await db.query("SELECT id FROM anitos_chat_group_messages WHERE group_id=$1 AND id=ANY($2::text[])",[req.params.groupId,ids]);
      if(accessible.rows.length!==ids.length)return sendError(res,403,"Uma ou mais mensagens não pertencem a este grupo.");
      for(const entry of entries){
        const document={action:"ANITOPE_MSN_GROUP_HISTORY_ENVELOPE_V1",userId:req.user.id,groupId:req.params.groupId,messageId:entry.messageId,targetDeviceId,ephemeralPublicKey:entry.ephemeralPublicKey,iv:entry.iv,ciphertext:entry.ciphertext};
        if(!verifyDeviceSignature(source.rows[0].signing_jwk,document,entry.signature))return sendError(res,403,"A assinatura de um envelope do histórico do grupo é inválida.");
      }
      const client=await db.connect();
      try{
        await client.query("BEGIN");
        for(const entry of entries){
          const envelope={version:entry.version,ephemeralPublicKey:entry.ephemeralPublicKey,iv:entry.iv,ciphertext:entry.ciphertext,sourceDeviceId,signature:entry.signature};
          await client.query(
            "INSERT INTO anitos_chat_group_message_device_envelopes(message_id,user_id,device_id,envelope) VALUES($1,$2,$3,$4) "+
            "ON CONFLICT(message_id,user_id,device_id) DO UPDATE SET envelope=EXCLUDED.envelope,created_at=now()",
            [entry.messageId,req.user.id,targetDeviceId,JSON.stringify(envelope)]
          );
        }
        await client.query("COMMIT");
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
      return res.json({saved:entries.length});
    }catch(err){console.error("[chat] Falha ao salvar envelopes do histórico do grupo:",err.message);return sendError(res,500,"Não foi possível sincronizar este trecho do histórico do grupo.");}
  });

  app.get("/api/chat/device-envelopes/groups/:groupId/:deviceId",requireAuth,async(req,res)=>{
    try{
      const member=await db.query("SELECT 1 FROM anitos_chat_group_members WHERE group_id=$1 AND user_id=$2",[req.params.groupId,req.user.id]);
      if(!member.rows.length)return sendError(res,404,"Grupo não encontrado.");
      const device=await db.query("SELECT 1 FROM anitos_chat_devices WHERE user_id=$1 AND device_id=$2 AND status='active'",[req.user.id,req.params.deviceId]);
      if(!device.rows.length)return sendError(res,403,"Este dispositivo não está ativo.");
      const result=await db.query(
        "SELECT e.message_id,e.envelope FROM anitos_chat_group_message_device_envelopes e JOIN anitos_chat_group_messages m ON m.id=e.message_id "+
        "WHERE m.group_id=$1 AND e.user_id=$2 AND e.device_id=$3 ORDER BY m.created_at ASC",
        [req.params.groupId,req.user.id,req.params.deviceId]
      );
      return res.json({envelopes:result.rows});
    }catch(err){console.error("[chat] Falha ao carregar envelopes do grupo:",err.message);return sendError(res,500,"Não foi possível carregar os envelopes deste grupo.");}
  });

  app.put("/api/chat/presence",requireAuth,async(req,res)=>{
    const presence=String(req.body?.presence||"");
    const allowed=new Set(["available","away","gaming","busy","dnd","invisible"]);
    if(!hasOnlyKeys(req.body,["presence"])||!allowed.has(presence))return sendError(res,400,"Status de presença inválido.");
    try{
      const rateAllowed=await consumeRateLimit(db,"chat:presence:"+req.user.id,30,60_000);
      if(!rateAllowed)return sendError(res,429,"Você alterou seu status muitas vezes. Aguarde um instante.");
      await db.query("INSERT INTO anitos_chat_presence(user_id,last_seen,presence_status) VALUES($1,now(),$2) ON CONFLICT(user_id) DO UPDATE SET last_seen=now(),presence_status=EXCLUDED.presence_status",[req.user.id,presence]);
      return res.json({presence});
    }catch(err){console.error("[chat] Falha ao atualizar presença:",err.message);return sendError(res,500,"Não foi possível atualizar seu status.");}
  });
  app.get("/api/chat/contacts",requireAuth,async(req,res)=>{
    try{
      await db.query("INSERT INTO anitos_chat_presence(user_id,last_seen) VALUES($1,now()) ON CONFLICT(user_id) DO UPDATE SET last_seen=now()",[req.user.id]);
      const ownPresence=await db.query("SELECT presence_status FROM anitos_chat_presence WHERE user_id=$1",[req.user.id]);
      const result=await db.query(
        "SELECT u.id,u.username,coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username) AS display_name,u.profile_photo_url,k.public_jwk,k.signing_jwk,k.fingerprint,(coalesce(p.last_seen>now()-interval '45 seconds',false) AND coalesce(p.presence_status,'available')<>'invisible' AND coalesce(us.preferences->'privacy'->>'presenceVisibility','friends')<>'nobody') AS online,CASE WHEN coalesce(us.preferences->'privacy'->>'presenceVisibility','friends')='nobody' THEN 'invisible' ELSE coalesce(p.presence_status,'available') END AS presence "+
        "FROM friendships f JOIN anitos_users u ON u.id=CASE WHEN f.user_id_1=$1 THEN f.user_id_2 ELSE f.user_id_1 END "+
        "LEFT JOIN anitos_chat_keys k ON k.user_id=u.id LEFT JOIN anitos_chat_presence p ON p.user_id=u.id LEFT JOIN anitos_user_settings us ON us.user_id=u.id "+
        "WHERE (f.user_id_1=$1 OR f.user_id_2=$1) AND f.status='accepted' AND u.account_status='active' "+
        "ORDER BY online DESC,display_name ASC LIMIT 300",[req.user.id]
      );
      return res.json({contacts:result.rows,presence:ownPresence.rows[0]?.presence_status||"available"});
    }catch(err){console.error("[chat] Falha ao listar contatos:",err.message);return sendError(res,500,"Não foi possível carregar os contatos.");}
  });
  app.get("/api/chat/keys/devices/:username",requireAuth,async(req,res)=>{
    try{
      const target=await findSocialUser(req.params.username);
      if(!target||target.id===req.user.id)return sendError(res,404,"Contato não encontrado.");
      const relation=await getFriendship(req.user.id,target.id);
      if(!relation||relation.status!=="accepted")return sendError(res,403,"A lista de dispositivos só está disponível entre amigos.");
      const result=await db.query("SELECT user_id,device_id,public_jwk,signing_jwk,fingerprint FROM anitos_chat_devices WHERE user_id=ANY($1::text[]) AND status='active' ORDER BY user_id,device_id",[[req.user.id,target.id]]);
      const senderDevices=result.rows.filter(row=>row.user_id===req.user.id),recipientDevices=result.rows.filter(row=>row.user_id===target.id);
      if(!senderDevices.length||!recipientDevices.length)return sendError(res,409,"Todos os participantes precisam ter ao menos um dispositivo E2EE ativo.");
      return res.json({senderDevices,recipientDevices});
    }catch(err){console.error("[chat] Falha ao listar dispositivos da conversa:",err.message);return sendError(res,500,"Não foi possível consultar os dispositivos da conversa.");}
  });
  app.get("/api/chat/messages/:username",requireAuth,async(req,res)=>{
    try{
      const target=await findSocialUser(req.params.username);
      if(!target)return sendError(res,404,"Contato não encontrado.");
      if(target.id===req.user.id)return sendError(res,400,"Conversa inválida.");
      const relation=await getFriendship(req.user.id,target.id);
      if(!relation||relation.status!=="accepted")return sendError(res,403,"O bate-papo está disponível somente entre amigos.");
      const limit=Number(req.query.limit||150);
      if(!Number.isInteger(limit)||limit<1||limit>200)return sendError(res,400,"Limite de histórico inválido.");
      const beforeAt=typeof req.query.beforeAt==="string"?req.query.beforeAt:null;
      const beforeId=typeof req.query.beforeId==="string"?req.query.beforeId:null;
      if((beforeAt===null)!==(beforeId===null)||beforeAt!==null&&(!Number.isFinite(Date.parse(beforeAt))||beforeId.length<1||beforeId.length>128))return sendError(res,400,"Cursor de histórico inválido.");
      const result=await db.query(
        "SELECT m.id,m.sender_id,m.recipient_id,m.payload,m.created_at,sd.signing_jwk AS sender_signing_jwk FROM anitos_chat_messages m LEFT JOIN anitos_chat_devices sd ON sd.user_id=m.sender_id AND sd.device_id=m.payload->>'senderDeviceId' "+
        "WHERE ((sender_id=$1 AND recipient_id=$2) OR (sender_id=$2 AND recipient_id=$1)) "+
        "AND ($3::timestamptz IS NULL OR (m.created_at,m.id)<($3::timestamptz,$4::text)) "+
        "ORDER BY m.created_at DESC,m.id DESC LIMIT $5",
        [req.user.id,target.id,beforeAt,beforeId,limit+1]
      );
      const hasMore=result.rows.length>limit;
      const page=result.rows.slice(0,limit);
      const oldest=page[page.length-1];
      return res.json({messages:page.reverse(),hasMore,nextCursor:hasMore&&oldest?{beforeAt:oldest.created_at,beforeId:oldest.id}:null});
    }catch(err){console.error("[chat] Falha ao carregar conversa:",err.message);return sendError(res,500,"Não foi possível carregar as mensagens.");}
  });
  app.post("/api/chat/messages",requireAuth,async(req,res)=>{
    const username=typeof req.body?.recipientUsername==="string"?req.body.recipientUsername.trim().replace(/^@/,"").toLowerCase():"";
    const p=req.body?.payload;
    const b64=value=>typeof value==="string"&&value.length>=16&&value.length<=100000&&/^[A-Za-z0-9_-]+$/.test(value);
    const validJwk=value=>isPlainObject(value)&&value.kty==="EC"&&value.crv==="P-256"&&typeof value.x==="string"&&typeof value.y==="string"&&value.d===undefined&&/^[A-Za-z0-9_-]{43}$/.test(value.x)&&/^[A-Za-z0-9_-]{43}$/.test(value.y);
    const validRecipient=value=>isPlainObject(value)&&hasOnlyKeys(value,["userId","deviceId","wrapIv","wrappedKey"])&&typeof value.userId==="string"&&value.userId.length<=128&&typeof value.deviceId==="string"&&value.deviceId.length<=128&&typeof value.wrapIv==="string"&&/^[A-Za-z0-9_-]{16}$/.test(value.wrapIv)&&b64(value.wrappedKey);
    if(!hasOnlyKeys(req.body,["recipientUsername","payload"])||!isPlainObject(p)||!hasOnlyKeys(p,["version","senderDeviceId","ephemeralPublicKey","iv","ciphertext","recipients","senderSignature"])||p.version!==3||typeof p.senderDeviceId!=="string"||p.senderDeviceId.length<1||p.senderDeviceId.length>128||!validJwk(p.ephemeralPublicKey)||typeof p.iv!=="string"||!/^[A-Za-z0-9_-]{16}$/.test(p.iv)||!b64(p.ciphertext)||!b64(p.senderSignature)||!Array.isArray(p.recipients)||p.recipients.length<2||p.recipients.length>16||!p.recipients.every(validRecipient))return sendError(res,400,"Envelope EDWARD v3 inválido.");
    try{
      const target=await findSocialUser(username);
      if(!target)return sendError(res,404,"Destinatário não encontrado.");
      if(target.id===req.user.id)return sendError(res,400,"Não é possível enviar uma mensagem para si mesmo.");
      const recipientPrivacy=await getUserPrivacySettings(target.id);
      if(recipientPrivacy.messagesFrom==="nobody")return sendError(res,403,"Esta pessoa desativou o recebimento de novas mensagens.");
      const relation=await getFriendship(req.user.id,target.id);
      if(!relation||relation.status!=="accepted")return sendError(res,403,"Só é possível conversar com amigos.");
      const devices=await db.query("SELECT user_id,device_id,signing_jwk FROM anitos_chat_devices WHERE user_id=ANY($1::text[]) AND status='active' ORDER BY user_id,device_id",[[req.user.id,target.id]]);
      const expected=devices.rows.map(row=>row.user_id+"|"+row.device_id).sort();
      const actual=p.recipients.map(row=>row.userId+"|"+row.deviceId).sort();
      const sender=devices.rows.find(row=>row.user_id===req.user.id&&row.device_id===p.senderDeviceId);
      if(!sender||!sender.signing_jwk)return sendError(res,403,"O dispositivo remetente não está autorizado nesta conta.");
      if(!devices.rows.some(row=>row.user_id===req.user.id)||!devices.rows.some(row=>row.user_id===target.id)||new Set(actual).size!==actual.length||actual.join("\n")!==expected.join("\n"))return sendError(res,409,"Os destinatários EDWARD não correspondem a todos os dispositivos ativos dos participantes.");
      const signedDocument={senderId:req.user.id,recipientId:target.id,version:p.version,senderDeviceId:p.senderDeviceId,ephemeralPublicKey:p.ephemeralPublicKey,iv:p.iv,ciphertext:p.ciphertext,recipients:p.recipients.slice().sort((a,b)=>((a.userId+"|"+a.deviceId)<(b.userId+"|"+b.deviceId)?-1:(a.userId+"|"+a.deviceId)>(b.userId+"|"+b.deviceId)?1:0))};
      if(!verifyDeviceSignature(sender.signing_jwk,signedDocument,p.senderSignature))return sendError(res,403,"A assinatura EDWARD do dispositivo remetente é inválida.");
      const allowed=await consumeRateLimit(db,"chat:send:"+req.user.id,40,60_000);
      if(!allowed)return sendError(res,429,"Você enviou mensagens demais. Aguarde um instante.");
      const id=crypto.randomUUID();
      const result=await db.query("INSERT INTO anitos_chat_messages(id,sender_id,recipient_id,payload) VALUES($1,$2,$3,$4) RETURNING id,sender_id,recipient_id,payload,created_at",[id,req.user.id,target.id,JSON.stringify(p)]);
      const message=result.rows[0];
      const io=app.get("io");
      const event={messageId:message.id,senderId:message.sender_id,recipientId:message.recipient_id,createdAt:message.created_at};
      if(io){io.to("chat:user:"+req.user.id).emit("chat:private:new",event);io.to("chat:user:"+target.id).emit("chat:private:new",event);}
      return res.status(201).json({message});
    }catch(err){console.error("[chat] Falha ao enviar mensagem:",err.message);return sendError(res,500,"Não foi possível enviar a mensagem.");}
  });

  // ANITOPE MSN: sala global universal. Todos os usuários ativos participam automaticamente; mensagens são texto claro no servidor.
  app.get("/api/chat/global",requireAuth,async(req,res)=>{
    try{
      await db.query("INSERT INTO anitos_chat_presence(user_id,last_seen) VALUES($1,now()) ON CONFLICT(user_id) DO UPDATE SET last_seen=now()",[req.user.id]);
      const members=await db.query(
        "SELECT u.id,u.username,coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username) AS display_name,u.profile_photo_url,"+
        "(coalesce(p.last_seen>now()-interval '45 seconds',false) AND coalesce(p.presence_status,'available')<>'invisible' AND coalesce(us.preferences->'privacy'->>'presenceVisibility','friends')<>'nobody') AS online,CASE WHEN coalesce(us.preferences->'privacy'->>'presenceVisibility','friends')='nobody' THEN 'invisible' ELSE coalesce(p.presence_status,'available') END AS presence "+
        "FROM anitos_users u LEFT JOIN anitos_chat_presence p ON p.user_id=u.id LEFT JOIN anitos_user_settings us ON us.user_id=u.id "+
        "WHERE u.account_status='active' AND u.moderation_status='active' ORDER BY online DESC,display_name ASC LIMIT 500"
      );
      const messages=await db.query(
        "SELECT id,sender_id,content,style,created_at FROM (SELECT id,sender_id,content,style,created_at FROM anitos_chat_global_messages ORDER BY created_at DESC LIMIT 200) recent ORDER BY created_at ASC"
      );
      return res.json({room:{id:"global",name:"Sala Global",topic:"Uma sala para toda a comunidade ANITOPE NETWORK."},members:members.rows,messages:messages.rows});
    }catch(err){console.error("[chat] Falha ao carregar Sala Global:",err.message);return sendError(res,500,"Não foi possível carregar a Sala Global.");}
  });
  app.post("/api/chat/global/messages",requireAuth,async(req,res)=>{
    const content=typeof req.body?.content==="string"?req.body.content.trim():"";
    const style=isPlainObject(req.body?.style)?req.body.style:{};
    const allowedStyle={nameColor:/^#[0-9a-f]{6}$/i.test(style.nameColor||"")?style.nameColor:"#000080",messageColor:/^#[0-9a-f]{6}$/i.test(style.messageColor||"")?style.messageColor:"#111111",bold:style.bold===true,italic:style.italic===true};
    if(!hasOnlyKeys(req.body,["content","style"])||content.length<1||content.length>4000||!isPlainObject(req.body.style)||!hasOnlyKeys(style,["nameColor","messageColor","bold","italic"])||Object.values(style).some(v=>typeof v!=="string"&&typeof v!=="boolean"))return sendError(res,400,"Mensagem inválida.");
    try{
      const allowed=await consumeRateLimit(db,"chat:global:send:"+req.user.id,30,60_000);
      if(!allowed)return sendError(res,429,"Você enviou mensagens demais. Aguarde um instante.");
      const id=crypto.randomUUID();
      const result=await db.query("INSERT INTO anitos_chat_global_messages(id,sender_id,content,style) VALUES($1,$2,$3,$4) RETURNING id,sender_id,content,style,created_at",[id,req.user.id,content,JSON.stringify(allowedStyle)]);
      return res.status(201).json({message:result.rows[0]});
    }catch(err){console.error("[chat] Falha ao enviar mensagem à Sala Global:",err.message);return sendError(res,500,"Não foi possível enviar a mensagem.");}
  });

  // ANITOPE MSN: grupos privados. O conteúdo das mensagens continua fora do servidor até o protocolo E2EE de grupo.
  app.get("/api/chat/groups",requireAuth,async(req,res)=>{
    try{
      const result=await db.query(
        "SELECT g.id,g.name,g.topic,g.owner_id,g.created_at,g.updated_at,COUNT(m.user_id)::int AS member_count "+
        "FROM anitos_chat_groups g JOIN anitos_chat_group_members mine ON mine.group_id=g.id AND mine.user_id=$1 "+
        "JOIN anitos_chat_group_members m ON m.group_id=g.id "+
        "GROUP BY g.id ORDER BY g.updated_at DESC LIMIT 100",[req.user.id]
      );
      return res.json({groups:result.rows});
    }catch(err){console.error("[chat] Falha ao listar grupos:",err.message);return sendError(res,500,"Não foi possível carregar os grupos.");}
  });
  app.post("/api/chat/groups",requireAuth,async(req,res)=>{
    const name=typeof req.body?.name==="string"?req.body.name.trim():"";
    const topic=typeof req.body?.topic==="string"?req.body.topic.trim():"";
    const usernames=Array.isArray(req.body?.members)?req.body.members:[];
    if(!hasOnlyKeys(req.body,["name","topic","members"])||name.length<1||name.length>60||topic.length>240||usernames.length>49||!usernames.every(x=>typeof x==="string"&&x.trim().length>0&&x.trim().length<=32))return sendError(res,400,"Dados do grupo inválidos.");
    try{
      const normalized=[...new Set(usernames.map(x=>x.trim().replace(/^@/,"").toLowerCase()))].filter(x=>x!==String(req.user.username).toLowerCase());
      const participants=[];
      for(const username of normalized){
        const user=await findSocialUser(username);
        if(!user)return sendError(res,404,"O contato @"+username+" não foi encontrado.");
        const friendship=await getFriendship(req.user.id,user.id);
        if(!friendship||friendship.status!=="accepted")return sendError(res,403,"Só é possível adicionar amigos ao grupo.");
        participants.push(user);
      }
      const ids=[req.user.id,...participants.map(user=>user.id)];
      const keys=await db.query("SELECT user_id FROM anitos_chat_keys WHERE user_id=ANY($1::text[])",[ids]);
      if(keys.rows.length!==ids.length)return sendError(res,409,"Todos os participantes precisam ativar o ANITOPE MSN antes de entrar no grupo.");
      const allowed=await consumeRateLimit(db,"chat:group:create:"+req.user.id,5,60_000);
      if(!allowed)return sendError(res,429,"Você criou grupos demais. Aguarde um instante.");
      const client=await db.connect(),id=crypto.randomUUID();
      try{
        await client.query("BEGIN");
        await client.query("INSERT INTO anitos_chat_groups(id,name,topic,owner_id) VALUES($1,$2,$3,$4)",[id,name,topic,req.user.id]);
        for(const userId of ids)await client.query("INSERT INTO anitos_chat_group_members(group_id,user_id,role) VALUES($1,$2,$3)",[id,userId,userId===req.user.id?"owner":"member"]);
        await client.query("COMMIT");
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
      return res.status(201).json({group:{id,name,topic,owner_id:req.user.id,member_count:ids.length}});
    }catch(err){console.error("[chat] Falha ao criar grupo:",err.message);return sendError(res,500,"Não foi possível criar o grupo.");}
  });
  app.get("/api/chat/groups/:id",requireAuth,async(req,res)=>{
    try{
      const group=await db.query(
        "SELECT g.id,g.name,g.topic,g.owner_id,g.created_at,g.updated_at FROM anitos_chat_groups g "+
        "JOIN anitos_chat_group_members mine ON mine.group_id=g.id AND mine.user_id=$2 WHERE g.id=$1",
        [req.params.id,req.user.id]
      );
      if(!group.rows.length)return sendError(res,404,"Grupo não encontrado.");
      const members=await db.query(
        "SELECT u.id,u.username,coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username) AS display_name,u.profile_photo_url,k.public_jwk,k.signing_jwk,k.fingerprint,"+
        "(coalesce(p.last_seen>now()-interval '45 seconds',false) AND coalesce(p.presence_status,'available')<>'invisible' AND coalesce(us.preferences->'privacy'->>'presenceVisibility','friends')<>'nobody') AS online,CASE WHEN coalesce(us.preferences->'privacy'->>'presenceVisibility','friends')='nobody' THEN 'invisible' ELSE coalesce(p.presence_status,'available') END AS presence,m.role "+
        "FROM anitos_chat_group_members m JOIN anitos_users u ON u.id=m.user_id "+
        "LEFT JOIN anitos_chat_keys k ON k.user_id=u.id LEFT JOIN anitos_chat_presence p ON p.user_id=u.id LEFT JOIN anitos_user_settings us ON us.user_id=u.id "+
        "WHERE m.group_id=$1 AND u.account_status='active' ORDER BY (m.role='owner') DESC,display_name ASC",[req.params.id]
      );
      return res.json({group:group.rows[0],members:members.rows});
    }catch(err){console.error("[chat] Falha ao abrir grupo:",err.message);return sendError(res,500,"Não foi possível abrir o grupo.");}
  });
  app.post("/api/chat/groups/:id/members",requireAuth,async(req,res)=>{
    const username=typeof req.body?.username==="string"?req.body.username.trim().replace(/^@/,"").toLowerCase():"";
    if(!hasOnlyKeys(req.body,["username"])||!username||username.length>32)return sendError(res,400,"Informe um usuário válido.");
    try{
      const group=await db.query("SELECT g.owner_id,m.role FROM anitos_chat_groups g JOIN anitos_chat_group_members m ON m.group_id=g.id AND m.user_id=$2 WHERE g.id=$1",[req.params.id,req.user.id]);
      if(!group.rows.length)return sendError(res,404,"Grupo não encontrado.");
      if(!["owner","moderator"].includes(group.rows[0].role))return sendError(res,403,"Somente o criador ou um moderador pode adicionar participantes.");
      const target=await findSocialUser(username);
      if(!target)return sendError(res,404,"Usuário não encontrado.");
      const friendship=await getFriendship(req.user.id,target.id);
      if(!friendship||friendship.status!=="accepted")return sendError(res,403,"Só é possível adicionar amigos ao grupo.");
      const key=await db.query("SELECT 1 FROM anitos_chat_keys WHERE user_id=$1",[target.id]);
      if(!key.rows.length)return sendError(res,409,"Este usuário ainda não ativou o ANITOPE MSN.");
      const result=await db.query("INSERT INTO anitos_chat_group_members(group_id,user_id,role) VALUES($1,$2,'member') ON CONFLICT DO NOTHING RETURNING user_id",[req.params.id,target.id]);
      if(!result.rows.length)return sendError(res,409,"Este usuário já participa do grupo.");
      await db.query("UPDATE anitos_chat_groups SET updated_at=now() WHERE id=$1",[req.params.id]);
      return res.status(201).json({added:true,userId:target.id});
    }catch(err){console.error("[chat] Falha ao adicionar participante:",err.message);return sendError(res,500,"Não foi possível adicionar o participante.");}
  });
  app.delete("/api/chat/groups/:id/members/:userId",requireAuth,async(req,res)=>{
    try{
      const client=await db.connect();
      try{
        await client.query("BEGIN");
        const group=await client.query("SELECT g.owner_id,m.role AS actor_role FROM anitos_chat_groups g JOIN anitos_chat_group_members m ON m.group_id=g.id AND m.user_id=$2 WHERE g.id=$1 FOR UPDATE OF g",[req.params.id,req.user.id]);
        if(!group.rows.length){await client.query("ROLLBACK");return sendError(res,404,"Grupo não encontrado.");}
        if(!["owner","moderator"].includes(group.rows[0].actor_role)){await client.query("ROLLBACK");return sendError(res,403,"Somente o criador ou um moderador pode remover participantes.");}
        if(req.params.userId===group.rows[0].owner_id){await client.query("ROLLBACK");return sendError(res,403,"A propriedade do grupo não pode ser removida.");}
        const target=await client.query("SELECT role FROM anitos_chat_group_members WHERE group_id=$1 AND user_id=$2 FOR UPDATE",[req.params.id,req.params.userId]);
        if(!target.rows.length){await client.query("ROLLBACK");return sendError(res,404,"Participante não encontrado.");}
        if(group.rows[0].actor_role!=="owner"&&target.rows[0].role!=="member"){await client.query("ROLLBACK");return sendError(res,403,"Moderadores só podem remover participantes comuns.");}
        const removed=await client.query("DELETE FROM anitos_chat_group_members WHERE group_id=$1 AND user_id=$2 RETURNING user_id",[req.params.id,req.params.userId]);
        if(!removed.rows.length){await client.query("ROLLBACK");return sendError(res,404,"Participante não encontrado.");}
        await client.query("UPDATE anitos_chat_groups SET updated_at=now() WHERE id=$1",[req.params.id]);
        await client.query("COMMIT");
        return res.json({removed:true,userId:req.params.userId});
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
    }catch(err){console.error("[chat] Falha ao remover participante:",err.message);return sendError(res,500,"Não foi possível remover o participante.");}
  });
  app.put("/api/chat/groups/:id",requireAuth,async(req,res)=>{
    const name=typeof req.body?.name==="string"?req.body.name.trim():"";
    const topic=typeof req.body?.topic==="string"?req.body.topic.trim():"";
    if(!hasOnlyKeys(req.body,["name","topic"])||name.length<1||name.length>60||topic.length>240)return sendError(res,400,"Nome ou tópico inválido.");
    try{
      const result=await db.query("UPDATE anitos_chat_groups SET name=$1,topic=$2,updated_at=now() WHERE id=$3 AND owner_id=$4 RETURNING id,name,topic,owner_id,updated_at",[name,topic,req.params.id,req.user.id]);
      if(!result.rows.length)return sendError(res,404,"Grupo não encontrado ou você não é o criador.");
      return res.json({group:result.rows[0]});
    }catch(err){console.error("[chat] Falha ao atualizar grupo:",err.message);return sendError(res,500,"Não foi possível atualizar o grupo.");}
  });
  app.put("/api/chat/groups/:id/members/:userId/role",requireAuth,async(req,res)=>{
    const role=String(req.body?.role||"");
    if(!hasOnlyKeys(req.body,["role"])||!["member","moderator"].includes(role))return sendError(res,400,"Cargo inválido.");
    try{
      const client=await db.connect();
      try{
        await client.query("BEGIN");
        const group=await client.query("SELECT owner_id FROM anitos_chat_groups WHERE id=$1 FOR UPDATE",[req.params.id]);
        if(!group.rows[0]){await client.query("ROLLBACK");return sendError(res,404,"Grupo não encontrado.");}
        if(group.rows[0].owner_id!==req.user.id){await client.query("ROLLBACK");return sendError(res,403,"Somente o criador pode promover ou rebaixar moderadores.");}
        if(req.params.userId===req.user.id){await client.query("ROLLBACK");return sendError(res,400,"O criador já possui controle total do grupo.");}
        const updated=await client.query("UPDATE anitos_chat_group_members SET role=$1 WHERE group_id=$2 AND user_id=$3 AND role<>'owner' RETURNING user_id,role",[role,req.params.id,req.params.userId]);
        if(!updated.rows.length){await client.query("ROLLBACK");return sendError(res,404,"Participante não encontrado.");}
        await client.query("UPDATE anitos_chat_groups SET updated_at=now() WHERE id=$1",[req.params.id]);
        await client.query("COMMIT");
        return res.json({member:updated.rows[0]});
      }catch(error){await client.query("ROLLBACK");throw error;}finally{client.release();}
    }catch(err){console.error("[chat] Falha ao atualizar cargo:",err.message);return sendError(res,500,"Não foi possível atualizar o cargo.");}
  });
  app.delete("/api/chat/groups/:id/membership",requireAuth,async(req,res)=>{
    const client=await db.connect();
    try{
      await client.query("BEGIN");
      const group=await client.query("SELECT owner_id FROM anitos_chat_groups WHERE id=$1 FOR UPDATE",[req.params.id]);
      if(!group.rows[0]){await client.query("ROLLBACK");return sendError(res,404,"Grupo não encontrado.");}
      const membership=await client.query("SELECT role FROM anitos_chat_group_members WHERE group_id=$1 AND user_id=$2 FOR UPDATE",[req.params.id,req.user.id]);
      if(!membership.rows[0]){await client.query("ROLLBACK");return sendError(res,404,"Você não participa deste grupo.");}
      let transferredTo=null,deleted=false;
      if(group.rows[0].owner_id===req.user.id){
        const successor=await client.query("SELECT user_id FROM anitos_chat_group_members WHERE group_id=$1 AND user_id<>$2 ORDER BY CASE role WHEN 'moderator' THEN 0 ELSE 1 END,joined_at ASC LIMIT 1 FOR UPDATE",[req.params.id,req.user.id]);
        if(!successor.rows[0]){
          await client.query("DELETE FROM anitos_chat_groups WHERE id=$1",[req.params.id]);
          deleted=true;
        }else{
          transferredTo=successor.rows[0].user_id;
          await client.query("UPDATE anitos_chat_groups SET owner_id=$1,updated_at=now() WHERE id=$2",[transferredTo,req.params.id]);
          await client.query("UPDATE anitos_chat_group_members SET role=CASE WHEN user_id=$1 THEN 'owner' WHEN user_id=$2 THEN 'member' ELSE role END WHERE group_id=$3 AND user_id IN ($1,$2)",[transferredTo,req.user.id,req.params.id]);
          await client.query("DELETE FROM anitos_chat_group_members WHERE group_id=$1 AND user_id=$2",[req.params.id,req.user.id]);
        }
      }else{
        await client.query("DELETE FROM anitos_chat_group_members WHERE group_id=$1 AND user_id=$2",[req.params.id,req.user.id]);
        await client.query("UPDATE anitos_chat_groups SET updated_at=now() WHERE id=$1",[req.params.id]);
      }
      await client.query("COMMIT");
      return res.json({left:true,transferredTo,deleted});
    }catch(err){try{await client.query("ROLLBACK")}catch{}console.error("[chat] Falha ao sair do grupo:",err.message);return sendError(res,500,"Não foi possível sair do grupo.");}
    finally{client.release();}
  });
  app.post("/api/chat/groups/:id/invitations",requireAuth,async(req,res)=>{
    const entries=req.body?.invitations;
    const b64=value=>typeof value==="string"&&value.length>=16&&value.length<=100000&&/^[A-Za-z0-9_-]+$/.test(value);
    const validJwk=value=>isPlainObject(value)&&value.kty==="EC"&&value.crv==="P-256"&&typeof value.x==="string"&&typeof value.y==="string"&&value.d===undefined&&/^[A-Za-z0-9_-]{43}$/.test(value.x)&&/^[A-Za-z0-9_-]{43}$/.test(value.y);
    const validRecipient=value=>isPlainObject(value)&&hasOnlyKeys(value,["userId","deviceId","wrapIv","wrappedKey"])&&typeof value.userId==="string"&&value.userId.length<=128&&typeof value.deviceId==="string"&&value.deviceId.length<=128&&typeof value.wrapIv==="string"&&/^[A-Za-z0-9_-]{16}$/.test(value.wrapIv)&&b64(value.wrappedKey);
    const validPayload=p=>isPlainObject(p)&&hasOnlyKeys(p,["version","senderDeviceId","ephemeralPublicKey","iv","ciphertext","recipients","senderSignature"])&&p.version===3&&typeof p.senderDeviceId==="string"&&p.senderDeviceId.length>0&&p.senderDeviceId.length<=128&&validJwk(p.ephemeralPublicKey)&&typeof p.iv==="string"&&/^[A-Za-z0-9_-]{16}$/.test(p.iv)&&b64(p.ciphertext)&&b64(p.senderSignature)&&Array.isArray(p.recipients)&&p.recipients.length>=2&&p.recipients.length<=16&&p.recipients.every(validRecipient);
    if(!hasOnlyKeys(req.body,["invitations"])||!Array.isArray(entries)||entries.length<1||entries.length>5||!entries.every(e=>isPlainObject(e)&&hasOnlyKeys(e,["username","inviteId","payload"])&&typeof e.username==="string"&&e.username.trim().length<=32&&typeof e.inviteId==="string"&&/^[a-f0-9-]{36}$/i.test(e.inviteId)&&validPayload(e.payload)))return sendError(res,400,"Selecione até cinco contatos e envelopes criptografados válidos.");
    try{
      const groupResult=await db.query("SELECT g.id,g.name,g.owner_id,m.role FROM anitos_chat_groups g JOIN anitos_chat_group_members m ON m.group_id=g.id AND m.user_id=$2 WHERE g.id=$1",[req.params.id,req.user.id]);
      const group=groupResult.rows[0];
      if(!group)return sendError(res,404,"Grupo não encontrado.");
      if(!["owner","moderator"].includes(group.role))return sendError(res,403,"Somente participantes com permissão podem convidar.");
      const sent=[];
      for(const entry of entries){
        const target=await findSocialUser(entry.username.trim().replace(/^@/,"").toLowerCase());
        if(!target||target.id===req.user.id)return sendError(res,404,"Um dos contatos selecionados não foi encontrado.");
        const friendship=await getFriendship(req.user.id,target.id);
        if(!friendship||friendship.status!=="accepted")return sendError(res,403,"Só é possível convidar amigos.");
        const key=await db.query("SELECT 1 FROM anitos_chat_keys WHERE user_id=$1",[target.id]);
        if(!key.rows.length)return sendError(res,409,"Todos os convidados precisam ativar o ANITOPE MSN.");
        const devices=await db.query("SELECT user_id,device_id,signing_jwk FROM anitos_chat_devices WHERE user_id=ANY($1::text[]) AND status='active' ORDER BY user_id,device_id",[[req.user.id,target.id]]);
        const expected=devices.rows.map(row=>row.user_id+"|"+row.device_id).sort(),actual=entry.payload.recipients.map(row=>row.userId+"|"+row.deviceId).sort();
        const sender=devices.rows.find(row=>row.user_id===req.user.id&&row.device_id===entry.payload.senderDeviceId);
        if(!sender||!sender.signing_jwk||!devices.rows.some(row=>row.user_id===target.id)||new Set(actual).size!==actual.length||actual.join("\\n")!==expected.join("\\n"))return sendError(res,409,"Os destinatários EDWARD do convite não correspondem aos dispositivos ativos.");
        const signedDocument={senderId:req.user.id,recipientId:target.id,version:entry.payload.version,senderDeviceId:entry.payload.senderDeviceId,ephemeralPublicKey:entry.payload.ephemeralPublicKey,iv:entry.payload.iv,ciphertext:entry.payload.ciphertext,recipients:entry.payload.recipients.slice().sort((a,b)=>((a.userId+"|"+a.deviceId)<(b.userId+"|"+b.deviceId)?-1:(a.userId+"|"+a.deviceId)>(b.userId+"|"+b.deviceId)?1:0))};
        if(!verifyDeviceSignature(sender.signing_jwk,signedDocument,entry.payload.senderSignature))return sendError(res,403,"A assinatura EDWARD do convite é inválida.");
        const existing=await db.query("SELECT 1 FROM anitos_chat_group_members WHERE group_id=$1 AND user_id=$2",[group.id,target.id]);
        if(existing.rows.length)continue;
        const inviteId=entry.inviteId,messageId=crypto.randomUUID();
          // O cliente envia o envelope já criptografado; o servidor não recebe o texto claro.
        await db.query("INSERT INTO anitos_chat_group_invitations(id,group_id,inviter_id,invitee_id,status) VALUES($1,$2,$3,$4,'pending') ON CONFLICT(id) DO NOTHING",[inviteId,group.id,req.user.id,target.id]);
        await db.query("INSERT INTO anitos_chat_messages(id,sender_id,recipient_id,payload) VALUES($1,$2,$3,$4)",[messageId,req.user.id,target.id,JSON.stringify(entry.payload)]);
        sent.push(target.username);
      }
      return res.status(201).json({sent});
    }catch(err){console.error("[chat] Falha ao convidar membros:",err.message);return sendError(res,500,"Não foi possível enviar os convites.");}
  });
  app.get("/api/chat/group-invitations/:id",requireAuth,async(req,res)=>{
    try{
      const result=await db.query("SELECT id,status,group_id FROM anitos_chat_group_invitations WHERE id=$1 AND invitee_id=$2",[req.params.id,req.user.id]);
      if(!result.rows[0])return sendError(res,404,"Convite não encontrado.");
      return res.json({invitation:result.rows[0]});
    }catch(err){console.error("[chat] Falha ao consultar convite:",err.message);return sendError(res,500,"Não foi possível consultar o convite.");}
  });
  app.post("/api/chat/group-invitations/:id/:action",requireAuth,async(req,res)=>{
    const action=String(req.params.action||"");
    if(!["accept","decline"].includes(action)||!hasOnlyKeys(req.body,[]))return sendError(res,400,"Resposta ao convite inválida.");
    const client=await db.connect();
    try{
      await client.query("BEGIN");
      const found=await client.query("SELECT i.id,i.group_id,i.inviter_id,g.name FROM anitos_chat_group_invitations i JOIN anitos_chat_groups g ON g.id=i.group_id WHERE i.id=$1 AND i.invitee_id=$2 AND i.status='pending' AND EXISTS(SELECT 1 FROM anitos_chat_group_members inviter_member WHERE inviter_member.group_id=i.group_id AND inviter_member.user_id=i.inviter_id) FOR UPDATE OF i",[req.params.id,req.user.id]);
      if(!found.rows[0]){await client.query("ROLLBACK");return sendError(res,404,"Convite não encontrado ou já respondido.");}
      if(action==="accept"){
        const key=await client.query("SELECT 1 FROM anitos_chat_keys WHERE user_id=$1",[req.user.id]);
        if(!key.rows.length){await client.query("ROLLBACK");return sendError(res,409,"Ative o ANITOPE MSN antes de aceitar convites de grupo.");}
        await client.query("INSERT INTO anitos_chat_group_members(group_id,user_id,role) VALUES($1,$2,'member') ON CONFLICT DO NOTHING",[found.rows[0].group_id,req.user.id]);
        await client.query("UPDATE anitos_chat_groups SET updated_at=now() WHERE id=$1",[found.rows[0].group_id]);
      }
      await client.query("UPDATE anitos_chat_group_invitations SET status=$1,responded_at=now() WHERE id=$2",[action==="accept"?"accepted":"declined",req.params.id]);
      await client.query("COMMIT");
      return res.json({status:action==="accept"?"accepted":"declined",groupId:found.rows[0].group_id});
    }catch(err){try{await client.query("ROLLBACK")}catch{}console.error("[chat] Falha ao responder convite:",err.message);return sendError(res,500,"Não foi possível responder ao convite.");}
    finally{client.release();}
  });
  app.get("/api/chat/groups/:id/devices",requireAuth,async(req,res)=>{
    try{
      const member=await db.query("SELECT 1 FROM anitos_chat_group_members WHERE group_id=$1 AND user_id=$2",[req.params.id,req.user.id]);
      if(!member.rows.length)return sendError(res,404,"Grupo não encontrado.");
      const [memberRows,result]=await Promise.all([
        db.query("SELECT user_id FROM anitos_chat_group_members WHERE group_id=$1",[req.params.id]),
        db.query("SELECT d.user_id,d.device_id,d.public_jwk,d.signing_jwk,d.fingerprint FROM anitos_chat_group_members m JOIN anitos_chat_devices d ON d.user_id=m.user_id AND d.status='active' WHERE m.group_id=$1 ORDER BY d.user_id,d.device_id",[req.params.id])
      ]);
      const covered=new Set(result.rows.map(row=>row.user_id));
      if(memberRows.rows.length<2||memberRows.rows.some(row=>!covered.has(row.user_id)))return sendError(res,409,"Todos os participantes precisam ter ao menos um dispositivo E2EE ativo.");
      return res.json({devices:result.rows});
    }catch(err){console.error("[chat] Falha ao listar dispositivos do grupo:",err.message);return sendError(res,500,"Não foi possível consultar os dispositivos do grupo.");}
  });
  app.get("/api/chat/groups/:id/messages",requireAuth,async(req,res)=>{
    try{
      const member=await db.query("SELECT 1 FROM anitos_chat_group_members WHERE group_id=$1 AND user_id=$2",[req.params.id,req.user.id]);
      if(!member.rows.length)return sendError(res,404,"Grupo não encontrado.");
      const limit=Number(req.query.limit||200);
      if(!Number.isInteger(limit)||limit<1||limit>200)return sendError(res,400,"Limite de histórico inválido.");
      const beforeAt=typeof req.query.beforeAt==="string"?req.query.beforeAt:null;
      const beforeId=typeof req.query.beforeId==="string"?req.query.beforeId:null;
      if((beforeAt===null)!==(beforeId===null)||beforeAt!==null&&(!Number.isFinite(Date.parse(beforeAt))||beforeId.length<1||beforeId.length>128))return sendError(res,400,"Cursor de histórico inválido.");
      const result=await db.query(
        "SELECT m.id,m.group_id,m.sender_id,m.payload,m.created_at,sd.signing_jwk AS sender_signing_jwk FROM anitos_chat_group_messages m LEFT JOIN anitos_chat_devices sd ON sd.user_id=m.sender_id AND sd.device_id=m.payload->>'senderDeviceId' "+
        "WHERE m.group_id=$1 AND ($2::timestamptz IS NULL OR (m.created_at,m.id)<($2::timestamptz,$3::text)) "+
        "ORDER BY m.created_at DESC,m.id DESC LIMIT $4",
        [req.params.id,beforeAt,beforeId,limit+1]
      );
      const hasMore=result.rows.length>limit;
      const page=result.rows.slice(0,limit);
      const oldest=page[page.length-1];
      return res.json({messages:page.reverse(),hasMore,nextCursor:hasMore&&oldest?{beforeAt:oldest.created_at,beforeId:oldest.id}:null});
    }catch(err){console.error("[chat] Falha ao carregar mensagens do grupo:",err.message);return sendError(res,500,"Não foi possível carregar as mensagens do grupo.");}
  });
  app.post("/api/chat/groups/:id/messages",requireAuth,async(req,res)=>{
    const p=req.body?.payload;
    const b64=value=>typeof value==="string"&&value.length>=16&&value.length<=100000&&/^[A-Za-z0-9_-]+$/.test(value);
    const validJwk=value=>isPlainObject(value)&&value.kty==="EC"&&value.crv==="P-256"&&typeof value.x==="string"&&typeof value.y==="string"&&value.d===undefined&&/^[A-Za-z0-9_-]{43}$/.test(value.x)&&/^[A-Za-z0-9_-]{43}$/.test(value.y);
    const validRecipient=value=>isPlainObject(value)&&hasOnlyKeys(value,["userId","deviceId","wrapIv","wrappedKey"])&&typeof value.userId==="string"&&value.userId.length<=128&&typeof value.deviceId==="string"&&value.deviceId.length<=128&&typeof value.wrapIv==="string"&&/^[A-Za-z0-9_-]{16}$/.test(value.wrapIv)&&b64(value.wrappedKey);
    if(!hasOnlyKeys(req.body,["payload"])||!isPlainObject(p)||!hasOnlyKeys(p,["version","groupId","senderDeviceId","ephemeralPublicKey","iv","ciphertext","recipients","senderSignature"])||p.version!==3||p.groupId!==req.params.id||typeof p.senderDeviceId!=="string"||p.senderDeviceId.length<1||p.senderDeviceId.length>128||!validJwk(p.ephemeralPublicKey)||typeof p.iv!=="string"||!/^[A-Za-z0-9_-]{16}$/.test(p.iv)||!b64(p.ciphertext)||!b64(p.senderSignature)||!Array.isArray(p.recipients)||p.recipients.length<2||p.recipients.length>400||!p.recipients.every(validRecipient))return sendError(res,400,"Envelope EDWARD v3 de grupo inválido.");
    try{
      const membership=await db.query("SELECT 1 FROM anitos_chat_group_members WHERE group_id=$1 AND user_id=$2",[req.params.id,req.user.id]);
      if(!membership.rows.length)return sendError(res,404,"Grupo não encontrado.");
      const [memberRows,members]=await Promise.all([
        db.query("SELECT user_id FROM anitos_chat_group_members WHERE group_id=$1",[req.params.id]),
        db.query("SELECT d.user_id,d.device_id,d.signing_jwk FROM anitos_chat_group_members m JOIN anitos_chat_devices d ON d.user_id=m.user_id AND d.status='active' WHERE m.group_id=$1 ORDER BY d.user_id,d.device_id",[req.params.id])
      ]);
      const covered=new Set(members.rows.map(row=>row.user_id));
      if(memberRows.rows.length<2||memberRows.rows.some(row=>!covered.has(row.user_id)))return sendError(res,409,"Todos os participantes precisam ter ao menos um dispositivo E2EE ativo.");
      const expected=members.rows.map(row=>row.user_id+"|"+row.device_id).sort();
      const actual=p.recipients.map(row=>row.userId+"|"+row.deviceId).sort();
      const sender=members.rows.find(row=>row.user_id===req.user.id&&row.device_id===p.senderDeviceId);
      if(!sender||!sender.signing_jwk)return sendError(res,403,"O dispositivo remetente não está autorizado neste grupo.");
      if(expected.length<2||expected.length>400||new Set(actual).size!==actual.length||actual.join("\n")!==expected.join("\n"))return sendError(res,409,"Os destinatários EDWARD não correspondem a todos os dispositivos ativos do grupo.");
      const signedDocument={senderId:req.user.id,version:p.version,groupId:p.groupId,senderDeviceId:p.senderDeviceId,ephemeralPublicKey:p.ephemeralPublicKey,iv:p.iv,ciphertext:p.ciphertext,recipients:p.recipients.slice().sort((a,b)=>((a.userId+"|"+a.deviceId)<(b.userId+"|"+b.deviceId)?-1:(a.userId+"|"+a.deviceId)>(b.userId+"|"+b.deviceId)?1:0))};
      if(!verifyDeviceSignature(sender.signing_jwk,signedDocument,p.senderSignature))return sendError(res,403,"A assinatura EDWARD do dispositivo remetente é inválida.");
      const allowed=await consumeRateLimit(db,"chat:group:send:"+req.user.id,40,60_000);
      if(!allowed)return sendError(res,429,"Você enviou mensagens demais. Aguarde um instante.");
      const id=crypto.randomUUID();
      const result=await db.query("INSERT INTO anitos_chat_group_messages(id,group_id,sender_id,payload) VALUES($1,$2,$3,$4) RETURNING id,group_id,sender_id,payload,created_at",[id,req.params.id,req.user.id,JSON.stringify(p)]);
      await db.query("UPDATE anitos_chat_groups SET updated_at=now() WHERE id=$1",[req.params.id]);
      const message=result.rows[0],io=app.get("io");
      if(io){const event={messageId:message.id,groupId:message.group_id,senderId:message.sender_id,createdAt:message.created_at};for(const userId of new Set(members.rows.map(member=>member.user_id)))io.to("chat:user:"+userId).emit("chat:group:new",event);}
      return res.status(201).json({message});
    }catch(err){console.error("[chat] Falha ao enviar mensagem ao grupo:",err.message);return sendError(res,500,"Não foi possível enviar a mensagem ao grupo.");}
  });
  app.post("/api/blocks/:username",requireAuth,async(req,res)=>{
    try{
      const target=await findSocialUser(req.params.username);
      if(!target)return sendError(res,404,"Usuário não encontrado.");
      if(target.id===req.user.id)return sendError(res,400,"Você não pode bloquear a si mesmo.");
      const [one,two]=orderedPair(req.user.id,target.id);
      await db.query(
        "INSERT INTO friendships(user_id_1,user_id_2,status,requested_by,blocked_by,previous_status) VALUES($1,$2,'blocked',NULL,$3,NULL) "+
        "ON CONFLICT(user_id_1,user_id_2) DO UPDATE SET previous_status=CASE WHEN friendships.status='blocked' THEN friendships.previous_status ELSE friendships.status END,status='blocked',blocked_by=EXCLUDED.blocked_by,updated_at=now()",
        [one,two,req.user.id]
      );
      res.json({blocked:true});
    }catch(err){console.error("[social] Falha ao bloquear:",err.message);sendError(res,500,"Não foi possível bloquear este usuário.");}
  });

  app.delete("/api/blocks/:username",requireAuth,async(req,res)=>{
    try{
      const target=await findSocialUser(req.params.username);
      if(!target)return sendError(res,404,"Usuário não encontrado.");
      const [one,two]=orderedPair(req.user.id,target.id);
      const existing=await getFriendship(req.user.id,target.id);
      if(existing?.status==="blocked"&&existing.blocked_by===req.user.id){
        if(existing.previous_status){
          await db.query("UPDATE friendships SET status=previous_status,previous_status=NULL,blocked_by=NULL,updated_at=now() WHERE user_id_1=$1 AND user_id_2=$2 AND status='blocked' AND blocked_by=$3",[one,two,req.user.id]);
        }else{
          await db.query("DELETE FROM friendships WHERE user_id_1=$1 AND user_id_2=$2 AND status='blocked' AND blocked_by=$3",[one,two,req.user.id]);
        }
      }
      res.json({blocked:false,relationship:existing?.previous_status==="accepted"?"friends":existing?.previous_status||"none"});
    }catch(err){console.error("[social] Falha ao desbloquear:",err.message);sendError(res,500,"Não foi possível desbloquear este usuário.");}
  });

  app.get("/api/public-profile/:username/posts",requireAuth,async(req,res)=>{
    try{
      const target=await findSocialUser(req.params.username);
      if(!target)return sendError(res,404,"Perfil não encontrado.");
      if(!await canViewProfile(target.id,req.user.id))return sendError(res,404,"Perfil não encontrado.");
      if(await blockedBetween(req.user.id,target.id))return sendError(res,403,"Este perfil não está disponível.");
      const result=await db.query(
        "SELECT p.id,p.subject,p.content,p.created_at,p.visibility,p.edited_at,p.user_id,p.community_id,"+
        "coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username,'Usuário') AS display_name,"+
        "split_part(coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username,'Usuário'),' ',1) AS short_name,"+
        "u.username,u.profile_photo_url,(p.user_id=$2 OR $3::boolean OR (p.community_id IS NOT NULL AND (c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members moderator WHERE moderator.community_id=p.community_id AND moderator.user_id=$2 AND moderator.role='moderator')))) AS can_delete,"+
        "(SELECT count(*)::int FROM anitos_post_replies r WHERE r.post_id=p.id) AS reply_count,"+
        "(SELECT count(*)::int FROM anitos_post_reactions x WHERE x.post_id=p.id) AS reaction_count "+
        "FROM anitos_posts p JOIN anitos_users u ON u.id=p.user_id LEFT JOIN anitos_communities c ON c.id=p.community_id "+
        "WHERE p.user_id=$1 AND (p.visibility='public' OR p.user_id=$2) AND (p.user_id=$2 OR COALESCE((SELECT s.preferences->'privacy'->>'postsVisibility' FROM anitos_user_settings s WHERE s.user_id=p.user_id),'public')='public' OR (COALESCE((SELECT s.preferences->'privacy'->>'postsVisibility' FROM anitos_user_settings s WHERE s.user_id=p.user_id),'public')='friends' AND EXISTS(SELECT 1 FROM friendships pf WHERE pf.status='accepted' AND ((pf.user_id_1=p.user_id AND pf.user_id_2=$2) OR (pf.user_id_2=p.user_id AND pf.user_id_1=$2))))) AND (p.community_id IS NULL OR c.visibility='public' OR c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members cm WHERE cm.community_id=c.id AND cm.user_id=$2)) AND u.account_status='active' AND (u.moderation_status='active' OR (u.moderation_status='suspended' AND u.suspended_until IS NOT NULL AND u.suspended_until<=now())) ORDER BY p.created_at DESC LIMIT 100",
        [target.id,req.user.id,Boolean(req.user.dev)]
      );
      res.json({posts:result.rows.map(post=>({...post,content:sanitizeProfileBiography(post.content)}))});
    }catch(err){console.error("[social] Falha ao listar postagens do perfil:",err.message);sendError(res,500,"Não foi possível carregar as postagens deste perfil.");}
  });

  app.get("/api/posts", requireAuth, async (req, res) => {
    try {
      const communityId=String(req.query.community_id||"").trim();
      if(communityId){
        const access=await db.query("SELECT c.id FROM anitos_communities c WHERE c.id=$1 AND (c.visibility='public' OR c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=c.id AND m.user_id=$2))",[communityId,req.user.id]);
        if(!access.rows[0])return sendError(res,404,"Comunidade não encontrada ou privada.");
      }
      const params=[req.user.id,communityId||null,Boolean(req.user.dev)];
      let postFilter=req.query.scope==="own"?"p.user_id=$1":"(p.visibility='public' OR p.user_id=$1) AND (p.user_id=$1 OR COALESCE((SELECT s.preferences->'privacy'->>'postsVisibility' FROM anitos_user_settings s WHERE s.user_id=p.user_id),'public')='public' OR (COALESCE((SELECT s.preferences->'privacy'->>'postsVisibility' FROM anitos_user_settings s WHERE s.user_id=p.user_id),'public')='friends' AND EXISTS(SELECT 1 FROM friendships pf WHERE pf.status='accepted' AND ((pf.user_id_1=p.user_id AND pf.user_id_2=$1) OR (pf.user_id_2=p.user_id AND pf.user_id_1=$1)))))";
      if(communityId){postFilter+=" AND p.community_id=$2";}
      else postFilter+=" AND ($2::text IS NULL) AND (p.community_id IS NULL OR c.visibility='public' OR c.owner_id=$1 OR EXISTS(SELECT 1 FROM anitos_community_members cm WHERE cm.community_id=c.id AND cm.user_id=$1))";
      const result = await db.query(
        `SELECT p.id,p.subject,p.content,p.created_at,p.visibility,p.edited_at,p.user_id,p.community_id,
          c.name AS community_name,c.visibility AS community_visibility,
          coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username,'Usuário') AS display_name,
          split_part(coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username,'Usuário'),' ',1) AS short_name,
          u.username,u.profile_photo_url,
          (p.user_id=$1 OR $3::boolean OR (p.community_id IS NOT NULL AND (c.owner_id=$1 OR EXISTS(SELECT 1 FROM anitos_community_members moderator WHERE moderator.community_id=p.community_id AND moderator.user_id=$1 AND moderator.role='moderator')))) AS can_delete,
          (SELECT count(*)::int FROM anitos_post_replies r WHERE r.post_id=p.id) AS reply_count,
          (SELECT count(*)::int FROM anitos_post_reactions x WHERE x.post_id=p.id) AS reaction_count,
           coalesce((SELECT json_agg(json_build_object('reaction',g.reaction,'count',g.total) ORDER BY g.reaction) FROM (SELECT reaction,count(*)::int AS total FROM anitos_post_reactions WHERE post_id=p.id GROUP BY reaction) g),'[]'::json) AS reaction_summary,
           (SELECT x.reaction FROM anitos_post_reactions x WHERE x.post_id=p.id AND x.user_id=$1) AS user_reaction,
          EXISTS(SELECT 1 FROM anitos_post_reactions x WHERE x.post_id=p.id AND x.user_id=$1) AS reacted,
          CASE WHEN cp.id IS NULL THEN NULL ELSE json_build_object(
            'id',cp.id,'question',cp.question,'question_image',cp.question_image,'options',cp.options,'ends_at',cp.ends_at,
            'can_vote',(c.owner_id=$1 OR EXISTS(SELECT 1 FROM anitos_community_members voter WHERE voter.community_id=c.id AND voter.user_id=$1)),
            'my_vote',(SELECT option_index FROM anitos_community_poll_votes v WHERE v.poll_id=cp.id AND v.user_id=$1),
            'vote_counts',COALESCE((SELECT json_agg(json_build_object('option_index',counts.option_index,'votes',counts.votes) ORDER BY counts.option_index) FROM (SELECT option_index,count(*)::int AS votes FROM anitos_community_poll_votes WHERE poll_id=cp.id GROUP BY option_index) counts),'[]'::json)
          ) END AS poll
         FROM anitos_posts p JOIN anitos_users u ON u.id=p.user_id
         LEFT JOIN anitos_communities c ON c.id=p.community_id
         LEFT JOIN anitos_community_polls cp ON cp.post_id=p.id
         WHERE ${postFilter}
           AND (p.user_id=$1 OR COALESCE((SELECT s.preferences->'privacy'->>'postsVisibility' FROM anitos_user_settings s WHERE s.user_id=p.user_id),'public')='public' OR (COALESCE((SELECT s.preferences->'privacy'->>'postsVisibility' FROM anitos_user_settings s WHERE s.user_id=p.user_id),'public')='friends' AND EXISTS(SELECT 1 FROM friendships pf WHERE pf.status='accepted' AND ((pf.user_id_1=p.user_id AND pf.user_id_2=$1) OR (pf.user_id_2=p.user_id AND pf.user_id_1=$1)))))
            AND u.account_status='active' AND (u.moderation_status='active' OR (u.moderation_status='suspended' AND u.suspended_until IS NOT NULL AND u.suspended_until<=now()))
           AND NOT EXISTS (SELECT 1 FROM friendships f WHERE f.status='blocked' AND ((f.user_id_1=$1 AND f.user_id_2=p.user_id) OR (f.user_id_2=$1 AND f.user_id_1=p.user_id)))
         ORDER BY p.created_at DESC ${req.query.scope === "own" ? "" : "LIMIT 40"}`,params
      );
      const ownPostCount=await db.query("SELECT count(*)::int AS count FROM anitos_posts WHERE user_id=$1",[req.user.id]);
      res.json({posts: result.rows.map(post=>({...post,content:sanitizeProfileBiography(post.content)})),own_post_count:ownPostCount.rows[0]?.count||0});
    } catch (err) {
      console.error("[posts] Falha ao listar:", err.message);
      sendError(res, 500, "Não foi possível carregar as postagens.");
    }
  });

  app.post("/api/posts", requireAuth, limitPostCreation(db), async (req, res) => {
    if (!hasOnlyKeys(req.body, ["subject", "content", "visibility", "communityId", "postType", "poll"]) ||
      (req.body.subject !== undefined && (typeof req.body.subject !== "string" || req.body.subject.length > 50)) ||
      (req.body.visibility !== undefined && !["public", "private"].includes(req.body.visibility)) ||
      (req.body.communityId !== undefined && (typeof req.body.communityId !== "string" || req.body.communityId.length > 100)) ||
      (req.body.postType !== undefined && !["text", "poll"].includes(req.body.postType))) {
      return sendError(res, 400, "Os campos enviados para a publicação são inválidos.");
    }
    const postType=req.body.postType==="poll"?"poll":"text";
    const subject=typeof req.body.subject==="string"?req.body.subject.trim().slice(0,50):"";
    const communityId=typeof req.body.communityId==="string"?req.body.communityId.trim():"";
    const visibility=req.body.visibility==="private"?"private":"public";
    let content="";
    let pollData=null;
    if(postType==="poll"){
      if(!communityId)return sendError(res,400,"Enquetes precisam pertencer a uma comunidade.");
      if(!isPlainObject(req.body.poll)||!hasOnlyKeys(req.body.poll,["question","questionImage","options","endsAt"]))return sendError(res,400,"Os dados da enquete são inválidos.");
      const question=typeof req.body.poll.question==="string"?req.body.poll.question.trim():"";
      const imageIsValid=value=>value===undefined||value===null||value===""||(typeof value==="string"&&value.length<=220000&&/^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(value));
      const questionImage=req.body.poll.questionImage||null;
      const rawOptions=Array.isArray(req.body.poll.options)?req.body.poll.options:[];
      const options=rawOptions.map(option=>isPlainObject(option)&&hasOnlyKeys(option,["text","image"])?{text:typeof option.text==="string"?option.text.trim():"",image:option.image||null}:null);
      if(question.length<3||question.length>300||!imageIsValid(questionImage)||options.length<2||options.length>20||
        options.some(option=>!option||option.text.length<1||option.text.length>100||!imageIsValid(option.image))||
        new Set(options.map(option=>option.text.toLocaleLowerCase("pt-BR"))).size!==options.length) {
        return sendError(res,400,"Informe uma pergunta e de 2 a 20 opções diferentes e válidas. Cada imagem deve ter até 150 KB.");
      }
      let endsAt=null;
      if(req.body.poll.endsAt!==undefined&&req.body.poll.endsAt!==null&&req.body.poll.endsAt!==""){
        const parsed=new Date(req.body.poll.endsAt);
        if(Number.isNaN(parsed.getTime())||parsed.getTime()<=Date.now())return sendError(res,400,"O encerramento precisa ser uma data futura válida.");
        endsAt=parsed.toISOString();
      }
      pollData={question,questionImage,options,endsAt};
      content=" ";
    }else{
      if(req.body.poll!==undefined||typeof req.body.content!=="string")return sendError(res,400,"Os campos enviados para a publicação são inválidos.");
      const rawContent=req.body.content.trim();
      content=sanitizeProfileBiography(rawContent).trim();
      const visibleText=getPostVisibleText(content);
      if(!visibleText&&!/<(img|audio|iframe)\b/i.test(content))return sendError(res,400,"Escreva algo ou adicione uma mídia antes de postar.");
      if(Array.from(visibleText).length>500)return sendError(res,400,"A publicação deve ter no máximo 500 caracteres.");
    }
    let client;
    try{
      if(communityId){
        const access=await db.query("SELECT c.id FROM anitos_communities c WHERE c.id=$1 AND (c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=c.id AND m.user_id=$2))",[communityId,req.user.id]);
        if(!access.rows[0])return sendError(res,403,"Você precisa participar da comunidade para publicar nela.");
      }
      const id=crypto.randomUUID();
      client=await db.connect();
      await client.query("BEGIN");
      const postResult=await client.query(
        "INSERT INTO anitos_posts(id,user_id,subject,content,visibility,community_id) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,subject,content,created_at,visibility,community_id",
        [id,req.user.id,postType==="poll"?"Enquete":subject,content,visibility,communityId||null]
      );
      let poll=null;
      if(pollData){
        const pollId=crypto.randomUUID();
        const result=await client.query(
          "INSERT INTO anitos_community_polls(id,community_id,author_id,question,question_image,options,ends_at,post_id) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8) RETURNING id,question,question_image,options,ends_at,created_at",
          [pollId,communityId,req.user.id,pollData.question,pollData.questionImage,JSON.stringify(pollData.options),pollData.endsAt,id]
        );
        poll=result.rows[0];
      }
      await notifyMentionTargets(client,pollData?.question||content,req.user.id,"post",id);
      await client.query("COMMIT");
      res.status(201).json({post:{...postResult.rows[0],user_id:req.user.id,display_name:req.user.displayName,short_name:req.user.shortName,username:req.user.username,profile_photo_url:req.user.profilePhoto,poll}});
    }catch(err){
      if(client){try{await client.query("ROLLBACK");}catch{}}
      console.error("[posts] Falha ao criar:",err.message);
      sendError(res,500,"Não foi possível publicar sua postagem.");
    }finally{client?.release();}
  });

  app.patch("/api/posts/:id", requireAuth, async (req,res) => {
    if (!hasOnlyKeys(req.body, ["subject", "content"]) || typeof req.body.content !== "string" || (req.body.subject !== undefined && (typeof req.body.subject !== "string" || req.body.subject.length > 50))) return sendError(res, 400, "Os campos enviados para a postagem são inválidos.");
    const subject=typeof req.body?.subject==="string"?req.body.subject.trim().slice(0,50):"";
    const rawContent=typeof req.body?.content==="string"?req.body.content.trim():"";
    const content=sanitizeProfileBiography(rawContent).trim();
    const visibleText=getPostVisibleText(content);
    if(!visibleText&&!/<(img|audio|iframe)\b/i.test(content))return sendError(res,400,"A postagem não pode ficar vazia.");
    if(Array.from(visibleText).length>500)return sendError(res,400,"A publicação deve ter no máximo 500 caracteres.");
    try{
      const result=await db.query("UPDATE anitos_posts SET subject=$1,content=$2,edited_at=now() WHERE id=$3 AND user_id=$4 RETURNING id,subject,content,created_at,visibility,edited_at",[subject,content,req.params.id,req.user.id]);
      if(!result.rows[0])return sendError(res,404,"Postagem não encontrada ou você não é o autor.");
      res.json({post:result.rows[0]});
    }catch(err){console.error("[posts] Falha ao editar:",err.message);sendError(res,500,"Não foi possível editar a postagem.");}
  });

  app.delete("/api/posts/:id", requireAuth, async (req,res) => {
    try{
      const result=await db.query(
        "DELETE FROM anitos_posts p WHERE p.id=$1 AND (p.user_id=$2 OR $3::boolean OR EXISTS(SELECT 1 FROM anitos_communities c WHERE c.id=p.community_id AND (c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members moderator WHERE moderator.community_id=c.id AND moderator.user_id=$2 AND moderator.role='moderator')))) RETURNING p.id",
        [req.params.id,req.user.id,Boolean(req.user.dev)]
      );
      if(!result.rows[0])return sendError(res,404,"Postagem não encontrada ou você não tem permissão para excluí-la.");
      res.json({ok:true});
    }catch(err){console.error("[posts] Falha ao excluir:",err.message);sendError(res,500,"Não foi possível excluir a postagem.");}
  });

  app.get("/api/posts/:id/replies", requireAuth, async (req,res) => {
    try{
      const visible=await db.query("SELECT p.id FROM anitos_posts p JOIN anitos_users author ON author.id=p.user_id LEFT JOIN anitos_communities c ON c.id=p.community_id WHERE p.id=$1 AND (p.visibility='public' OR p.user_id=$2) AND (p.user_id=$2 OR COALESCE((SELECT s.preferences->'privacy'->>'postsVisibility' FROM anitos_user_settings s WHERE s.user_id=p.user_id),'public')='public' OR (COALESCE((SELECT s.preferences->'privacy'->>'postsVisibility' FROM anitos_user_settings s WHERE s.user_id=p.user_id),'public')='friends' AND EXISTS(SELECT 1 FROM friendships pf WHERE pf.status='accepted' AND ((pf.user_id_1=p.user_id AND pf.user_id_2=$2) OR (pf.user_id_2=p.user_id AND pf.user_id_1=$2))))) AND (p.community_id IS NULL OR c.visibility='public' OR c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=c.id AND m.user_id=$2)) AND author.account_status='active' AND (author.moderation_status='active' OR (author.moderation_status='suspended' AND author.suspended_until IS NOT NULL AND author.suspended_until<=now())) AND NOT EXISTS (SELECT 1 FROM friendships f WHERE f.status='blocked' AND ((f.user_id_1=$2 AND f.user_id_2=p.user_id) OR (f.user_id_2=$2 AND f.user_id_1=p.user_id)))",[req.params.id,req.user.id]);
      if(!visible.rows[0])return sendError(res,404,"Postagem não encontrada.");
      const result=await db.query(`SELECT r.id,r.content,r.created_at,r.user_id,r.parent_reply_id,
        coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username,'Usuário') AS display_name,u.username,u.profile_photo_url,
        coalesce((SELECT jsonb_object_agg(summary.reaction,summary.total) FROM (
          SELECT x.reaction,count(*)::int AS total FROM anitos_reply_reactions x
          WHERE x.reply_id=r.id GROUP BY x.reaction
        ) summary),'{}'::jsonb) AS reaction_summary,
        (SELECT x.reaction FROM anitos_reply_reactions x WHERE x.reply_id=r.id AND x.user_id=$2) AS user_reaction
        FROM anitos_post_replies r JOIN anitos_users u ON u.id=r.user_id
        WHERE r.post_id=$1 AND u.account_status='active' AND NOT EXISTS (SELECT 1 FROM friendships f WHERE f.status='blocked' AND ((f.user_id_1=$2 AND f.user_id_2=r.user_id) OR (f.user_id_2=$2 AND f.user_id_1=r.user_id))) ORDER BY r.created_at ASC LIMIT 300`,[req.params.id,req.user.id]);
      res.json({replies:result.rows});
    }catch(err){console.error("[posts] Falha ao listar respostas:",err.message);sendError(res,500,"Não foi possível carregar as respostas.");}
  });

  app.post("/api/posts/:id/replies", requireAuth, async (req,res) => {
    const content=typeof req.body?.content==="string"?req.body.content.trim():"";
    const parentReplyId=typeof req.body?.parentReplyId==="string"?req.body.parentReplyId:"";
    if(!content)return sendError(res,400,"Escreva uma resposta.");
    if(content.length>1000)return sendError(res,400,"A resposta deve ter no máximo 1.000 caracteres.");
    try{
      const visible=await db.query("SELECT p.id FROM anitos_posts p JOIN anitos_users author ON author.id=p.user_id LEFT JOIN anitos_communities c ON c.id=p.community_id WHERE p.id=$1 AND (p.visibility='public' OR p.user_id=$2) AND (p.user_id=$2 OR COALESCE((SELECT s.preferences->'privacy'->>'postsVisibility' FROM anitos_user_settings s WHERE s.user_id=p.user_id),'public')='public' OR (COALESCE((SELECT s.preferences->'privacy'->>'postsVisibility' FROM anitos_user_settings s WHERE s.user_id=p.user_id),'public')='friends' AND EXISTS(SELECT 1 FROM friendships pf WHERE pf.status='accepted' AND ((pf.user_id_1=p.user_id AND pf.user_id_2=$2) OR (pf.user_id_2=p.user_id AND pf.user_id_1=$2))))) AND (p.community_id IS NULL OR c.visibility='public' OR c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=c.id AND m.user_id=$2)) AND author.account_status='active' AND (author.moderation_status='active' OR (author.moderation_status='suspended' AND author.suspended_until IS NOT NULL AND author.suspended_until<=now())) AND NOT EXISTS (SELECT 1 FROM friendships f WHERE f.status='blocked' AND ((f.user_id_1=$2 AND f.user_id_2=p.user_id) OR (f.user_id_2=$2 AND f.user_id_1=p.user_id)))",[req.params.id,req.user.id]);
      if(!visible.rows[0])return sendError(res,404,"Postagem não encontrada.");
      if(parentReplyId){const parent=await db.query("SELECT r.id FROM anitos_post_replies r WHERE r.id=$1 AND r.post_id=$2 AND NOT EXISTS (SELECT 1 FROM friendships f WHERE f.status='blocked' AND ((f.user_id_1=$3 AND f.user_id_2=r.user_id) OR (f.user_id_2=$3 AND f.user_id_1=r.user_id)))",[parentReplyId,req.params.id,req.user.id]);if(!parent.rows[0])return sendError(res,400,"Resposta original não encontrada ou indisponível.");}
      const id=crypto.randomUUID();
      const result=await db.query("INSERT INTO anitos_post_replies(id,post_id,user_id,parent_reply_id,content) VALUES($1,$2,$3,$4,$5) RETURNING id,content,created_at,user_id,parent_reply_id",[id,req.params.id,req.user.id,parentReplyId||null,content]);
      try{await notifyMentionTargets(db,content,req.user.id,"reply",id);}catch(mentionError){console.error("[posts] Falha ao gerar notificações de menção:",mentionError.message);}
      res.status(201).json({reply:{...result.rows[0],display_name:req.user.displayName,username:req.user.username,profile_photo_url:req.user.profilePhoto,reaction_count:0,reacted:false}});
    }catch(err){console.error("[posts] Falha ao responder:",err.message);sendError(res,500,"Não foi possível enviar a resposta.");}
  });

  app.post("/api/posts/:postId/replies/:replyId/react",requireAuth,async(req,res)=>{
    const allowed=["smile","heart","LMAO","wub","cool","cry","shocked","wassat","VERY-ANGRY"];
    const reaction=typeof req.body?.reaction==="string"?req.body.reaction:"smile";
    if(!allowed.includes(reaction))return sendError(res,400,"Reação inválida.");
    try{
      const visible=await db.query("SELECT r.id FROM anitos_post_replies r JOIN anitos_posts p ON p.id=r.post_id JOIN anitos_users author ON author.id=p.user_id LEFT JOIN anitos_communities c ON c.id=p.community_id WHERE r.id=$1 AND p.id=$2 AND (p.visibility='public' OR p.user_id=$3) AND (p.user_id=$3 OR COALESCE((SELECT s.preferences->'privacy'->>'postsVisibility' FROM anitos_user_settings s WHERE s.user_id=p.user_id),'public')='public' OR (COALESCE((SELECT s.preferences->'privacy'->>'postsVisibility' FROM anitos_user_settings s WHERE s.user_id=p.user_id),'public')='friends' AND EXISTS(SELECT 1 FROM friendships pf WHERE pf.status='accepted' AND ((pf.user_id_1=p.user_id AND pf.user_id_2=$3) OR (pf.user_id_2=p.user_id AND pf.user_id_1=$3))))) AND (p.community_id IS NULL OR c.visibility='public' OR c.owner_id=$3 OR EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=c.id AND m.user_id=$3)) AND author.account_status='active' AND (author.moderation_status='active' OR (author.moderation_status='suspended' AND author.suspended_until IS NOT NULL AND author.suspended_until<=now())) AND NOT EXISTS (SELECT 1 FROM friendships f WHERE f.status='blocked' AND ((f.user_id_1=$3 AND f.user_id_2=p.user_id) OR (f.user_id_2=$3 AND f.user_id_1=p.user_id) OR (f.user_id_1=$3 AND f.user_id_2=r.user_id) OR (f.user_id_2=$3 AND f.user_id_1=r.user_id)))",[req.params.replyId,req.params.postId,req.user.id]);
      if(!visible.rows[0])return sendError(res,404,"Resposta não encontrada.");
      const existing=await db.query("SELECT reaction FROM anitos_reply_reactions WHERE reply_id=$1 AND user_id=$2",[req.params.replyId,req.user.id]);
      if(existing.rows[0]?.reaction===reaction)await db.query("DELETE FROM anitos_reply_reactions WHERE reply_id=$1 AND user_id=$2",[req.params.replyId,req.user.id]);
      else await db.query("INSERT INTO anitos_reply_reactions(reply_id,user_id,reaction) VALUES($1,$2,$3) ON CONFLICT(reply_id,user_id) DO UPDATE SET reaction=EXCLUDED.reaction,created_at=now()",[req.params.replyId,req.user.id,reaction]);
      const summary=await db.query("SELECT reaction,count(*)::int AS count FROM anitos_reply_reactions WHERE reply_id=$1 GROUP BY reaction",[req.params.replyId]);
      const own=await db.query("SELECT reaction FROM anitos_reply_reactions WHERE reply_id=$1 AND user_id=$2",[req.params.replyId,req.user.id]);
      res.json({reacted:!!own.rows[0],reaction:own.rows[0]?.reaction||null,reaction_summary:Object.fromEntries(summary.rows.map(row=>[row.reaction,row.count]))});
    }catch(err){console.error("[posts] Falha ao reagir à resposta:",err.message);sendError(res,500,"Não foi possível registrar sua reação.");}
  });

  app.get("/api/public-profile/:username",requireAuth,async(req,res)=>{
    try{
      const result=await db.query(`SELECT id,display_name,employee_name,username,profile_photo_url,profile_banner_url,profile_fields,profile_details,motivation,created_at
        FROM anitos_users WHERE lower(username)=lower($1) AND account_status='active' AND moderation_status<>'banned' LIMIT 1`,[String(req.params.username||"").slice(0,32)]);
      if(!result.rows[0])return sendError(res,404,"Perfil não encontrado.");
      const row=result.rows[0];
      if(!await canViewProfile(row.id,req.user.id))return sendError(res,404,"Perfil não encontrado ou indisponível.");
      if(await blockedBetween(req.user.id,row.id))return sendError(res,404,"Perfil não encontrado ou indisponível.");
      if(row.id!==req.user.id){const visitorPrivacy=await getUserPrivacySettings(req.user.id),ownerPrivacy=await getUserPrivacySettings(row.id);if(visitorPrivacy.trackProfileVisits&&ownerPrivacy.trackProfileVisits)await db.query("INSERT INTO anitos_profile_visitors(profile_user_id,visitor_user_id,visited_at) VALUES($1,$2,now()) ON CONFLICT(profile_user_id,visitor_user_id) DO UPDATE SET visited_at=now() WHERE anitos_profile_visitors.visited_at<now()-interval '30 minutes'",[row.id,req.user.id]);}
      const displayName=(row.display_name&&row.display_name.trim())||row.employee_name||row.username||"Usuário";
      const storedDetails=row.profile_details&&typeof row.profile_details==="object"&&!Array.isArray(row.profile_details)?row.profile_details:{};
      const publicKeys=["country","gender","civilStatus","activities","education","college","diploma","course","sector","profession","biography"];
      const details=Object.fromEntries(publicKeys.filter(key=>storedDetails[key]!==undefined).map(key=>[key,storedDetails[key]]));
      if(typeof details.biography==="string")details.biography=sanitizeProfileBiography(details.biography);
      const fields=Array.isArray(row.profile_fields)?row.profile_fields.slice(0,40):[];
      res.json({profile:{id:row.id,username:row.username,displayName,profilePhoto:row.profile_photo_url,profileBanner:row.profile_banner_url,profileDetails:details,customFields:fields,motivation:row.motivation||"",createdAt:row.created_at}});
    }catch(err){console.error("[profile] Falha ao abrir perfil público:",err.message);sendError(res,500,"Não foi possível carregar o perfil.");}
  });

  app.get("/api/public-profile/:username/friends",requireAuth,async(req,res)=>{
    try{
      const profile=await db.query("SELECT id FROM anitos_users WHERE lower(username)=lower($1) AND account_status='active' AND moderation_status<>'banned'",[String(req.params.username||"").slice(0,32)]);
      if(!profile.rows[0])return sendError(res,404,"Perfil não encontrado.");
      if(!await canViewProfile(profile.rows[0].id,req.user.id))return sendError(res,404,"Perfil não encontrado.");
      if(await blockedBetween(req.user.id,profile.rows[0].id))return sendError(res,404,"Perfil não encontrado ou indisponível.");
      const ownerPrivacy=await getUserPrivacySettings(profile.rows[0].id);
      if(profile.rows[0].id!==req.user.id&&(ownerPrivacy.friendsVisibility==="private"||(ownerPrivacy.friendsVisibility==="friends"&&(await getFriendship(profile.rows[0].id,req.user.id))?.status!=="accepted")))return sendError(res,404,"Lista de amigos indisponível.");
      const result=await db.query(
        `SELECT u.id,u.username,coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username) AS display_name,u.profile_photo_url
         FROM friendships f JOIN anitos_users u ON u.id=CASE WHEN f.user_id_1=$1 THEN f.user_id_2 ELSE f.user_id_1 END
         WHERE (f.user_id_1=$1 OR f.user_id_2=$1)
           AND f.status='accepted' AND u.account_status='active'
         ORDER BY f.updated_at DESC LIMIT 300`,
        [profile.rows[0].id]
      );
      res.json({users:result.rows});
    }catch(err){console.error("[profile] Falha ao listar amigos públicos:",err.message);sendError(res,500,"Não foi possível carregar os amigos deste perfil.");}
  });

  app.get("/api/public-profile/:username/campaigns",requireAuth,async(req,res)=>{
    try{
      const profile=await db.query("SELECT id FROM anitos_users WHERE lower(username)=lower($1) AND account_status='active' AND moderation_status<>'banned'",[String(req.params.username||"").slice(0,32)]);
      if(!profile.rows[0])return sendError(res,404,"Perfil não encontrado.");
      if(!await canViewProfile(profile.rows[0].id,req.user.id))return sendError(res,404,"Perfil não encontrado.");
      if(await blockedBetween(req.user.id,profile.rows[0].id))return sendError(res,404,"Perfil não encontrado ou indisponível.");
      const ownerPrivacy=await getUserPrivacySettings(profile.rows[0].id);
      if(profile.rows[0].id!==req.user.id&&(ownerPrivacy.campaignsVisibility==="private"||(ownerPrivacy.campaignsVisibility==="friends"&&(await getFriendship(profile.rows[0].id,req.user.id))?.status!=="accepted")))return sendError(res,404,"Campanhas indisponíveis.");
      const result=await db.query(
        `SELECT c.id,c.title,(c.owner_id=$1) AS is_owner
         FROM anitos_campaigns c
         WHERE c.owner_id=$1 OR EXISTS(
           SELECT 1 FROM anitos_campaign_members m WHERE m.campaign_id=c.id AND m.user_id=$1
         )
         ORDER BY c.updated_at DESC LIMIT 100`,
        [profile.rows[0].id]
      );
      res.json({campaigns:result.rows});
    }catch(err){console.error("[profile] Falha ao listar campanhas públicas:",err.message);sendError(res,500,"Não foi possível carregar as campanhas deste perfil.");}
  });

  app.get("/api/public-profile/:username/testimonials",requireAuth,async(req,res)=>{
    try{
      const profile=await db.query("SELECT id FROM anitos_users WHERE lower(username)=lower($1) AND account_status='active' AND moderation_status<>'banned'",[String(req.params.username||"").slice(0,32)]);
      if(!profile.rows[0])return sendError(res,404,"Perfil não encontrado.");
      if(!await canViewProfile(profile.rows[0].id,req.user.id))return sendError(res,404,"Perfil não encontrado.");
      if(await blockedBetween(req.user.id,profile.rows[0].id))return sendError(res,404,"Perfil não encontrado ou indisponível.");
      const ownerPrivacy=await getUserPrivacySettings(profile.rows[0].id);
      if(profile.rows[0].id!==req.user.id&&(ownerPrivacy.testimonialsVisibility==="private"||(ownerPrivacy.testimonialsVisibility==="friends"&&(await getFriendship(profile.rows[0].id,req.user.id))?.status!=="accepted")))return sendError(res,404,"Depoimentos indisponíveis.");
      const result=await db.query(`SELECT t.id,t.content,t.created_at,t.author_id,
        coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username,'Usuário') AS display_name,u.username,u.profile_photo_url
        FROM anitos_profile_testimonials t JOIN anitos_users u ON u.id=t.author_id
        WHERE t.profile_user_id=$1 AND u.account_status='active' ORDER BY t.created_at DESC LIMIT 100`,[profile.rows[0].id]);
      res.json({testimonials:result.rows});
    }catch(err){console.error("[profile] Falha ao listar depoimentos:",err.message);sendError(res,500,"Não foi possível carregar os depoimentos.");}
  });

  app.post("/api/public-profile/:username/testimonials",requireAuth,async(req,res)=>{
    const content=typeof req.body?.content==="string"?req.body.content.trim():"";
    if(!content)return sendError(res,400,"Escreva um depoimento.");
    if(content.length>1000)return sendError(res,400,"O depoimento deve ter no máximo 1.000 caracteres.");
    try{
      const profile=await db.query("SELECT id FROM anitos_users WHERE lower(username)=lower($1) AND account_status='active' AND moderation_status<>'banned'",[String(req.params.username||"").slice(0,32)]);
      if(!profile.rows[0])return sendError(res,404,"Perfil não encontrado.");
      if(profile.rows[0].id===req.user.id)return sendError(res,400,"Você não pode deixar um depoimento no próprio perfil.");
      if(!await canViewProfile(profile.rows[0].id,req.user.id))return sendError(res,404,"Perfil não encontrado.");
      if(await blockedBetween(req.user.id,profile.rows[0].id))return sendError(res,404,"Perfil não encontrado ou indisponível.");
      const id=crypto.randomUUID();
      const result=await db.query("INSERT INTO anitos_profile_testimonials(id,profile_user_id,author_id,content) VALUES($1,$2,$3,$4) RETURNING id,content,created_at,author_id",[id,profile.rows[0].id,req.user.id,content]);
      res.status(201).json({testimonial:{...result.rows[0],display_name:req.user.displayName,username:req.user.username,profile_photo_url:req.user.profilePhoto}});
    }catch(err){console.error("[profile] Falha ao enviar depoimento:",err.message);sendError(res,500,"Não foi possível enviar o depoimento.");}
  });

  app.post("/api/posts/:id/react", requireAuth, async (req,res) => {
    const allowed=["smile","heart","LMAO","wub","cool","cry","shocked","wassat","VERY-ANGRY"];
    const reaction=typeof req.body?.reaction==="string"?req.body.reaction:"";
    if(!allowed.includes(reaction))return sendError(res,400,"Reação inválida.");
    try{
      const visible=await db.query("SELECT p.id FROM anitos_posts p JOIN anitos_users author ON author.id=p.user_id LEFT JOIN anitos_communities c ON c.id=p.community_id WHERE p.id=$1 AND (p.visibility='public' OR p.user_id=$2) AND (p.user_id=$2 OR COALESCE((SELECT s.preferences->'privacy'->>'postsVisibility' FROM anitos_user_settings s WHERE s.user_id=p.user_id),'public')='public' OR (COALESCE((SELECT s.preferences->'privacy'->>'postsVisibility' FROM anitos_user_settings s WHERE s.user_id=p.user_id),'public')='friends' AND EXISTS(SELECT 1 FROM friendships pf WHERE pf.status='accepted' AND ((pf.user_id_1=p.user_id AND pf.user_id_2=$2) OR (pf.user_id_2=p.user_id AND pf.user_id_1=$2))))) AND (p.community_id IS NULL OR c.visibility='public' OR c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=c.id AND m.user_id=$2)) AND author.account_status='active' AND (author.moderation_status='active' OR (author.moderation_status='suspended' AND author.suspended_until IS NOT NULL AND author.suspended_until<=now()))",[req.params.id,req.user.id]);
      if(!visible.rows[0])return sendError(res,404,"Postagem não encontrada.");
      const existing=await db.query("SELECT reaction FROM anitos_post_reactions WHERE post_id=$1 AND user_id=$2",[req.params.id,req.user.id]);
      let reacted=true;
      if(existing.rows[0]?.reaction===reaction){await db.query("DELETE FROM anitos_post_reactions WHERE post_id=$1 AND user_id=$2",[req.params.id,req.user.id]);reacted=false;}
      else{await db.query("INSERT INTO anitos_post_reactions(post_id,user_id,reaction) VALUES($1,$2,$3) ON CONFLICT(post_id,user_id) DO UPDATE SET reaction=EXCLUDED.reaction,created_at=NOW()",[req.params.id,req.user.id,reaction]);}
      const count=await db.query("SELECT count(*)::int AS count FROM anitos_post_reactions WHERE post_id=$1",[req.params.id]);
      res.json({reacted,reaction:reacted?reaction:null,count:count.rows[0].count});
    }catch(err){console.error("[posts] Falha ao reagir:",err.message);sendError(res,500,"Não foi possível registrar sua reação.");}
  });

  app.get("/api/campaigns", requireAuth, async (req, res) => {
    try {
      const result = await db.query(
        `SELECT c.id,c.owner_id,c.title,CASE WHEN c.owner_id=$1 THEN c.join_code ELSE NULL END AS join_code,c.created_at,c.updated_at,
          (c.owner_id=$1) AS is_owner
         FROM anitos_campaigns c
         WHERE c.owner_id=$1
            OR EXISTS (
              SELECT 1 FROM anitos_campaign_members m
              WHERE m.campaign_id=c.id AND m.user_id=$1
            )
         ORDER BY c.updated_at DESC`,
        [req.user.id]
      );
      res.json({campaigns: result.rows});
    } catch (err) {
      console.error("[campaigns] Falha ao listar:", err.message);
      sendError(res, 500, "Não foi possível carregar as campanhas.");
    }
  });

  app.post("/api/campaigns", requireAuth, async (req, res) => {
    if (!hasOnlyKeys(req.body, ["title", "campaignPassword"]) || typeof req.body.title !== "string" || typeof req.body.campaignPassword !== "string") return sendError(res, 400, "Os dados da campanha são inválidos.");
    const title = String(req.body?.title || "").trim().replace(/\s+/g, " ").slice(0, 100);
    const campaignPassword = typeof req.body?.campaignPassword === "string" ? req.body.campaignPassword : "";
    if (title.length < 2) return sendError(res, 400, "O título deve ter pelo menos 2 caracteres.");
    if (campaignPassword.length < 8 || campaignPassword.length > 128) return sendError(res, 400, "A senha da campanha precisa ter entre 8 e 128 caracteres.");
    try {
      const id = crypto.randomUUID(), joinCode = crypto.randomBytes(4).toString("hex").toUpperCase();
      const joinPasswordSalt = crypto.randomBytes(16).toString("hex");
      const joinPasswordHash = (await scrypt(campaignPassword, joinPasswordSalt, 64)).toString("hex");
      const result = await db.query(
        "INSERT INTO anitos_campaigns(id,owner_id,title,join_code,join_password_salt,join_password_hash) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,owner_id,title,join_code,created_at,updated_at",
        [id, req.user.id, title, joinCode, joinPasswordSalt, joinPasswordHash]
      );
      res.status(201).json({campaign: {...result.rows[0], is_owner: true}});
    } catch (err) {
      console.error("[campaigns] Falha ao criar:", err.message);
      sendError(res, 500, "Não foi possível criar a campanha.");
    }
  });

  app.post("/api/campaigns/join", requireAuth, async (req, res) => {
    if (!hasOnlyKeys(req.body, ["joinCode", "campaignPassword"]) || typeof req.body.joinCode !== "string" || typeof req.body.campaignPassword !== "string") return sendError(res, 400, "Os dados de entrada na campanha são inválidos.");
    const joinCode = String(req.body?.joinCode || "").trim().toUpperCase();
    const campaignPassword = typeof req.body?.campaignPassword === "string" ? req.body.campaignPassword : "";
    if (!/^[A-F0-9]{8}$/.test(joinCode)) return sendError(res, 400, "Código de campanha inválido.");
    if (!campaignPassword || campaignPassword.length > 128) return sendError(res, 400, "Informe a senha da campanha.");
    try {
      const result = await db.query("SELECT id,join_password_salt,join_password_hash FROM anitos_campaigns WHERE join_code=$1", [joinCode]);
      if (!result.rows[0]) return sendError(res, 404, "Campanha não encontrada. Confira o código.");
      const c = result.rows[0];
      if (!c.join_password_salt || !c.join_password_hash) return sendError(res, 409, "Esta campanha ainda não tem senha. Peça ao Mestre para definir uma senha.");
      const candidate = await scrypt(campaignPassword, c.join_password_salt, 64), expected = Buffer.from(c.join_password_hash, "hex");
      if (candidate.length !== expected.length || !crypto.timingSafeEqual(candidate, expected)) return sendError(res, 403, "Senha da campanha incorreta.");
      await db.query("INSERT INTO anitos_campaign_members(campaign_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING", [c.id, req.user.id]);
      res.json({ok: true, campaignId: c.id});
    } catch (err) {
      console.error("[campaigns] Falha ao entrar:", err.message);
      sendError(res, 500, "Não foi possível entrar na campanha.");
    }
  });

  app.get("/api/campaigns/:id", requireAuth, async (req, res) => {
    try {
      const result = await db.query(
        `SELECT c.id,c.owner_id,c.title,CASE WHEN c.owner_id=$1 THEN c.join_code ELSE NULL END AS join_code,
          CASE WHEN c.owner_id=$1 THEN c.data ELSE NULL END AS data,c.created_at,c.updated_at,
          c.tabletop_transmission_enabled,(c.owner_id=$1) AS is_owner
         FROM anitos_campaigns c
         LEFT JOIN anitos_campaign_members m ON m.campaign_id=c.id AND m.user_id=$1
         WHERE c.id=$2 AND (c.owner_id=$1 OR m.user_id=$1)`,
        [req.user.id, req.params.id]
      );
      if (!result.rows[0]) return sendError(res, 404, "Campanha não encontrada ou sem permissão.");
      res.json({campaign: result.rows[0]});
    } catch (err) {
      console.error("[campaigns] Falha ao carregar:", err.message);
      sendError(res, 500, "Não foi possível carregar a campanha.");
    }
  });

  app.patch("/api/campaigns/:id/password", requireAuth, async (req, res) => {
    if (!hasOnlyKeys(req.body, ["campaignPassword"]) || typeof req.body.campaignPassword !== "string") return sendError(res, 400, "A senha da campanha possui formato inválido.");
    const password = typeof req.body?.campaignPassword === "string" ? req.body.campaignPassword : "";
    if (password.length < 8 || password.length > 128) return sendError(res, 400, "A senha da campanha precisa ter entre 8 e 128 caracteres.");
    try {
      const salt = crypto.randomBytes(16).toString("hex"), hash = (await scrypt(password, salt, 64)).toString("hex");
      const result = await db.query("UPDATE anitos_campaigns SET join_password_salt=$1,join_password_hash=$2,updated_at=now() WHERE id=$3 AND owner_id=$4 RETURNING id", [salt, hash, req.params.id, req.user.id]);
      if (!result.rows[0]) return sendError(res, 404, "Campanha não encontrada ou sem permissão.");
      res.json({ok:true});
    } catch(err) { console.error("[campaigns] Falha ao alterar senha:",err.message); sendError(res,500,"Não foi possível alterar a senha da campanha."); }
  });

  app.patch("/api/campaigns/:id", requireAuth, async (req, res) => {
    try {
      if (!hasOnlyKeys(req.body, ["title", "data"]) || (!Object.hasOwn(req.body, "title") && !Object.hasOwn(req.body, "data"))) return sendError(res, 400, "Os campos enviados para a campanha são inválidos.");
      if (req.body.title !== undefined && (typeof req.body.title !== "string" || req.body.title.trim().length < 2 || req.body.title.length > 100)) return sendError(res, 400, "O título deve ter entre 2 e 100 caracteres.");
      if (req.body.data !== undefined) { try { validateCampaignData(req.body.data); } catch (validationError) { return sendError(res, 400, validationError.message); } }
      const title = req.body?.title === undefined ? null : String(req.body.title).trim().slice(0, 100);
      const data = req.body?.data;
      const result = await db.query(
        `UPDATE anitos_campaigns SET title=COALESCE($1,title),
          data=COALESCE($2::jsonb,data),updated_at=now()
         WHERE id=$3 AND owner_id=$4 RETURNING id,owner_id,title,join_code,data,updated_at`,
        [title, data === undefined ? null : JSON.stringify(data), req.params.id, req.user.id]
      );
      if (!result.rows[0]) return sendError(res, 404, "Campanha não encontrada ou sem permissão.");
      res.json({campaign: result.rows[0]});
    } catch (err) {
      console.error("[campaigns] Falha ao salvar:", err.message);
      sendError(res, 500, "Não foi possível salvar a campanha.");
    }
  });

  app.delete("/api/campaigns/:id", requireAuth, async (req, res) => {
    try {
      const result = await db.query(
        "DELETE FROM anitos_campaigns WHERE id=$1 AND owner_id=$2 RETURNING id,title",
        [req.params.id, req.user.id]
      );
      if (!result.rows[0]) return sendError(res, 404, "Campanha não encontrada ou sem permissão.");
      // Os vínculos e fichas são removidos pelo ON DELETE CASCADE do esquema.
      res.json({ok: true, deleted: result.rows[0]});
    } catch (err) {
      console.error("[campaigns] Falha ao excluir:", err.message);
      sendError(res, 500, "Não foi possível excluir a campanha.");
    }
  });

  app.get("/api/campaigns/:id/members", requireAuth, async (req, res) => {
    try {
      const owner = await db.query("SELECT id FROM anitos_campaigns WHERE id=$1 AND owner_id=$2", [req.params.id, req.user.id]);
      if (!owner.rows[0]) return sendError(res, 404, "Campanha não encontrada ou sem permissão.");
      const result = await db.query(
        `SELECT u.id,u.display_name,u.employee_name,u.username,u.public_code,u.role,m.joined_at
         FROM anitos_campaign_members m JOIN anitos_users u ON u.id=m.user_id
         WHERE m.campaign_id=$1 AND u.account_status='active' ORDER BY m.joined_at`,
        [req.params.id]
      );
      res.json({members: result.rows});
    } catch (err) {
      console.error("[campaigns] Falha ao listar jogadores:", err.message);
      sendError(res, 500, "Não foi possível carregar os jogadores da campanha.");
    }
  });

  app.post("/api/campaigns/:id/sync-board-characters", requireAuth, async (req, res) => {
    const singleRequest = hasOnlyKeys(req.body, ["chapterId"]) && typeof req.body.chapterId === "string";
    const batchRequest = hasOnlyKeys(req.body, ["chapterIds"]) && Array.isArray(req.body.chapterIds);
    if (!singleRequest && !batchRequest) return sendError(res, 400, "Informe um capítulo ou uma lista válida de capítulos para sincronizar.");

    const requestedChapterIds = (singleRequest ? [req.body.chapterId] : req.body.chapterIds)
      .map(chapterId => typeof chapterId === "string" ? chapterId.trim() : "");
    if (!requestedChapterIds.length || requestedChapterIds.length > 300 ||
        requestedChapterIds.some(chapterId => !chapterId || chapterId.length > 160) ||
        new Set(requestedChapterIds).size !== requestedChapterIds.length) {
      return sendError(res, 400, "A lista de capítulos selecionada é inválida.");
    }

    let client;
    let transactionStarted = false;
    try {
      client = await db.connect();
      await client.query("BEGIN");
      transactionStarted = true;
      const result = await client.query(
        "SELECT id,owner_id,data FROM anitos_campaigns WHERE id=$1 AND owner_id=$2 FOR UPDATE",
        [req.params.id, req.user.id]
      );
      const campaign = result.rows[0];
      if (!campaign) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return sendError(res, 404, "Campanha não encontrada ou sem permissão.");
      }
      const boardData = campaign.data && typeof campaign.data === "object" ? campaign.data : {};
      const snapshots = boardData.snapshots && typeof boardData.snapshots === "object" ? boardData.snapshots : {};
      const preparedChapters = [];

      // Validate every requested chapter before writing any row, so a bad chapter
      // cannot leave a partially synchronized batch.
      for (const chapterId of requestedChapterIds) {
        const snapshot = snapshots[chapterId];
        if (!Array.isArray(snapshot)) {
          await client.query("ROLLBACK");
          transactionStarted = false;
          return sendError(res, 400, "O capítulo " + chapterId + " não possui uma lista de personagens sincronizável.");
        }
        if (snapshot.length > 200) {
          await client.query("ROLLBACK");
          transactionStarted = false;
          return sendError(res, 400, "O capítulo " + chapterId + " excede o limite de 200 personagens por sincronização.");
        }
        if (!Array.isArray(boardData.chapters) || !boardData.chapters.some(chapter => isPlainObject(chapter) && chapter.id === chapterId)) {
          await client.query("ROLLBACK");
          transactionStarted = false;
          return sendError(res, 400, "O capítulo " + chapterId + " não pertence a esta campanha.");
        }
        const characters = normalizeBoardCharacters(snapshot);
        preparedChapters.push({
          chapterId,
          characters,
          sourceKeys: characters.map(character => character.sourceKey)
        });
      }

      let synced = 0;
      let removed = 0;
      for (const prepared of preparedChapters) {
        const {chapterId, characters, sourceKeys} = prepared;
        for (const character of characters) {
          // Adopt a legacy row only when its chapter is unambiguous or its stored
          // data exactly matches this snapshot. This avoids moving an old assignment
          // to the wrong chapter when IDs were reused across chapters.
          const matchingChapters = Object.entries(snapshots).filter(([, rows]) =>
            Array.isArray(rows) && rows.some(row => isPlainObject(row) && row.id === character.sourceKey)
          );
          const sourceKeyIsChapterUnique = matchingChapters.length <= 1;
          await client.query(
            `UPDATE anitos_characters legacy
             SET source_chapter_id=$1,updated_at=now()
             WHERE legacy.id=(
               SELECT old.id FROM anitos_characters old
               WHERE old.campaign_id=$2 AND old.owner_id=$3
                 AND old.source_key=$4 AND old.source_chapter_id IS NULL
                 AND ($5::boolean OR old.data=$6::jsonb)
                 AND NOT EXISTS (
                   SELECT 1 FROM anitos_characters current
                   WHERE current.campaign_id=$2 AND current.source_chapter_id=$1
                     AND current.source_key=$4
                 )
               ORDER BY old.updated_at DESC,old.created_at DESC,old.id
               LIMIT 1
             )
             RETURNING legacy.id`,
            [chapterId, campaign.id, campaign.owner_id, character.sourceKey, sourceKeyIsChapterUnique, JSON.stringify(character.data)]
          );
          const upserted = await client.query(
            `INSERT INTO anitos_characters
              (id,campaign_id,owner_id,name,data,source_key,source_chapter_id)
             VALUES($1,$2,$3,$4,$5::jsonb,$6,$7)
             ON CONFLICT (campaign_id,source_chapter_id,source_key)
               WHERE source_key IS NOT NULL AND source_chapter_id IS NOT NULL
             DO UPDATE SET name=EXCLUDED.name,data=EXCLUDED.data,updated_at=now()
             RETURNING id`,
            [crypto.randomUUID(), campaign.id, campaign.owner_id, character.name, JSON.stringify(character.data), character.sourceKey, chapterId]
          );
          const tabletopCharacterId = upserted.rows[0]?.id;
          if (Object.prototype.hasOwnProperty.call(character.data, "tabletopSpriteId")) {
            const spriteId = typeof character.data.tabletopSpriteId === "string" ? character.data.tabletopSpriteId.trim() : "";
            if (spriteId && !/^[a-zA-Z0-9_-]{1,100}$/.test(spriteId)) throw new TypeError("O sprite selecionado para " + character.name + " é inválido.");
            if (spriteId) {
              const selectedSprite = await client.query(
                "SELECT id FROM anitos_tabletop_sprites WHERE id=$1 AND campaign_id=$2 LIMIT 1",
                [spriteId, campaign.id]
              );
              if (!selectedSprite.rows[0]) throw new TypeError("O sprite selecionado para " + character.name + " não pertence a esta campanha.");
              await client.query(
                "UPDATE anitos_tabletop_sprites SET character_id=NULL,is_character=false WHERE campaign_id=$1 AND character_id=$2 AND id<>$3",
                [campaign.id, tabletopCharacterId, spriteId]
              );
              await client.query(
                "UPDATE anitos_tabletop_sprites SET character_id=$1,is_character=true WHERE id=$2 AND campaign_id=$3",
                [tabletopCharacterId, spriteId, campaign.id]
              );
            } else {
              await client.query(
                "UPDATE anitos_tabletop_sprites SET character_id=NULL,is_character=false WHERE campaign_id=$1 AND character_id=$2",
                [campaign.id, tabletopCharacterId]
              );
            }
          }
          synced++;
        }
        // Delete only Board-managed rows that disappeared from this exact chapter.
        const cleanup = await client.query(
          `DELETE FROM anitos_characters
           WHERE campaign_id=$1 AND owner_id=$2 AND source_chapter_id=$3
             AND source_key IS NOT NULL AND NOT (source_key = ANY($4::text[]))
           RETURNING id`,
          [campaign.id, campaign.owner_id, chapterId, sourceKeys]
        );
        removed += Number.isInteger(cleanup.rowCount) ? cleanup.rowCount : (cleanup.rows || []).length;
      }

      await client.query("COMMIT");
      transactionStarted = false;
      if (singleRequest) {
        res.json({ok: true, chapterId: requestedChapterIds[0], synced, removed});
      } else {
        res.json({ok: true, chapters: requestedChapterIds, synced, removed});
      }
    } catch (err) {
      if (client && transactionStarted) await client.query("ROLLBACK").catch(() => {});
      if (err instanceof TypeError) return sendError(res, 400, err.message);
      console.error("[characters] Falha ao sincronizar ANITOPEBOARD:", err.message);
      sendError(res, 500, "Não foi possível sincronizar as fichas da campanha.");
    } finally {
      if (client) client.release();
    }
  });

  app.post("/api/campaigns/:id/reconcile-board-characters", requireAuth, async (req, res) => {
    if (!hasOnlyKeys(req.body, [])) return sendError(res, 400, "A solicitação de reconciliação é inválida.");
    let client;
    let transactionStarted = false;
    try {
      client = await db.connect();
      await client.query("BEGIN");
      transactionStarted = true;
      const result = await client.query(
        "SELECT id,owner_id,data FROM anitos_campaigns WHERE id=$1 AND owner_id=$2 FOR UPDATE",
        [req.params.id, req.user.id]
      );
      const campaign = result.rows[0];
      if (!campaign) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return sendError(res, 404, "Campanha não encontrada ou sem permissão.");
      }
      const boardData = campaign.data && typeof campaign.data === "object" ? campaign.data : {};
      try {
        validateCampaignData(boardData);
        for (const chapter of boardData.chapters) {
          const snapshot = boardData.snapshots[chapter.id];
          if (Array.isArray(snapshot) && snapshot.length) normalizeBoardCharacters(snapshot);
        }
      } catch (validationError) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return sendError(res, 400, "Os dados da campanha são inválidos; nenhuma ficha foi removida.");
      }
      const snapshots = boardData.snapshots;
      const retainedChapterIds = boardData.chapters
        .filter(chapter => isPlainObject(chapter) && typeof chapter.id === "string" && chapter.id.trim() && Array.isArray(snapshots[chapter.id]) && snapshots[chapter.id].length > 0)
        .map(chapter => chapter.id);
      const retainedSourceKeys = [...new Set(retainedChapterIds.flatMap(chapterId =>
        snapshots[chapterId].filter(character => isPlainObject(character) && typeof character.id === "string").map(character => character.id)
      ))];
      const cleanup = await client.query(
        `DELETE FROM anitos_characters
         WHERE campaign_id=$1 AND owner_id=$2 AND source_chapter_id IS NOT NULL
           AND NOT (source_chapter_id = ANY($3::text[]))
         RETURNING id`,
        [campaign.id, campaign.owner_id, retainedChapterIds]
      );
      const legacyCleanup = await client.query(
        `DELETE FROM anitos_characters
         WHERE campaign_id=$1 AND owner_id=$2 AND source_chapter_id IS NULL
           AND source_key IS NOT NULL AND NOT (source_key = ANY($3::text[]))
         RETURNING id`,
        [campaign.id, campaign.owner_id, retainedSourceKeys]
      );
      const removed = (Number.isInteger(cleanup.rowCount) ? cleanup.rowCount : (cleanup.rows || []).length)
        + (Number.isInteger(legacyCleanup.rowCount) ? legacyCleanup.rowCount : (legacyCleanup.rows || []).length);
      await client.query("COMMIT");
      transactionStarted = false;
      res.json({ok: true, removed});
    } catch (err) {
      if (client && transactionStarted) await client.query("ROLLBACK").catch(() => {});
      console.error("[characters] Falha ao reconciliar fichas do ANITOPEBOARD:", err.message);
      sendError(res, 500, "Não foi possível reconciliar as fichas da campanha.");
    } finally {
      if (client) client.release();
    }
  });

  app.get("/api/campaigns/:id/characters", requireAuth, async (req, res) => {
    try {
      const campaign = await db.query(
        `SELECT c.owner_id FROM anitos_campaigns c
         LEFT JOIN anitos_campaign_members m ON m.campaign_id=c.id AND m.user_id=$1
         WHERE c.id=$2 AND (c.owner_id=$1 OR m.user_id=$1)`,
        [req.user.id, req.params.id]
      );
      if (!campaign.rows[0]) return sendError(res, 404, "Campanha não encontrada ou sem permissão.");
      const owner = campaign.rows[0].owner_id === req.user.id;
      const result = owner
        ? await db.query(`SELECT ch.id,ch.campaign_id,ch.name,ch.data,ch.assigned_player_id,u.username AS assigned_player_handle,ch.source_key,ch.source_chapter_id,ch.created_at,ch.updated_at
           FROM anitos_characters ch LEFT JOIN anitos_users u ON u.id=ch.assigned_player_id
           WHERE ch.campaign_id=$1 ORDER BY ch.created_at`, [req.params.id])
        : await db.query(`SELECT ch.id,ch.campaign_id,ch.name,ch.data,ch.assigned_player_id,u.username AS assigned_player_handle,ch.source_chapter_id,ch.created_at,ch.updated_at
           FROM anitos_characters ch LEFT JOIN anitos_users u ON u.id=ch.assigned_player_id
           WHERE ch.campaign_id=$1 AND ch.assigned_player_id=$2
             AND (ch.source_chapter_id IS NOT NULL OR ch.source_key IS NULL)
           ORDER BY ch.created_at`, [req.params.id, req.user.id]);
      res.json({characters: result.rows, readOnly: !owner});
    } catch (err) {
      console.error("[characters] Falha ao listar:", err.message);
      sendError(res, 500, "Não foi possível carregar as fichas.");
    }
  });

  app.post("/api/campaigns/:id/characters", requireAuth, async (req, res) => {
    if (!hasOnlyKeys(req.body, ["name", "data"]) || typeof req.body.name !== "string" || (req.body.data !== undefined && !isPlainObject(req.body.data))) return sendError(res, 400, "Os dados do personagem são inválidos.");
    if (req.body.data !== undefined) { try { validateJsonTree(req.body.data, {maxDepth: 20, maxNodes: 12000, maxArrayLength: 1000, maxStringLength: 20000}); } catch (error) { return sendError(res, 400, error.message); } }
    const name = String(req.body?.name || "").trim().slice(0, 100);
    if (name.length < 1) return sendError(res, 400, "Informe o nome do personagem.");
    try {
      const result = await db.query("SELECT id FROM anitos_campaigns WHERE id=$1 AND owner_id=$2", [req.params.id, req.user.id]);
      if (!result.rows[0]) return sendError(res, 404, "Campanha não encontrada ou sem permissão.");
      const created = await db.query(
        "INSERT INTO anitos_characters(id,campaign_id,owner_id,name,data) VALUES($1,$2,$3,$4,$5::jsonb) RETURNING id,campaign_id,name,data,assigned_player_id,created_at,updated_at",
        [crypto.randomUUID(), req.params.id, req.user.id, name, JSON.stringify(req.body?.data && typeof req.body.data === "object" ? req.body.data : {})]
      );
      res.status(201).json({character: created.rows[0]});
    } catch (err) {
      console.error("[characters] Falha ao criar:", err.message);
      sendError(res, 500, "Não foi possível criar a ficha.");
    }
  });

  app.patch("/api/characters/:id/attributes", requireAuth, async (req,res) => {
    if(!hasOnlyKeys(req.body,["attributes"])||!isPlainObject(req.body.attributes))return sendError(res,400,"Informe um objeto de atributos válido.");
    const allowed=new Set(["ATAQUE","DEFESA","AGILIDADE","INTELIGÊNCIA","NEUROPSICOLOGIA","OXIGÊNIO","TEMPERATURA","STAMINA","FORÇA","PRECISÃO","IMUNIDADE","REFLEXO","EQUILÍBRIO","PARKOUR","CARISMA","PERSUASÃO","FURTIVIDADE","PERCEPÇÃO","PILOTAGEM","MEDICINA","COZINHAR","QUÍMICA","ENGENHARIA","MECÂNICA","PSICOLOGIA","HACKING","INVESTIGAR","CORAGEM","SORTE"]);
    const entries=Object.entries(req.body.attributes);if(entries.length>allowed.size||entries.some(([key,value])=>!allowed.has(key)||typeof value!=="string"||value.length>80))return sendError(res,400,"Os atributos enviados são inválidos.");
    let client;try{client=await db.connect();await client.query("BEGIN");
      const lookup=await client.query("SELECT campaign_id FROM anitos_characters WHERE id=$1 AND owner_id=$2",[req.params.id,req.user.id]);if(!lookup.rows[0]){await client.query("ROLLBACK");return sendError(res,403,"Somente o mestre da campanha pode editar os atributos desta ficha.");}
      const campaignResult=await client.query("SELECT id,data FROM anitos_campaigns WHERE id=$1 AND owner_id=$2 FOR UPDATE",[lookup.rows[0].campaign_id,req.user.id]);if(!campaignResult.rows[0]){await client.query("ROLLBACK");return sendError(res,403,"Somente o mestre da campanha pode editar os atributos desta ficha.");}
      const character=await client.query("SELECT id,data,source_key,source_chapter_id FROM anitos_characters WHERE id=$1 AND campaign_id=$2 AND owner_id=$3 FOR UPDATE",[req.params.id,lookup.rows[0].campaign_id,req.user.id]);if(!character.rows[0]){await client.query("ROLLBACK");return sendError(res,404,"Ficha não encontrada.");}
      const attributes=Object.fromEntries(entries.filter(([,value])=>value.trim()!==""));const data=character.rows[0].data&&typeof character.rows[0].data==="object"?character.rows[0].data:{};data.atributos=attributes;
      await client.query("UPDATE anitos_characters SET data=$1::jsonb,updated_at=now() WHERE id=$2 AND owner_id=$3",[JSON.stringify(data),req.params.id,req.user.id]);
      const sourceKey=character.rows[0].source_key,chapterId=character.rows[0].source_chapter_id;
      if(sourceKey&&chapterId){const campaignData=campaignResult.rows[0].data&&typeof campaignResult.rows[0].data==="object"?campaignResult.rows[0].data:{};const snapshots=campaignData.snapshots&&typeof campaignData.snapshots==="object"?campaignData.snapshots:{};const snapshot=Array.isArray(snapshots[chapterId])?snapshots[chapterId]:null;if(snapshot){const index=snapshot.findIndex(item=>isPlainObject(item)&&item.id===sourceKey);if(index>=0){snapshot[index]=Object.assign({},snapshot[index],{atributos:attributes});snapshots[chapterId]=snapshot;campaignData.snapshots=snapshots;await client.query("UPDATE anitos_campaigns SET data=$1::jsonb,updated_at=now() WHERE id=$2 AND owner_id=$3",[JSON.stringify(campaignData),lookup.rows[0].campaign_id,req.user.id]);}}}
      await client.query("COMMIT");res.json({ok:true,attributes});
    }catch(error){try{await client?.query("ROLLBACK")}catch{}console.error("[characters] Falha ao salvar atributos:",error.message);sendError(res,500,"Não foi possível salvar os atributos no servidor.");}finally{client?.release();}
  });
  app.patch("/api/characters/:id", requireAuth, async (req, res) => {
    if (!hasOnlyKeys(req.body, ["name", "data"]) || (!Object.hasOwn(req.body, "name") && !Object.hasOwn(req.body, "data")) || (req.body.name !== undefined && (typeof req.body.name !== "string" || req.body.name.trim().length < 1 || req.body.name.length > 100)) || (req.body.data !== undefined && !isPlainObject(req.body.data))) return sendError(res, 400, "Os dados enviados para a ficha são inválidos.");
    if (req.body.data !== undefined) { try { validateJsonTree(req.body.data, {maxDepth: 20, maxNodes: 12000, maxArrayLength: 1000, maxStringLength: 20000}); } catch (error) { return sendError(res, 400, error.message); } }
    try {
      const name = req.body?.name === undefined ? null : String(req.body.name).trim().slice(0, 100);
      const data = req.body?.data;
      const result = await db.query(
        `UPDATE anitos_characters SET name=COALESCE($1,name),
          data=COALESCE($2::jsonb,data),updated_at=now()
         WHERE id=$3 AND owner_id=$4 RETURNING id,campaign_id,name,data,assigned_player_id,updated_at`,
        [name, data === undefined ? null : JSON.stringify(data), req.params.id, req.user.id]
      );
      if (!result.rows[0]) return sendError(res, 404, "Ficha não encontrada ou sem permissão.");
      res.json({character: result.rows[0]});
    } catch (err) {
      console.error("[characters] Falha ao salvar:", err.message);
      sendError(res, 500, "Não foi possível salvar a ficha.");
    }
  });

  app.post("/api/characters/:id/assign", requireAuth, async (req, res) => {
    if (!hasOnlyKeys(req.body, ["playerUsername", "playerHandle", "playerId"])) return sendError(res, 400, "Os dados de atribuição são inválidos.");
    const playerUsername = typeof req.body?.playerUsername === "string" ? req.body.playerUsername.trim().replace(/^@/, "").toLowerCase() : "";
    const playerHandle = typeof req.body?.playerHandle === "string" ? req.body.playerHandle.trim().replace(/^@/, "").toLowerCase() : "";
    const legacyPlayerId = String(req.body?.playerId || "");
    if (playerUsername && !/^[a-z0-9_.-]{2,32}$/.test(playerUsername)) return sendError(res, 400, "Informe um nome de usuário válido.");
    if (playerHandle && !/^[a-z0-9_.-]{2,32}$/.test(playerHandle)) return sendError(res, 400, "Informe um nome de usuário válido.");
    let client;
    let ownsClient = false;
    try {
      if (typeof db.connect === "function") {
        client = await db.connect();
        ownsClient = true;
        await client.query("BEGIN");
      } else {
        client = db;
      }
      const character = await client.query(
        "SELECT id,campaign_id FROM anitos_characters WHERE id=$1 AND owner_id=$2",
        [req.params.id, req.user.id]
      );
      if (!character.rows[0]) {
        if (ownsClient) await client.query("ROLLBACK");
        return sendError(res, 404, "Ficha não encontrada ou sem permissão.");
      }
      let playerId = legacyPlayerId || null;
      let assignedPlayerHandle = null;
      if (playerUsername || playerHandle) {
        const member = await client.query(
          `SELECT u.id,u.display_name,u.username FROM anitos_users u
           WHERE lower(u.username)=$2
             AND (
               (u.id=$3 OR EXISTS (
                 SELECT 1 FROM anitos_campaign_members m
                 WHERE m.user_id=u.id AND m.campaign_id=$1
               ))
             )
           LIMIT 1`,
          [character.rows[0].campaign_id, playerUsername || playerHandle, req.user.id]
        );
        if (!member.rows[0]) {
          if (ownsClient) await client.query("ROLLBACK");
          return sendError(res, 404, "Não existe um jogador com esse nome de usuário participando desta campanha.");
        }
        playerId = member.rows[0].id;
        assignedPlayerHandle = member.rows[0].username;
      }
      if (playerId) {
        const member = await client.query(
          `SELECT u.id,u.display_name,u.username FROM anitos_users u
           WHERE u.id=$2 AND u.account_status='active' AND (
             (u.id=$3 OR EXISTS (
               SELECT 1 FROM anitos_campaign_members m
               WHERE m.user_id=u.id AND m.campaign_id=$1
             ))
           )`,
          [character.rows[0].campaign_id, playerId, req.user.id]
        );
        if (!member.rows[0]) {
          if (ownsClient) await client.query("ROLLBACK");
          return sendError(res, 404, "O jogador não participa desta campanha.");
        }
        assignedPlayerHandle = member.rows[0].username;
        // Move the player's assignment instead of allowing a second character in the same campaign.
        await client.query(
          `UPDATE anitos_characters SET assigned_player_id=NULL,updated_at=now()
           WHERE campaign_id=$1 AND owner_id=$2 AND assigned_player_id=$3 AND id<>$4`,
          [character.rows[0].campaign_id, req.user.id, playerId, req.params.id]
        );
      }
      const result = await client.query(
        `UPDATE anitos_characters SET assigned_player_id=$1,updated_at=now()
         WHERE id=$2 AND owner_id=$3
         RETURNING id,campaign_id,name,assigned_player_id`,
        [playerId, req.params.id, req.user.id]
      );
      if (!result.rows[0]) {
        if (ownsClient) await client.query("ROLLBACK");
        return sendError(res, 404, "Ficha não encontrada ou sem permissão.");
      }
      result.rows[0].assigned_player_handle = playerId ? assignedPlayerHandle : null;
      if (ownsClient) await client.query("COMMIT");
      res.json({character: result.rows[0]});
    } catch (err) {
      if (ownsClient && client) {
        try { await client.query("ROLLBACK"); } catch {}
      }
      if (err.code === "23505" && err.constraint === "anitos_characters_one_player_per_campaign_idx") {
        return sendError(res, 409, "Este jogador já possui uma ficha atribuída nesta campanha. Atualize e tente novamente.");
      }
      console.error("[characters] Falha ao atribuir:", err.message);
      sendError(res, 500, "Não foi possível atribuir a ficha.");
    } finally {
      if (ownsClient && client) client.release();
    }
  });

  app.post("/api/characters/:id/skills/purchase", requireAuth, async (req, res) => {
    if (!hasOnlyKeys(req.body, ["skillName"]) || typeof req.body.skillName !== "string" || req.body.skillName.length > 100) return sendError(res, 400, "A habilidade selecionada é inválida.");
    const catalog = {
      "Servente":[1000,0,0,0],"Pulo duplo?":[1000,0,0,0],"Casca Grossa":[2000,0,0,0],"Esquentadinho":[2500,0,0,0],"Equilibrista":[0,1000,2000,0],"Parkour!":[3000,1000,0,0],"Maromba":[4500,0,0,0],"Try Harder":[2000,5000,0,0],"Sobrevivente Final":[6000,0,0,0],"You Can't See Me!":[0,0,-8000,0],"Antivirus":[6000,0,0,0],"Radiofóbio":[7500,0,0,0],
      "Piloto":[0,1200,0,0],"Pistoleiro":[0,3000,0,0],"Ladino":[1000,3000,0,0],"Medicina":[0,3000,0,500],"Químico":[0,3000,0,3000],"Armeiro":[0,3500,0,500],"Engenheiro":[0,3500,0,1000],"Mecânico":[1000,3500,0,0],"Psicólogo":[0,1500,2500,5000],"Mafioso":[0,5000,1500,500],"Hacker":[0,4000,0,5000],"Detetive":[0,5000,500,1500],
      "Análise":[0,0,1500,500],"Extroverso":[0,0,2500,0],"Ambiverso":[0,0,2500,2500],"Líder Nato":[0,0,3500,500],"Olhar de Sargento":[0,0,3000,0],"Diplomata":[0,0,3000,3500],"Sensual":[0,0,2500,2500],"Persuasivo":[0,0,3000,3500],"Ousado":[0,0,4000,4000],"Manipulador":[0,0,3500,3500],"Moralista":[0,100,2500,4000],"Sortudo":[0,5000,5000,5000],
      "Sagaz":[0,0,500,1500],"Foca na Foca":[0,0,0,3500],"NERD":[0,0,0,999],"Olho de Escopeta":[0,500,0,1500],"Pensa Rápido!":[0,1000,0,3000],"Ágil na Queimada":[2500,0,0,3000],"CDF":[0,1400,1500,3000],"Veterano":[0,0,500,6500],"Memória de Elefante":[0,0,0,5000],"Frio é Psicólogico":[4000,0,0,4000],"Homem Mosca":[1000,0,0,7500],"Jogada Desiciva":[0,0,1000,9000]
    };
    const cost=catalog[req.body.skillName];if(!cost)return sendError(res,400,"Esta habilidade não existe no Skill Path.");
    let client;let ownsClient=false;
    try{
      client=typeof db.connect==="function"?await db.connect():db;ownsClient=client!==db;if(ownsClient)await client.query("BEGIN");
      const preliminary=await client.query("SELECT id,campaign_id,owner_id,source_chapter_id,source_key FROM anitos_characters WHERE id=$1 AND assigned_player_id=$2",[req.params.id,req.user.id]);
      const reference=preliminary.rows[0];if(!reference){if(ownsClient)await client.query("ROLLBACK");return sendError(res,404,"Ficha não encontrada ou não atribuída à sua conta.");}
      const campaignResult=await client.query("SELECT id,data FROM anitos_campaigns WHERE id=$1 AND owner_id=$2 FOR UPDATE",[reference.campaign_id,reference.owner_id]);
      const campaign=campaignResult.rows[0];if(!campaign){if(ownsClient)await client.query("ROLLBACK");return sendError(res,404,"Campanha da ficha não encontrada.");}
      const found=await client.query("SELECT id,name,data,source_chapter_id,source_key FROM anitos_characters WHERE id=$1 AND assigned_player_id=$2 FOR UPDATE",[req.params.id,req.user.id]);
      const character=found.rows[0];if(!character){if(ownsClient)await client.query("ROLLBACK");return sendError(res,409,"A atribuição desta ficha mudou. Atualize e tente novamente.");}
      const data=character.data&&typeof character.data==="object"?character.data:{},skills=data.skills&&typeof data.skills==="object"&&!Array.isArray(data.skills)?data.skills:null;
      if(!skills){if(ownsClient)await client.query("ROLLBACK");return sendError(res,400,"Esta ficha não possui uma Skill Table válida.");}
      const values=["s","o","c","p"].map(key=>Number(skills[key]));if(values.some(value=>!Number.isFinite(value))){if(ownsClient)await client.query("ROLLBACK");return sendError(res,400,"Os pontos da Skill Table estão inválidos.");}
      if(req.body.skillName==="NERD"&&values[2]!==0){if(ownsClient)await client.query("ROLLBACK");return sendError(res,409,"NERD só pode ser comprada quando C estiver exatamente em 0.");}
      if(req.body.skillName==="You Can't See Me!"&&values[2]!==-8000){if(ownsClient)await client.query("ROLLBACK");return sendError(res,409,"You Can't See Me! só pode ser comprada quando C estiver exatamente em -8000.");}
      const [rs,ro,rc,rp]=cost;if(values[0]<rs||values[1]<ro||values[2]<rc||values[3]<rp){if(ownsClient)await client.query("ROLLBACK");return sendError(res,409,"XP insuficiente para comprar esta habilidade.");}
      const slots=String(skills.apr||"").split("\n");while(slots.length<10)slots.push("");const free=slots.findIndex(slot=>!String(slot).trim());if(free<0){if(ownsClient)await client.query("ROLLBACK");return sendError(res,409,"APR está cheia. Libere um dos dez espaços antes de comprar.");}
      slots[free]=req.body.skillName.toUpperCase();skills.s=values[0]-rs;skills.o=values[1]-ro;skills.c=req.body.skillName==="You Can't See Me!"?0:values[2]-rc;skills.p=values[3]-rp;skills.apr=slots.join("\n");
      const updated=await client.query("UPDATE anitos_characters SET data=$1::jsonb,updated_at=now() WHERE id=$2 AND assigned_player_id=$3 RETURNING id,name,data,assigned_player_id,updated_at",[JSON.stringify(data),req.params.id,req.user.id]);
      if(!updated.rows[0]){if(ownsClient)await client.query("ROLLBACK");return sendError(res,409,"A ficha mudou durante a compra. Atualize e tente novamente.");}
      const campaignData=campaign.data&&typeof campaign.data==="object"?campaign.data:{};
      const snapshots=campaignData.snapshots&&typeof campaignData.snapshots==="object"?campaignData.snapshots:{};
      const chapterId=String(character.source_chapter_id||"");
      const sourceKey=String(character.source_key||"");
      if(chapterId&&sourceKey&&Array.isArray(snapshots[chapterId])){
        const boardCharacter=snapshots[chapterId].find(item=>item&&String(item.id||"")===sourceKey);
        if(boardCharacter){boardCharacter.skills=JSON.parse(JSON.stringify(skills));await client.query("UPDATE anitos_campaigns SET data=$1::jsonb,updated_at=now() WHERE id=$2 AND owner_id=$3",[JSON.stringify(campaignData),campaign.id,reference.owner_id]);}
      }
      if(ownsClient)await client.query("COMMIT");res.json({character:updated.rows[0],purchased:req.body.skillName});
    }catch(err){if(ownsClient&&client)await client.query("ROLLBACK").catch(()=>{});console.error("[characters] Falha ao comprar habilidade:",err.message);sendError(res,500,"Não foi possível concluir a compra da habilidade.");}
    finally{if(ownsClient&&client)client.release();}
  });

  const communityCategories=["Fórum e discussão","Artes e designs","Mesas online","Criação de mapas","Roleplay","Fã-clube","Amizade","Dicas e suporte"];
  const communityDescriptionOptions={
    allowedTags:["p","div","br","strong","b","em","i","u","s","strike","ul","ol","li","blockquote","h1","h2","h3","span","img","audio","iframe"],
    allowedAttributes:{div:["class","style"],p:["style"],span:["style"],img:["src","alt","class"],audio:["src","controls","preload"],iframe:["src","title","width","height","allow","allowfullscreen","class"]},
    allowedClasses:{div:["post-media-align"],img:["anitope-emoji","post-media-item"],iframe:["post-media-item"]},
    allowedStyles:{"*":{"text-align":[/^left$/i,/^right$/i,/^center$/i,/^justify$/i],"font-family":[/^[a-z0-9 ,\x27"-]{1,80}$/i],"color":[/^#[0-9a-f]{3,8}$/i],"font-size":[/^\d{1,3}(px|pt|em|rem|%)$/i]}},
    allowedSchemes:["https","data"],allowedSchemesByTag:{img:["https","data"],audio:["data"],iframe:["https"]},
    allowedIframeHostnames:["www.youtube-nocookie.com"],
    transformTags:{
      img:(tag,attrs)=>{const src=String(attrs.src||"");if(/^\/img\/emojo\/[A-Za-z0-9_-]+\.png$/i.test(src))return {tagName:"img",attribs:{src,alt:String(attrs.alt||"").slice(0,80),class:"anitope-emoji"}};if(src.length<=520000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/i.test(src))return {tagName:"img",attribs:{src,alt:String(attrs.alt||"").slice(0,120),class:"post-media-item"}};return {tagName:"span",attribs:{}};},
      audio:(tag,attrs)=>{const src=String(attrs.src||"");if(src.length>700000||!/^data:audio\/(mpeg|ogg|wav|mp4|webm);base64,[A-Za-z0-9+/=]+$/i.test(src))return {tagName:"span",attribs:{}};return {tagName:"audio",attribs:{src,controls:"",preload:"none"}};},
      iframe:(tag,attrs)=>{const src=String(attrs.src||"");if(!/^https:\/\/www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11}(?:\?[^\s]*)?$/i.test(src))return {tagName:"span",attribs:{}};return {tagName:"iframe",attribs:{src,title:"Vídeo do YouTube",width:"560",height:"315",loading:"lazy",sandbox:"allow-scripts allow-same-origin allow-presentation",allow:"accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen",allowfullscreen:""}};}
    }
  };
  app.get("/api/communities",requireAuth,async(req,res)=>{
    const view=req.query.view==="mine"?"mine":"public";
    const category=String(req.query.category||"").trim();
    const search=String(req.query.q||"").trim().slice(0,80);
    if(category&&!communityCategories.includes(category))return sendError(res,400,"Categoria inválida.");
    try{
      const params=[req.user.id];
      let where=view==="mine"?"(c.owner_id=$1 OR EXISTS(SELECT 1 FROM anitos_community_members mine WHERE mine.community_id=c.id AND mine.user_id=$1))":"c.visibility IN ('public','private')";
      if(category){params.push(category);where+=" AND c.category=$"+params.length;}
      if(search){
        const pattern="%"+search.replace(/[\\%_]/g,ch=>String.fromCharCode(92)+ch)+"%";
        params.push(pattern);
        const likeParam="$"+params.length;
        const keywordTerms=generateCommunitySearchKeywords(search,"");
        let keywordClause="";
        if(keywordTerms.length){params.push(keywordTerms);keywordClause+=" OR c.search_keywords && $"+params.length+"::text[]";}
        where+=" AND (c.name ILIKE "+likeParam+" OR c.description ILIKE "+likeParam+keywordClause+")";
      }
      const result=await db.query(
        `SELECT c.id,c.name,c.slug,c.description,c.category,c.visibility,c.image_url,c.icon,c.owner_id,c.created_at,
          (SELECT count(*)::int FROM anitos_community_members m JOIN anitos_users active_member ON active_member.id=m.user_id WHERE m.community_id=c.id AND active_member.account_status='active') AS member_count,
          EXISTS(SELECT 1 FROM anitos_community_members me WHERE me.community_id=c.id AND me.user_id=$1) AS is_member,
          (c.owner_id=$1) AS is_owner,
          (SELECT r.status FROM anitos_community_requests r WHERE r.community_id=c.id AND r.user_id=$1) AS request_status
         FROM anitos_communities c WHERE ${where}
         ORDER BY CASE WHEN c.owner_id=$1 THEN 0 ELSE 1 END,c.updated_at DESC LIMIT 300`,params);
      res.json({communities:result.rows.map(row=>({...row,description:sanitizeHtml(row.description||"",communityDescriptionOptions)})),categories:communityCategories,view});
    }catch(err){console.error("[communities] Falha ao listar:",err.message);sendError(res,500,"Não foi possível carregar as comunidades.");}
  });

  app.post("/api/communities",requireAuth,async(req,res)=>{
    if(!hasOnlyKeys(req.body,["name","description","category","visibility","imageUrl","icon"])||typeof req.body.name!=="string"||typeof req.body.category!=="string"||(req.body.description!==undefined&&typeof req.body.description!=="string")||(req.body.visibility!==undefined&&!["public","private","secret"].includes(req.body.visibility))||(req.body.imageUrl!==undefined&&typeof req.body.imageUrl!=="string")||(req.body.icon!==undefined&&typeof req.body.icon!=="string"))return sendError(res,400,"Os dados da comunidade são inválidos.");
    const name=String(req.body?.name||"").trim().replace(/\s+/g," ").slice(0,80);
    const description=sanitizeHtml(String(req.body?.description||"").trim().slice(0,1600000),communityDescriptionOptions);
    const category=String(req.body?.category||"");
    const visibility=["public","private","secret"].includes(req.body?.visibility)?req.body.visibility:"public";
    const icon=String(req.body?.icon||"🌐").trim().slice(0,32)||"🌐";
    const imageUrl=String(req.body?.imageUrl||"").trim();
    if(name.length<2)return sendError(res,400,"O nome precisa ter pelo menos 2 caracteres.");
    if(!communityCategories.includes(category))return sendError(res,400,"Escolha uma categoria válida.");
    if(imageUrl.length>14_000_000)return sendError(res,400,"A imagem excede o limite de 10 MB.");
    if(imageUrl&&!/^https:\/\//i.test(imageUrl)&&!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/i.test(imageUrl))return sendError(res,400,"Use uma imagem JPG, PNG, WEBP ou GIF válida.");
    if(imageUrl.startsWith("data:")){const encoded=imageUrl.slice(imageUrl.indexOf(",")+1);if(Buffer.from(encoded,"base64").length>10*1024*1024)return sendError(res,400,"A imagem deve ter no máximo 10 MB.");}
    try{
      const id=crypto.randomUUID();
      const base=name.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,48)||"comunidade";
      const slug=base+"-"+crypto.randomBytes(3).toString("hex");
      const client=await db.connect();
      try{
        await client.query("BEGIN");
        const created=await client.query(
          "INSERT INTO anitos_communities(id,owner_id,name,slug,description,category,visibility,image_url,icon,search_keywords) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id,name,slug,description,category,visibility,image_url,icon,owner_id,created_at",
          [id,req.user.id,name,slug,description,category,visibility,imageUrl||null,icon,generateCommunitySearchKeywords(name,description)]);
        await client.query("INSERT INTO anitos_community_members(community_id,user_id,role) VALUES($1,$2,'owner')",[id,req.user.id]);
        await client.query("COMMIT");
        res.status(201).json({community:{...created.rows[0],member_count:1,is_member:true,is_owner:true}});
      }catch(err){await client.query("ROLLBACK");throw err;}finally{client.release();}
    }catch(err){console.error("[communities] Falha ao criar:",err.message);sendError(res,500,"Não foi possível criar a comunidade.");}
  });

  app.get("/api/communities/:id",requireAuth,async(req,res)=>{
    try{
      const result=await db.query(
        `SELECT c.id,c.name,c.slug,c.description,c.category,c.visibility,c.image_url,c.icon,c.owner_id,c.created_at,
          (SELECT coalesce(nullif(trim(owner_user.display_name),''),owner_user.employee_name,owner_user.username) FROM anitos_users owner_user WHERE owner_user.id=c.owner_id AND owner_user.account_status='active') AS owner_display_name,
          (SELECT owner_user.username FROM anitos_users owner_user WHERE owner_user.id=c.owner_id AND owner_user.account_status='active') AS owner_username,
          COALESCE((SELECT json_agg(json_build_object('username',moderator.username,'display_name',coalesce(nullif(trim(moderator.display_name),''),moderator.employee_name,moderator.username)) ORDER BY moderator_member.joined_at)
            FROM anitos_community_members moderator_member JOIN anitos_users moderator ON moderator.id=moderator_member.user_id
            WHERE moderator_member.community_id=c.id AND moderator_member.role='moderator' AND moderator.account_status='active'),'[]'::json) AS moderators,
          (SELECT count(*)::int FROM anitos_community_members m JOIN anitos_users active_member ON active_member.id=m.user_id WHERE m.community_id=c.id AND active_member.account_status='active') AS member_count,
          EXISTS(SELECT 1 FROM anitos_community_members me WHERE me.community_id=c.id AND me.user_id=$1) AS is_member,
          (c.owner_id=$1) AS is_owner,
          (SELECT r.status FROM anitos_community_requests r WHERE r.community_id=c.id AND r.user_id=$1) AS request_status,
          EXISTS(SELECT 1 FROM anitos_community_invitations i WHERE i.community_id=c.id AND i.user_id=$1 AND i.status='pending') AS is_invited
         FROM anitos_communities c WHERE c.id=$2 AND (c.visibility='public' OR c.owner_id=$1 OR EXISTS(SELECT 1 FROM anitos_community_members access_member WHERE access_member.community_id=c.id AND access_member.user_id=$1) OR EXISTS(SELECT 1 FROM anitos_community_invitations i WHERE i.community_id=c.id AND i.user_id=$1 AND i.status='pending'))`,
        [req.user.id,req.params.id]);
      if(!result.rows[0])return sendError(res,404,"Comunidade não encontrada ou privada.");
      res.json({community:{...result.rows[0],description:sanitizeHtml(result.rows[0].description||"",communityDescriptionOptions)}});
    }catch(err){console.error("[communities] Falha ao abrir:",err.message);sendError(res,500,"Não foi possível abrir a comunidade.");}
  });

  app.get("/api/communities/:id/friends",requireAuth,async(req,res)=>{
    try{
      const access=await db.query("SELECT id FROM anitos_communities c WHERE c.id=$1 AND (c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=c.id AND m.user_id=$2))",[req.params.id,req.user.id]);
      if(!access.rows[0])return sendError(res,403,"Somente participantes podem convidar amigos.");
      const result=await db.query(`SELECT u.id,u.username,coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username) AS display_name,u.profile_photo_url
        FROM friendships f JOIN anitos_users u ON u.id=CASE WHEN f.user_id_1=$1 THEN f.user_id_2 ELSE f.user_id_1 END
        WHERE (f.user_id_1=$1 OR f.user_id_2=$1) AND f.status='accepted' AND u.account_status='active'
          AND NOT EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=$2 AND m.user_id=u.id)
        ORDER BY display_name LIMIT 300`,[req.user.id,req.params.id]);
      res.json({friends:result.rows});
    }catch(err){console.error("[communities] Falha ao listar amigos para convite:",err.message);sendError(res,500,"Não foi possível carregar seus amigos.");}
  });

  app.post("/api/communities/:id/invitations",requireAuth,async(req,res)=>{
    if(!hasOnlyKeys(req.body,["friendIds"])||!Array.isArray(req.body.friendIds)||req.body.friendIds.length<1||req.body.friendIds.length>100||req.body.friendIds.some(id=>typeof id!=="string"||id.length>100))return sendError(res,400,"Selecione pelo menos um amigo válido.");
    try{
      const communityResult=await db.query("SELECT id,name,visibility FROM anitos_communities c WHERE c.id=$1 AND (c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=c.id AND m.user_id=$2))",[req.params.id,req.user.id]);
      const community=communityResult.rows[0];if(!community)return sendError(res,403,"Somente participantes podem convidar amigos.");
      const friendIds=[...new Set(req.body.friendIds)].slice(0,100);
      const friends=await db.query(`SELECT u.id,u.username FROM anitos_users u
        JOIN friendships f ON f.status='accepted' AND ((f.user_id_1=$1 AND f.user_id_2=u.id) OR (f.user_id_2=$1 AND f.user_id_1=u.id))
        WHERE u.id=ANY($2::text[]) AND u.account_status='active' AND NOT EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=$3 AND m.user_id=u.id)`,[req.user.id,friendIds,community.id]);
      if(!friends.rows.length)return sendError(res,400,"Nenhum dos amigos selecionados está disponível para convite.");
      const link="/community/"+encodeURIComponent(community.id);
      const sender=req.user.displayName||req.user.username||"Um amigo";
      for(const friend of friends.rows){
        await db.query("INSERT INTO anitos_community_invitations(community_id,user_id,invited_by,status,created_at,updated_at) VALUES($1,$2,$3,'pending',now(),now()) ON CONFLICT(community_id,user_id) DO UPDATE SET invited_by=EXCLUDED.invited_by,status='pending',created_at=now(),updated_at=now()",[community.id,friend.id,req.user.id]);
        await db.query("INSERT INTO anitos_private_messages(id,recipient_id,sender_id,title,content,message_type) VALUES($1,$2,$3,$4,$5,'system')",
          [crypto.randomUUID(),friend.id,req.user.id,"Convite para uma comunidade",sender+" convidou você para participar de \""+community.name+"\".\n\nAcesse: "+link]);
      }
      return res.status(201).json({sent:friends.rows.length});
    }catch(err){console.error("[communities] Falha ao enviar convites:",err.message);sendError(res,500,"Não foi possível enviar os convites.");}
  });

  app.post("/api/communities/:id/reports",requireAuth,async(req,res)=>{
    if(!hasOnlyKeys(req.body,["reason","details"]))return sendError(res,400,"A denúncia contém campos inválidos.");
    const reason=typeof req.body?.reason==="string"?req.body.reason.trim().slice(0,80):"";
    const details=typeof req.body?.details==="string"?req.body.details.trim().slice(0,1500):"";
    const allowed=["Ofensivo ou discurso de ódio","Assédio ou ameaça","Spam ou propaganda","Conteúdo impróprio","Violência","Outro motivo"];
    if(!allowed.includes(reason))return sendError(res,400,"Selecione um motivo válido.");
    try{
      const community=await db.query("SELECT c.id,c.name,c.owner_id,c.visibility,(c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=c.id AND m.user_id=$2)) AS has_access FROM anitos_communities c WHERE c.id=$1",[req.params.id,req.user.id]);
      if(!community.rows[0]||(community.rows[0].visibility==="secret"&&!community.rows[0].has_access))return sendError(res,404,"Comunidade não encontrada.");
      if(community.rows[0].owner_id===req.user.id)return sendError(res,400,"Você não pode denunciar sua própria comunidade.");
      const recent=await db.query("SELECT id FROM anitos_community_reports WHERE reporter_id=$1 AND community_id=$2 AND created_at>now()-interval '24 hours' LIMIT 1",[req.user.id,req.params.id]);
      if(recent.rows[0])return sendError(res,409,"Você já denunciou esta comunidade nas últimas 24 horas.");
      const reportId=crypto.randomUUID();
      await db.query("INSERT INTO anitos_community_reports(id,reporter_id,community_id,reason,details) VALUES($1,$2,$3,$4,$5)",[reportId,req.user.id,req.params.id,reason,details]);
      const devs=await db.query("SELECT id FROM anitos_users WHERE is_dev=true");
      for(const dev of devs.rows)await db.query("INSERT INTO anitos_private_messages(id,recipient_id,sender_id,title,content,message_type) VALUES($1,$2,$3,$4,$5,'system')",
        [crypto.randomUUID(),dev.id,req.user.id,"Denúncia de comunidade: "+community.rows[0].name,"Motivo: "+reason+"\n\nDetalhes: "+(details||"Não informados.")+"\n\nComunidade: "+community.rows[0].name+"\nID: "+req.params.id]);
      auditSecurity(req,"moderation.community_report","success",{reportId,communityId:req.params.id});
      return res.status(201).json({ok:true,message:"Denúncia enviada à equipe de moderação."});
    }catch(err){console.error("[communities] Falha ao denunciar:",err.message);sendError(res,500,"Não foi possível enviar a denúncia.");}
  });

  app.post("/api/communities/:id/join",requireAuth,async(req,res)=>{
    if(!hasOnlyKeys(req.body,[]))return sendError(res,400,"A solicitação de entrada possui campos inválidos.");
    try{
      const result=await db.query("SELECT id,owner_id,visibility FROM anitos_communities WHERE id=$1",[req.params.id]);
      const community=result.rows[0];if(!community)return sendError(res,404,"Comunidade não encontrada.");
      if(community.owner_id===req.user.id)return res.json({status:"member"});
      const existing=await db.query("SELECT role FROM anitos_community_members WHERE community_id=$1 AND user_id=$2",[community.id,req.user.id]);
      if(existing.rows[0])return res.json({status:"member"});
      const invitation=await db.query("SELECT community_id FROM anitos_community_invitations WHERE community_id=$1 AND user_id=$2 AND status='pending'",[community.id,req.user.id]);
      if(community.visibility==="secret"&&!invitation.rows[0])return sendError(res,404,"Comunidade não encontrada.");
      if(community.visibility==="public"||invitation.rows[0]){
        await db.query("INSERT INTO anitos_community_members(community_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING",[community.id,req.user.id]);
        if(invitation.rows[0])await db.query("UPDATE anitos_community_invitations SET status='accepted',updated_at=now() WHERE community_id=$1 AND user_id=$2",[community.id,req.user.id]);
        if(invitation.rows[0])await db.query("DELETE FROM anitos_community_requests WHERE community_id=$1 AND user_id=$2",[community.id,req.user.id]);
        await db.query("UPDATE anitos_communities SET updated_at=now() WHERE id=$1",[community.id]);
        return res.json({status:"member",invitationAccepted:!!invitation.rows[0]});
      }
      await db.query("INSERT INTO anitos_community_requests(community_id,user_id,status) VALUES($1,$2,'pending') ON CONFLICT(community_id,user_id) DO UPDATE SET status='pending',updated_at=now() WHERE anitos_community_requests.status<>'pending'",[community.id,req.user.id]);
      res.status(202).json({status:"pending"});
    }catch(err){console.error("[communities] Falha ao entrar:",err.message);sendError(res,500,"Não foi possível solicitar entrada.");}
  });

  app.delete("/api/communities/:id",requireAuth,async(req,res)=>{
    const client=await db.connect();
    try{
      await client.query("BEGIN");
      const found=await client.query("SELECT c.id,c.owner_id,c.visibility,(c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=c.id AND m.user_id=$2)) AS has_access FROM anitos_communities c WHERE c.id=$1 FOR UPDATE",[req.params.id,req.user.id]);
      const community=found.rows[0];
      if(!community||(community.visibility==="secret"&&!community.has_access)){await client.query("ROLLBACK");return sendError(res,404,"Comunidade não encontrada.");}
      if(community.owner_id!==req.user.id){await client.query("ROLLBACK");return sendError(res,403,"Somente o criador pode excluir esta comunidade.");}
      await client.query("DELETE FROM anitos_communities WHERE id=$1",[req.params.id]);
      await client.query("COMMIT");
      res.json({deleted:true});
    }catch(err){
      try{await client.query("ROLLBACK");}catch{}
      console.error("[communities] Falha ao excluir:",err.message);
      sendError(res,500,"Não foi possível excluir a comunidade.");
    }finally{client.release();}
  });

  app.delete("/api/communities/:id/membership",requireAuth,async(req,res)=>{
    try{
      const owner=await db.query("SELECT c.owner_id,c.visibility,(c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=c.id AND m.user_id=$2)) AS has_access FROM anitos_communities c WHERE c.id=$1",[req.params.id,req.user.id]);
      if(!owner.rows[0]||(owner.rows[0].visibility==="secret"&&!owner.rows[0].has_access))return sendError(res,404,"Comunidade não encontrada.");
      if(owner.rows[0].owner_id===req.user.id)return sendError(res,409,"O criador não pode sair sem transferir a propriedade ou excluir a comunidade.");
      await db.query("DELETE FROM anitos_community_members WHERE community_id=$1 AND user_id=$2",[req.params.id,req.user.id]);
      await db.query("DELETE FROM anitos_community_requests WHERE community_id=$1 AND user_id=$2",[req.params.id,req.user.id]);
      res.json({left:true});
    }catch(err){console.error("[communities] Falha ao sair:",err.message);sendError(res,500,"Não foi possível sair da comunidade.");}
  });

  app.get("/api/communities/:id/members",requireAuth,async(req,res)=>{
    try{
      const access=await db.query("SELECT id FROM anitos_communities c WHERE c.id=$1 AND (c.visibility='public' OR c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=c.id AND m.user_id=$2))",[req.params.id,req.user.id]);
      if(!access.rows[0])return sendError(res,404,"Comunidade não encontrada ou privada.");
      const result=await db.query(`SELECT u.username,coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username) AS display_name,u.profile_photo_url,m.role,m.joined_at
        FROM anitos_community_members m JOIN anitos_users u ON u.id=m.user_id
        WHERE m.community_id=$1 AND u.account_status='active' ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'moderator' THEN 1 ELSE 2 END,m.joined_at LIMIT 500`,[req.params.id]);
      res.json({members:result.rows});
    }catch(err){console.error("[communities] Falha ao listar membros:",err.message);sendError(res,500,"Não foi possível carregar os membros.");}
  });

  app.get("/api/communities/:id/requests",requireAuth,async(req,res)=>{
    try{
      const owner=await db.query("SELECT id FROM anitos_communities WHERE id=$1 AND owner_id=$2",[req.params.id,req.user.id]);
      if(!owner.rows[0])return sendError(res,403,"Somente o criador pode gerenciar solicitações nesta versão.");
      const result=await db.query(
        `SELECT u.id,u.username,coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username) AS display_name,u.profile_photo_url,r.created_at
         FROM anitos_community_requests r JOIN anitos_users u ON u.id=r.user_id
         WHERE r.community_id=$1 AND r.status='pending' AND u.account_status='active' ORDER BY r.created_at`,[req.params.id]);
      res.json({requests:result.rows});
    }catch(err){console.error("[communities] Falha ao listar solicitações:",err.message);sendError(res,500,"Não foi possível carregar as solicitações.");}
  });

  app.post("/api/communities/:id/requests/:userId/:action",requireAuth,async(req,res)=>{
    if(!hasOnlyKeys(req.body,[]))return sendError(res,400,"A solicitação contém campos inválidos.");
    const action=String(req.params.action||"");
    if(!["approve","reject"].includes(action))return sendError(res,400,"Ação inválida.");
    const client=await db.connect();
    try{
      await client.query("BEGIN");
      const owner=await client.query("SELECT id FROM anitos_communities WHERE id=$1 AND owner_id=$2 FOR UPDATE",[req.params.id,req.user.id]);
      if(!owner.rows[0]){await client.query("ROLLBACK");return sendError(res,403,"Somente o criador pode gerenciar solicitações nesta versão.");}
      const request=await client.query("SELECT user_id FROM anitos_community_requests WHERE community_id=$1 AND user_id=$2 AND status='pending' FOR UPDATE",[req.params.id,req.params.userId]);
      if(!request.rows[0]){await client.query("ROLLBACK");return sendError(res,404,"Solicitação pendente não encontrada.");}
      if(action==="approve")await client.query("INSERT INTO anitos_community_members(community_id,user_id) VALUES($1,$2) ON CONFLICT DO NOTHING",[req.params.id,req.params.userId]);
      await client.query("UPDATE anitos_community_requests SET status=$1,updated_at=now() WHERE community_id=$2 AND user_id=$3",[action==="approve"?"approved":"rejected",req.params.id,req.params.userId]);
      await client.query("COMMIT");
      res.json({status:action==="approve"?"member":"rejected"});
    }catch(err){try{await client.query("ROLLBACK")}catch{}console.error("[communities] Falha ao responder:",err.message);sendError(res,500,"Não foi possível responder à solicitação.");}
    finally{client.release();}
  });


  async function readCommunityForFeature(req,res){
    const result=await db.query(
      "SELECT c.id,c.owner_id,c.visibility,(c.owner_id=$2 OR EXISTS(SELECT 1 FROM anitos_community_members m WHERE m.community_id=c.id AND m.user_id=$2)) AS is_member FROM anitos_communities c WHERE c.id=$1",
      [req.params.id,req.user.id]
    );
    const community=result.rows[0];
    if(!community || (community.visibility!=="public" && !community.is_member)){
      sendError(res,404,"Comunidade não encontrada ou privada.");
      return null;
    }
    return community;
  }
  async function requireCommunityMember(req,res){
    const community=await readCommunityForFeature(req,res);
    if(!community)return null;
    if(!community.is_member){
      sendError(res,403,"Participe da comunidade para usar esta função.");
      return null;
    }
    return community;
  }

  app.get("/api/communities/:id/polls",requireAuth,async(req,res)=>{
    try{
      const community=await readCommunityForFeature(req,res);if(!community)return;
      const result=await db.query(
        "SELECT p.id,p.question,p.options,p.ends_at,p.created_at,u.username,coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username) AS author_name,"+
        "(SELECT option_index FROM anitos_community_poll_votes v WHERE v.poll_id=p.id AND v.user_id=$2) AS my_vote,"+
        "COALESCE((SELECT json_agg(json_build_object('option_index',counts.option_index,'votes',counts.votes) ORDER BY counts.option_index) FROM (SELECT option_index,count(*)::int AS votes FROM anitos_community_poll_votes WHERE poll_id=p.id GROUP BY option_index) counts),'[]'::json) AS vote_counts "+
        "FROM anitos_community_polls p JOIN anitos_users u ON u.id=p.author_id WHERE p.community_id=$1 AND u.account_status='active' ORDER BY p.created_at DESC LIMIT 100",
        [req.params.id,req.user.id]
      );
      res.json({polls:result.rows});
    }catch(error){console.error("[communities] Falha ao listar enquetes:",error.message);sendError(res,500,"Não foi possível carregar as enquetes.");}
  });

  app.post("/api/communities/:id/polls",requireAuth,async(_req,res)=>{
    return sendError(res,410,"Agora, crie enquetes como publicações no Fórum da comunidade.");
  });

  app.post("/api/communities/:id/polls/:pollId/vote",requireAuth,async(req,res)=>{
    if(!hasOnlyKeys(req.body,["optionIndex"])||!Number.isInteger(req.body.optionIndex)||req.body.optionIndex<0)return sendError(res,400,"Selecione uma opção válida.");
    try{
      const community=await requireCommunityMember(req,res);if(!community)return;
      const poll=await db.query("SELECT id,options,ends_at FROM anitos_community_polls WHERE id=$1 AND community_id=$2",[req.params.pollId,req.params.id]);
      if(!poll.rows[0])return sendError(res,404,"Enquete não encontrada.");
      if(poll.rows[0].ends_at&&new Date(poll.rows[0].ends_at)<=new Date())return sendError(res,409,"Esta enquete já foi encerrada.");
      if(req.body.optionIndex>=poll.rows[0].options.length)return sendError(res,400,"A opção selecionada não existe.");
      const vote=await db.query("INSERT INTO anitos_community_poll_votes(poll_id,user_id,option_index) VALUES($1,$2,$3) ON CONFLICT(poll_id,user_id) DO NOTHING RETURNING poll_id",[req.params.pollId,req.user.id,req.body.optionIndex]);
      if(!vote.rowCount)return sendError(res,409,"Você já registrou seu voto nesta enquete.");
      res.json({voted:true,optionIndex:req.body.optionIndex});
    }catch(error){console.error("[communities] Falha ao votar:",error.message);sendError(res,500,"Não foi possível registrar seu voto.");}
  });

  app.delete("/api/communities/:id/polls/:pollId",requireAuth,async(req,res)=>{
    try{
      const community=await requireCommunityMember(req,res);if(!community)return;
      const result=await db.query("DELETE FROM anitos_community_polls WHERE id=$1 AND community_id=$2 AND (author_id=$3 OR $4::boolean) RETURNING id",[req.params.pollId,req.params.id,req.user.id,community.owner_id===req.user.id]);
      if(!result.rowCount)return sendError(res,404,"Enquete não encontrada ou você não pode excluí-la.");
      res.json({deleted:true});
    }catch(error){console.error("[communities] Falha ao excluir enquete:",error.message);sendError(res,500,"Não foi possível excluir a enquete.");}
  });

  app.get("/api/communities/:id/events",requireAuth,async(req,res)=>{
    try{
      const community=await readCommunityForFeature(req,res);if(!community)return;
      const result=await db.query(
        "SELECT e.id,e.title,e.description,e.starts_at,e.location,e.created_at,u.username,coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username) AS author_name,"+
        "(SELECT count(*)::int FROM anitos_community_event_attendees a WHERE a.event_id=e.id AND a.status='going') AS going_count,"+
        "(SELECT count(*)::int FROM anitos_community_event_attendees a WHERE a.event_id=e.id AND a.status='interested') AS interested_count,"+
        "(SELECT status FROM anitos_community_event_attendees a WHERE a.event_id=e.id AND a.user_id=$2) AS my_status,(e.creator_id=$2) AS is_creator "+
        "FROM anitos_community_events e JOIN anitos_users u ON u.id=e.creator_id WHERE e.community_id=$1 AND u.account_status='active' ORDER BY e.starts_at ASC LIMIT 100",
        [req.params.id,req.user.id]
      );
      res.json({events:result.rows});
    }catch(error){console.error("[communities] Falha ao listar eventos:",error.message);sendError(res,500,"Não foi possível carregar os eventos.");}
  });

  app.post("/api/communities/:id/events",requireAuth,async(req,res)=>{
    if(!hasOnlyKeys(req.body,["title","description","startsAt","location"]))return sendError(res,400,"O evento contém campos inválidos.");
    const title=typeof req.body.title==="string"?req.body.title.trim():"";
    const description=typeof req.body.description==="string"?req.body.description.trim():"";
    const location=typeof req.body.location==="string"?req.body.location.trim():"";
    const hasExplicitTimeZone=typeof req.body.startsAt==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(req.body.startsAt);
    const startsAt=hasExplicitTimeZone?new Date(req.body.startsAt):new Date(NaN);
    if(title.length<3||title.length>120||description.length>2000||location.length>180||Number.isNaN(startsAt.getTime())||startsAt.getTime()<=Date.now())return sendError(res,400,"Informe título, data futura e horário com fuso válido.");
    try{
      const community=await requireCommunityMember(req,res);if(!community)return;
      const id=crypto.randomUUID();
      const result=await db.query("INSERT INTO anitos_community_events(id,community_id,creator_id,title,description,starts_at,location) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,title,description,starts_at,location,created_at",[id,req.params.id,req.user.id,title,description,startsAt.toISOString(),location]);
      res.status(201).json({event:result.rows[0]});
    }catch(error){console.error("[communities] Falha ao criar evento:",error.message);sendError(res,500,"Não foi possível criar o evento.");}
  });

  app.post("/api/communities/:id/events/:eventId/rsvp",requireAuth,async(req,res)=>{
    if(!hasOnlyKeys(req.body,["status"])||!["going","interested","not_going"].includes(req.body.status))return sendError(res,400,"Escolha uma resposta válida.");
    try{
      const community=await requireCommunityMember(req,res);if(!community)return;
      const event=await db.query("SELECT id FROM anitos_community_events WHERE id=$1 AND community_id=$2",[req.params.eventId,req.params.id]);
      if(!event.rows[0])return sendError(res,404,"Evento não encontrado.");
      if(req.body.status==="not_going")await db.query("DELETE FROM anitos_community_event_attendees WHERE event_id=$1 AND user_id=$2",[req.params.eventId,req.user.id]);
      else await db.query("INSERT INTO anitos_community_event_attendees(event_id,user_id,status) VALUES($1,$2,$3) ON CONFLICT(event_id,user_id) DO UPDATE SET status=EXCLUDED.status,updated_at=now()",[req.params.eventId,req.user.id,req.body.status]);
      res.json({status:req.body.status});
    }catch(error){console.error("[communities] Falha ao responder ao evento:",error.message);sendError(res,500,"Não foi possível atualizar sua participação.");}
  });

  app.delete("/api/communities/:id/events/:eventId",requireAuth,async(req,res)=>{
    try{
      const community=await requireCommunityMember(req,res);if(!community)return;
      const result=await db.query("DELETE FROM anitos_community_events WHERE id=$1 AND community_id=$2 AND (creator_id=$3 OR $4::boolean) RETURNING id",[req.params.eventId,req.params.id,req.user.id,community.owner_id===req.user.id]);
      if(!result.rowCount)return sendError(res,404,"Evento não encontrado ou você não pode excluí-lo.");
      res.json({deleted:true});
    }catch(error){console.error("[communities] Falha ao excluir evento:",error.message);sendError(res,500,"Não foi possível excluir o evento.");}
  });

  app.get("/api/communities/:id/testimonials",requireAuth,async(req,res)=>{
    try{
      const community=await readCommunityForFeature(req,res);if(!community)return;
      const result=await db.query(
        "SELECT t.id,t.content,t.created_at,u.username,coalesce(nullif(trim(u.display_name),''),u.employee_name,u.username) AS author_name,u.profile_photo_url,"+
        "(t.author_id=$2) AS is_author,$3::boolean AS is_owner "+
        "FROM anitos_community_testimonials t JOIN anitos_users u ON u.id=t.author_id WHERE t.community_id=$1 AND u.account_status='active' ORDER BY t.created_at DESC LIMIT 100",
        [req.params.id,req.user.id,community.owner_id===req.user.id]
      );
      res.json({testimonials:result.rows});
    }catch(error){console.error("[communities] Falha ao listar depoimentos:",error.message);sendError(res,500,"Não foi possível carregar os depoimentos.");}
  });

  app.post("/api/communities/:id/testimonials",requireAuth,async(req,res)=>{
    if(!hasOnlyKeys(req.body,["content"])||typeof req.body.content!=="string")return sendError(res,400,"O depoimento contém campos inválidos.");
    const content=req.body.content.trim();
    if(content.length<3||content.length>1000)return sendError(res,400,"O depoimento precisa ter entre 3 e 1000 caracteres.");
    try{
      const community=await requireCommunityMember(req,res);if(!community)return;
      const result=await db.query(
        "INSERT INTO anitos_community_testimonials(id,community_id,author_id,content) VALUES($1,$2,$3,$4) RETURNING id,content,created_at",
        [crypto.randomUUID(),req.params.id,req.user.id,content]
      );
      res.status(201).json({testimonial:result.rows[0]});
    }catch(error){console.error("[communities] Falha ao publicar depoimento:",error.message);sendError(res,500,"Não foi possível publicar o depoimento.");}
  });

  app.delete("/api/communities/:id/testimonials/:testimonialId",requireAuth,async(req,res)=>{
    try{
      const community=await requireCommunityMember(req,res);if(!community)return;
      const result=await db.query("DELETE FROM anitos_community_testimonials WHERE id=$1 AND community_id=$2 AND (author_id=$3 OR $4::boolean) RETURNING id",[req.params.testimonialId,req.params.id,req.user.id,community.owner_id===req.user.id]);
      if(!result.rowCount)return sendError(res,404,"Depoimento não encontrado ou você não pode excluí-lo.");
      res.json({deleted:true});
    }catch(error){console.error("[communities] Falha ao excluir depoimento:",error.message);sendError(res,500,"Não foi possível excluir o depoimento.");}
  });

  registerTabletopRoutes(app, express, db, requireAuth);
  registerTabletopInteractionRoutes(app, express, db, requireAuth);
  registerTabletopAudioRoutes(app, express, db, requireAuth);

  app.use("/api", (error, _req, res, next) => {
    if (error?.type === "entity.too.large") return sendError(res, 413, "O corpo da requisição excede o limite permitido para esta rota.");
    if (error?.type === "entity.too.deep" || error?.type === "entity.verify.failed" || error?.type === "entity.parse.failed" || error instanceof SyntaxError) return sendError(res, 400, "O corpo JSON é inválido ou excede a profundidade permitida.");
    return next(error);
  });

}

function generateCommunitySearchKeywords(name, description) {
  const stopWords = new Set([
    "a","as","o","os","um","uma","uns","umas","de","do","da","dos","das","em","no","na","nos","nas",
    "por","para","com","sem","sobre","entre","que","quem","qual","quais","como","onde","quando","porque",
    "e","ou","mas","se","ao","aos","à","às","é","ser","ter","tem","são","foi","sua","suas","seu","seus",
    "mais","menos","muito","muita","muitos","muitas","já","não","sim","também","ainda","cada","todo","toda",
    "todos","todas","este","esta","esse","essa","isso","isto","aqui","ali","lá","meu","minha","meus","minhas",
    "the","and","for","with","from","this","that","you","your","are","was"
  ].map(word => word.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()));
  const plainDescription = String(description || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:nbsp|#160);/gi, " ")
    .replace(/&(?:amp|quot|apos|lt|gt);|&#\d+;|&#x[\da-f]+;/gi, " ");
  const normalize = value => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const scores = new Map();
  const collect = (value, weight) => {
    for (const word of normalize(value).match(/[\p{L}\p{N}]{3,}/gu) || []) {
      if (/^\d+$/.test(word) || stopWords.has(word)) continue;
      scores.set(word, (scores.get(word) || 0) + weight);
    }
  };
  collect(name, 4);
  collect(plainDescription, 1);
  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 40)
    .map(([word]) => word);
}

function normalizeBoardCharacters(snapshot) {
  if (!Array.isArray(snapshot) || snapshot.length > 200) throw new TypeError("Snapshot must contain at most 200 characters.");
  validateJsonTree(snapshot, {maxDepth: 20, maxNodes: 12000, maxArrayLength: 1000, maxObjectKeys: 500, maxStringLength: 20000});
  const seen = new Set();
  return snapshot.map((character, index) => {
    if (!isPlainObject(character)) throw new TypeError(`Character at index ${index} is invalid.`);
    const sourceKey = typeof character.id === "string" ? character.id.trim() : "";
    const rawName = typeof character.nome === "string" ? character.nome : typeof character.name === "string" ? character.name : sourceKey;
    const name = rawName.trim();
    if (!sourceKey || sourceKey.length > 160 || !name || name.length > 100) {
      throw new TypeError(`Character at index ${index} must have a valid id and name.`);
    }
    if (seen.has(sourceKey)) throw new TypeError("The chapter contains duplicate character IDs.");
    seen.add(sourceKey);
    return {sourceKey, name, data: character};
  });
}

module.exports = {initializeAuthSchema, registerAuthRoutes, generateCommunitySearchKeywords, normalizeBoardCharacters, assertJsonDepth, validateJsonTree, validateCampaignData, resolveApiBodyLimit, hasOnlyKeys, consumeRateLimit, limitAuthAttempts, limitPostCreation};
