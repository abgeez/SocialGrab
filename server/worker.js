// SocialGrab server (Cloudflare Worker) + Telegram admin bot
// Copyright (c) 2026 Abgeez. All rights reserved.
//
// Needs (set in the Cloudflare dashboard, NEVER in this file):
//   Binding  DB             -> D1 database "socialgrab-db"
//   Secret   BOT_TOKEN      -> token from @BotFather
//   Secret   WEBHOOK_SECRET -> your own long random text (letters, numbers, _ or -)
//   Text     OWNER_ID       -> your Telegram user ID (the bot tells you with /start)
//
// Routes:
//   GET  /v1/hello?id=&v=&ppro=   panel asks for news + is counted (anonymous random ID only)
//   POST /telegram                Telegram sends bot messages here (checked with WEBHOOK_SECRET)
//   GET  /v1/go?ad=ID             user clicked an ad: count the click, then open the ad link
//   GET  /v1/ad-image?id=ID       the ad picture
//   GET  /setup?key=WEBHOOK_SECRET  one-time: creates tables and connects the bot

const DAY = 24 * 3600 * 1000;
const TZ_OFFSET = 3 * 3600 * 1000; // Ethiopia time (UTC+3) for "today"

const MAX_AD_TEXT = 150;
const MAX_IMAGE_BYTES = 400 * 1024;

const COMMANDS = [
  { command: "ad", description: "Add an advert (text + link, photo optional)" },
  { command: "ads", description: "List adverts" },
  { command: "editad", description: "Change an advert" },
  { command: "delad", description: "Delete an advert (shows buttons)" },
  { command: "stats", description: "How many people use SocialGrab" },
  { command: "announce", description: "Show a message to all users" },
  { command: "unannounce", description: "Remove the message" },
  { command: "setversion", description: "Tell users a new version is ready" },
  { command: "noversion", description: "Remove the update notice" },
  { command: "status", description: "What users see now" },
  { command: "refresh", description: "How often panels check for news" },
  { command: "help", description: "All commands" }
];

const HELP =
  "👋 SocialGrab admin bot\n\n" +
  "/stats - users today, this week, this month\n" +
  "/announce <text> <link> - show a message in every panel (link optional)\n" +
  "/unannounce - remove the message\n" +
  "/setversion 0.5.0 <link> - show an update notice\n" +
  "/noversion - remove the update notice\n" +
  "/status - what users see now\n" +
  "/refresh <minutes> - how often open panels check for news (default 3)\n\n" +
  "📣 ADVERTS (bar at the top of the panel)\n" +
  "/ad <text> <link> - add an advert\n" +
  "   with a picture: send a PHOTO and write the /ad command as its caption\n" +
  "/ads - list adverts with their numbers and clicks\n" +
  "/editad <number> <new text> <link> - change text/link\n" +
  "   send a PHOTO with caption /editad <number> to change the picture\n" +
  "/editad <number> nophoto - remove the picture\n" +
  "/delad <number> - delete an advert (or press 🗑 under /ads)\n\n" +
  "Examples:\n/announce New version is coming next week 🎉\n/announce Free templates 👇 https://t.me/yourchannel\n/ad Try Amharic Subs - auto Amharic subtitles https://t.me/yourchannel";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (request.method === "OPTIONS") { return cors(new Response(null, { status: 204 })); }
      if (url.pathname === "/v1/hello" && request.method === "GET") { return cors(await hello(url, env)); }
      if (url.pathname === "/v1/go" && request.method === "GET") { return await go(url, env); }
      if (url.pathname === "/v1/ad-image" && request.method === "GET") { return await adImage(url, env); }
      if (url.pathname === "/telegram" && request.method === "POST") { return await telegram(request, env); }
      if (url.pathname === "/setup" && request.method === "GET") { return await setup(url, env); }
      if (url.pathname === "/") { return text("SocialGrab server is running ✅"); }
      return text("Not found", 404);
    } catch (e) {
      return text("Server error: " + (e && e.message ? e.message : e), 500);
    }
  }
};

// ------------------------------------------------------------------ database
let tablesReady = false;

async function ensureTables(env) {
  if (tablesReady) { return; }
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS installs (id TEXT PRIMARY KEY, first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL, version TEXT, ppro TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS ads (id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL, link TEXT, image BLOB, image_type TEXT, updated INTEGER NOT NULL, clicks INTEGER NOT NULL DEFAULT 0)")
  ]);
  tablesReady = true;
}

async function getSettings(env) {
  const out = {};
  const r = await env.DB.prepare("SELECT k, v FROM settings").all();
  for (const row of r.results || []) { out[row.k] = row.v; }
  return out;
}

function setStmt(env, k, v) {
  return env.DB.prepare("INSERT INTO settings (k, v) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(k, v);
}

function delStmt(env, k) {
  return env.DB.prepare("DELETE FROM settings WHERE k = ?1").bind(k);
}

// ------------------------------------------------------------------ panel API
async function hello(url, env) {
  if (!env.DB) { return json({ ok: false, error: "no database" }); }
  await ensureTables(env);

  const id = (url.searchParams.get("id") || "").toLowerCase();
  const v = clean(url.searchParams.get("v"), 20);
  const ppro = clean(url.searchParams.get("ppro"), 20);

  if (/^[0-9a-f]{32}$/.test(id)) {
    const now = Date.now();
    const day = dayStart(now);
    // At most one write per user per day (keeps us far inside the free D1 limits).
    await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO installs (id, first_seen, last_seen, version, ppro) VALUES (?1, ?2, ?2, ?3, ?4)")
        .bind(id, now, v, ppro),
      env.DB.prepare("UPDATE installs SET last_seen = ?2, version = ?3, ppro = ?4 WHERE id = ?1 AND (last_seen < ?5 OR IFNULL(version, '') <> ?3 OR IFNULL(ppro, '') <> ?4)")
        .bind(id, now, v, ppro, day)
    ]);
  }

  const s = await getSettings(env);
  const adRows = await env.DB.prepare("SELECT id, text, link, updated, image IS NOT NULL AS has_image FROM ads ORDER BY id").all();
  const base = url.origin;
  const ads = (adRows.results || []).map(a => ({
    id: a.id,
    text: a.text,
    url: a.link ? base + "/v1/go?ad=" + a.id : "",
    image: a.has_image ? base + "/v1/ad-image?id=" + a.id + "&v=" + a.updated : ""
  }));
  return json({
    ok: true,
    announcement: s.announce_text ? { id: s.announce_id || "0", text: s.announce_text, url: s.announce_link || "" } : null,
    latest: s.latest_version ? { version: s.latest_version, url: s.latest_url || "" } : null,
    ads: ads,
    refresh_minutes: parseInt(s.refresh_minutes || "3", 10) || 3
  });
}

// Ad click: count it, then send the browser to the ad's link.
async function go(url, env) {
  if (!env.DB) { return text("Not found", 404); }
  await ensureTables(env);
  const id = parseInt(url.searchParams.get("ad") || "", 10);
  const row = id ? await env.DB.prepare("SELECT link FROM ads WHERE id = ?1").bind(id).first() : null;
  if (!row || !row.link) { return text("This advert is no longer available.", 404); }
  await env.DB.prepare("UPDATE ads SET clicks = clicks + 1 WHERE id = ?1").bind(id).run();
  return Response.redirect(row.link, 302);
}

async function adImage(url, env) {
  if (!env.DB) { return text("Not found", 404); }
  await ensureTables(env);
  const id = parseInt(url.searchParams.get("id") || "", 10);
  const row = id ? await env.DB.prepare("SELECT image, image_type FROM ads WHERE id = ?1").bind(id).first() : null;
  if (!row || !row.image) { return text("Not found", 404); }
  const bytes = row.image instanceof ArrayBuffer ? row.image : new Uint8Array(row.image).buffer;
  return cors(new Response(bytes, {
    headers: { "content-type": row.image_type || "image/jpeg", "cache-control": "public, max-age=86400" }
  }));
}

// ------------------------------------------------------------------ Telegram bot
async function telegram(request, env) {
  const secret = webhookSecret(env);
  if (!secret || request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== secret) {
    return text("forbidden", 403);
  }
  let update = null;
  try { update = await request.json(); } catch (e) { update = null; }
  if (update && update.callback_query) { return await buttonPressed(update.callback_query, env); }
  const msg = update && update.message;
  const input = msg && (typeof msg.text === "string" ? msg.text : (typeof msg.caption === "string" ? msg.caption : null));
  if (!msg || input === null || !msg.chat || !msg.from) { return new Response("ok"); }

  const reply = await command(input, String(msg.from.id), String(env.OWNER_ID || "").trim(), env, msg);
  if (!reply) { return new Response("ok"); }
  // Reply directly in the webhook answer (no extra request to Telegram needed).
  const out = { method: "sendMessage", chat_id: msg.chat.id, text: typeof reply === "string" ? reply : reply.text, disable_web_page_preview: true };
  if (typeof reply !== "string" && reply.buttons) { out.reply_markup = { inline_keyboard: reply.buttons }; }
  return json(out);
}

// The owner pressed a button under a bot message (Delete / Yes / Cancel).
async function buttonPressed(cq, env) {
  const owner = String(env.OWNER_ID || "").trim();
  const data = String(cq.data || "");
  const chatId = cq.message && cq.message.chat && cq.message.chat.id;
  const messageId = cq.message && cq.message.message_id;
  if (!owner || String(cq.from && cq.from.id) !== owner || !chatId || !env.DB) {
    await tg(env, "answerCallbackQuery", { callback_query_id: cq.id, text: "🔒 Private bot" });
    return new Response("ok");
  }
  await ensureTables(env);

  let view = null;
  let note = "";
  let m;
  if ((m = data.match(/^del:(\d+)$/))) {
    const ad = await env.DB.prepare("SELECT id, text FROM ads WHERE id = ?1").bind(parseInt(m[1], 10)).first();
    if (ad) {
      view = {
        text: "🗑 Delete advert #" + ad.id + "?\n\n" + ad.text + "\n\nThis cannot be undone.",
        buttons: [[{ text: "✅ Yes, delete", callback_data: "delyes:" + ad.id }, { text: "↩️ Cancel", callback_data: "list" }]]
      };
    } else {
      note = "That advert was already deleted.";
    }
  } else if ((m = data.match(/^delyes:(\d+)$/))) {
    const id = parseInt(m[1], 10);
    const r = await env.DB.prepare("DELETE FROM ads WHERE id = ?1").bind(id).run();
    note = r.meta && r.meta.changes ? "🗑 Advert #" + id + " deleted. Open panels remove it within a few minutes." : "That advert was already deleted.";
  }
  if (!view) {
    view = await adsView(env);
    if (note) { view.text = note + "\n\n" + view.text; }
  }
  await tg(env, "answerCallbackQuery", { callback_query_id: cq.id });
  const out = { method: "editMessageText", chat_id: chatId, message_id: messageId, text: view.text, disable_web_page_preview: true };
  out.reply_markup = { inline_keyboard: view.buttons || [] };
  return json(out);
}

// The advert list with a Delete button for each advert.
async function adsView(env) {
  const r = await env.DB.prepare("SELECT id, text, link, clicks, image IS NOT NULL AS has_image FROM ads ORDER BY id").all();
  const rows = r.results || [];
  if (!rows.length) { return { text: "📣 No adverts now. Add one with:\n/ad <text> <link>", buttons: [] }; }
  return {
    text: "📣 Adverts (" + rows.length + ")\n\n" + rows.map(a =>
      "#" + a.id + (a.has_image ? " 🖼" : "") + "  " + a.text + "\n   🔗 " + (a.link || "no link") + "\n   👆 " + a.clicks + " clicks"
    ).join("\n\n") + "\n\nPress 🗑 to delete. To change text: /editad <number> <new text> <link>",
    buttons: rows.map(a => [{ text: "🗑 Delete #" + a.id + "  " + short(a.text, 24), callback_data: "del:" + a.id }])
  };
}

function short(t, n) {
  t = String(t || "");
  return t.length > n ? t.slice(0, n - 1) + "…" : t;
}

async function command(input, fromId, owner, env, msg) {
  const m = input.trim().match(/^\/([A-Za-z_]+)(?:@\w+)?(?:\s+([\s\S]*))?$/);
  const cmd = m ? m[1].toLowerCase() : "";
  const arg = m && m[2] ? m[2].trim() : "";

  if (cmd === "myid" || (cmd === "start" && !owner)) {
    return "Your Telegram ID is: " + fromId +
      (owner ? "" : "\n\nPut this number in Cloudflare as OWNER_ID (Worker → Settings → Variables and Secrets, type Text), deploy, then send /start again.");
  }
  if (!owner || fromId !== owner) { return "🔒 This is a private bot."; }
  if (!env.DB) { return "⚠️ The database is not connected. Add the D1 binding named DB."; }
  await ensureTables(env);

  switch (cmd) {
    case "start":
    case "help":
      return HELP;

    case "stats":
      return await statsText(env);

    case "announce": {
      if (!arg) { return "Write the message after the command.\nExample:\n/announce New version is coming next week 🎉\n/announce Join our channel https://t.me/yourchannel"; }
      const p = splitLink(arg);
      if (!p.text) { return "Please write some text with the link.\nExample:\n/announce Download the new templates https://example.com/file.zip"; }
      if (p.text.length > 500) { return "Too long. Please use at most 500 characters."; }
      await env.DB.batch([
        setStmt(env, "announce_text", p.text),
        p.link ? setStmt(env, "announce_link", p.link) : delStmt(env, "announce_link"),
        setStmt(env, "announce_id", String(Date.now()))
      ]);
      return "✅ Announcement saved. Open panels show it within a few minutes (see /refresh):\n\n" + p.text +
        (p.link ? "\n🔗 " + p.link + "\n(clicking the message opens this link)" : "");
    }

    case "unannounce":
      await env.DB.batch([delStmt(env, "announce_text"), delStmt(env, "announce_link"), delStmt(env, "announce_id")]);
      return "✅ Announcement removed.";

    case "setversion": {
      const v = arg.match(/^(\d{1,3}\.\d{1,3}\.\d{1,3})(?:\s+(https?:\/\/\S+))?$/);
      if (!v) { return "Use it like this:\n/setversion 0.5.0 https://your-download-link"; }
      await env.DB.batch([setStmt(env, "latest_version", v[1]), v[2] ? setStmt(env, "latest_url", v[2]) : delStmt(env, "latest_url")]);
      return "✅ Users with a version older than " + v[1] + " will see an update notice." + (v[2] ? "\nLink: " + v[2] : "");
    }

    case "noversion":
      await env.DB.batch([delStmt(env, "latest_version"), delStmt(env, "latest_url")]);
      return "✅ Update notice removed.";

    case "refresh": {
      const n = parseInt(arg, 10);
      if (!(n >= 1 && n <= 120)) {
        const s0 = await getSettings(env);
        return "Panels check for news every " + (s0.refresh_minutes || "3") + " minutes.\nChange it like this: /refresh 5   (1 to 120 minutes)\n\nSmaller = faster, but more requests (free plan: 100,000 per day).";
      }
      await env.DB.batch([setStmt(env, "refresh_minutes", String(n))]);
      return "✅ Panels will check for news every " + n + " minutes (after their next check).";
    }

    case "status": {
      const s = await getSettings(env);
      const ads = await env.DB.prepare("SELECT COUNT(*) AS n FROM ads").first();
      return "📢 Announcement: " + (s.announce_text ? "\n" + s.announce_text + (s.announce_link ? "\n🔗 " + s.announce_link : "") : "none") +
        "\n\n📣 Adverts: " + (ads && ads.n ? ads.n + " (see /ads)" : "none") +
        "\n\n⬆️ Latest version: " + (s.latest_version ? s.latest_version + (s.latest_url ? "\n" + s.latest_url : "") : "not set");
    }

    case "ad": {
      const p = splitLink(arg);
      if (!p.text) { return "Write the advert text after /ad.\nExample:\n/ad Try Amharic Subs - auto Amharic subtitles https://t.me/yourchannel\n\nFor a picture: send a photo and put the /ad command in its caption."; }
      if (p.text.length > MAX_AD_TEXT) { return "Too long. Please use at most " + MAX_AD_TEXT + " characters (the bar is small)."; }
      let img = null;
      if (msg && msg.photo) {
        img = await photoBytes(env, msg.photo);
        if (img.error) { return "❌ Picture problem: " + img.error + "\nThe advert was NOT saved."; }
      }
      const r = await env.DB.prepare("INSERT INTO ads (text, link, image, image_type, updated) VALUES (?1, ?2, ?3, ?4, ?5)")
        .bind(p.text, p.link || null, img ? img.bytes : null, img ? img.type : null, Date.now()).run();
      const newId = r.meta && r.meta.last_row_id;
      return {
        text: "✅ Advert #" + newId + " saved" + (img ? " with picture" : "") + ".\n\n" + p.text + (p.link ? "\n🔗 " + p.link : "\n(no link)") +
          "\n\nOpen panels show it within a few minutes (see /refresh).",
        buttons: [[{ text: "🗑 Delete this advert", callback_data: "del:" + newId }], [{ text: "📋 All adverts", callback_data: "list" }]]
      };
    }

    case "ads": {
      return await adsView(env);
    }

    case "editad": {
      const em = arg.match(/^#?(\d+)\s*([\s\S]*)$/);
      if (!em) { return "Use it like this:\n/editad 2 New text https://new-link\nor send a PHOTO with caption /editad 2 to change the picture."; }
      const id = parseInt(em[1], 10);
      const old = await env.DB.prepare("SELECT id, text, link FROM ads WHERE id = ?1").bind(id).first();
      if (!old) { return "There is no advert #" + id + ". See /ads"; }
      const rest = em[2].trim();
      const stmts = [];
      const done = [];
      if (/^nophoto$/i.test(rest)) {
        stmts.push(env.DB.prepare("UPDATE ads SET image = NULL, image_type = NULL, updated = ?2 WHERE id = ?1").bind(id, Date.now()));
        done.push("picture removed");
      } else if (rest) {
        const p = splitLink(rest);
        if (p.text) {
          if (p.text.length > MAX_AD_TEXT) { return "Too long. Please use at most " + MAX_AD_TEXT + " characters."; }
          stmts.push(env.DB.prepare("UPDATE ads SET text = ?2, updated = ?3 WHERE id = ?1").bind(id, p.text, Date.now()));
          done.push("text");
        }
        if (p.link) {
          stmts.push(env.DB.prepare("UPDATE ads SET link = ?2, updated = ?3 WHERE id = ?1").bind(id, p.link, Date.now()));
          done.push("link");
        }
      }
      if (msg && msg.photo) {
        const img = await photoBytes(env, msg.photo);
        if (img.error) { return "❌ Picture problem: " + img.error + "\nNothing was changed."; }
        stmts.push(env.DB.prepare("UPDATE ads SET image = ?2, image_type = ?3, updated = ?4 WHERE id = ?1").bind(id, img.bytes, img.type, Date.now()));
        done.push("picture");
      }
      if (!stmts.length) { return "Nothing to change. Example:\n/editad " + id + " New text https://new-link"; }
      await env.DB.batch(stmts);
      return "✅ Advert #" + id + " updated (" + done.join(", ") + ").";
    }

    case "delad":
    case "deletead":
    case "removead":
    case "delete":
    case "remove": {
      const id = parseInt(arg.replace(/^#/, ""), 10);
      if (!id) {
        // only one advert: ask about that one right away
        const all = await env.DB.prepare("SELECT id, text FROM ads ORDER BY id").all();
        const rows = all.results || [];
        if (rows.length === 1) {
          return {
            text: "🗑 Delete advert #" + rows[0].id + "?\n\n" + rows[0].text + "\n\nThis cannot be undone.",
            buttons: [[{ text: "✅ Yes, delete", callback_data: "delyes:" + rows[0].id }, { text: "↩️ Cancel", callback_data: "list" }]]
          };
        }
        const v = await adsView(env);
        if (rows.length > 1) { v.text = "Which advert do you want to delete? Press its 🗑 button.\n\n" + v.text; }
        return v;
      }
      const r = await env.DB.prepare("DELETE FROM ads WHERE id = ?1").bind(id).run();
      return r.meta && r.meta.changes ? "🗑 Advert #" + id + " deleted." : "There is no advert #" + id + ". See /ads";
    }

    default:
      return "I don't know that command. Send /help";
  }
}

async function statsText(env) {
  const now = Date.now();
  const day = dayStart(now);
  const r = await env.DB.prepare(
    "SELECT COUNT(*) AS total," +
    " SUM(CASE WHEN last_seen >= ?1 THEN 1 ELSE 0 END) AS today," +
    " SUM(CASE WHEN last_seen >= ?2 THEN 1 ELSE 0 END) AS week," +
    " SUM(CASE WHEN last_seen >= ?3 THEN 1 ELSE 0 END) AS month," +
    " SUM(CASE WHEN first_seen >= ?1 THEN 1 ELSE 0 END) AS new_today," +
    " SUM(CASE WHEN first_seen >= ?2 THEN 1 ELSE 0 END) AS new_week" +
    " FROM installs").bind(day, now - 7 * DAY, now - 30 * DAY).first();

  const vers = await env.DB.prepare(
    "SELECT IFNULL(version, '?') AS v, COUNT(*) AS n FROM installs WHERE last_seen >= ?1 GROUP BY v ORDER BY n DESC LIMIT 5")
    .bind(now - 30 * DAY).all();
  const pp = await env.DB.prepare(
    "SELECT IFNULL(ppro, '') AS p FROM installs WHERE last_seen >= ?1").bind(now - 30 * DAY).all();

  const years = {};
  for (const row of pp.results || []) {
    const y = premiereYear(row.p);
    years[y] = (years[y] || 0) + 1;
  }
  const yearList = Object.keys(years).sort((a, b) => years[b] - years[a]).slice(0, 6)
    .map(y => "  " + y + ": " + years[y]).join("\n");
  const verList = (vers.results || []).map(x => "  v" + x.v + ": " + x.n).join("\n");

  const n = x => (x == null ? 0 : x);
  return "📊 SocialGrab users\n\n" +
    "Today: " + n(r.today) + "\n" +
    "Last 7 days: " + n(r.week) + "\n" +
    "Last 30 days: " + n(r.month) + "\n" +
    "All time: " + n(r.total) + "\n\n" +
    "🆕 New today: " + n(r.new_today) + "\n" +
    "🆕 New this week: " + n(r.new_week) +
    (verList ? "\n\n🧩 Versions (30 days)\n" + verList : "") +
    (yearList ? "\n\n🎬 Premiere Pro (30 days)\n" + yearList : "");
}

// "Some text https://link" -> { text: "Some text", link: "https://link" }
function splitLink(s) {
  const m = String(s || "").match(/https?:\/\/[^\s]+/i);
  const link = m ? m[0] : "";
  const t = (m ? s.replace(m[0], " ") : String(s || "")).replace(/\s+\|\s*$/, "").replace(/\s+/g, " ").trim();
  return { text: t, link: link };
}

// Downloads the best-fitting size of a Telegram photo (max ~640 px wide).
async function photoBytes(env, sizes) {
  if (!sizes || !sizes.length) { return { error: "no photo" }; }
  let pick = sizes[0];
  for (const s of sizes) { if (s.width <= 640) { pick = s; } }
  const f = await tg(env, "getFile", { file_id: pick.file_id });
  if (!f.ok || !f.result || !f.result.file_path) { return { error: "could not get the photo from Telegram" }; }
  try {
    const res = await fetch(tgBase(env) + "/file/bot" + env.BOT_TOKEN + "/" + f.result.file_path);
    if (!res.ok) { return { error: "download failed (HTTP " + res.status + ")" }; }
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_IMAGE_BYTES) { return { error: "picture is too big (max 400 KB)" }; }
    return { bytes: buf, type: "image/jpeg" };
  } catch (e) {
    return { error: "could not download the photo" };
  }
}

function tgBase(env) { return env.TG_API || "https://api.telegram.org"; } // TG_API is only for local tests

// Premiere version number -> year name (13 = 2019 ... 22+ = year).
function premiereYear(v) {
  const major = parseInt(String(v || "").split(".")[0], 10);
  if (!major) { return "unknown"; }
  const map = { 13: "2019", 14: "2020", 15: "2021" };
  if (map[major]) { return map[major]; }
  if (major >= 22 && major < 40) { return String(2000 + major); }
  return "v" + major;
}

// ------------------------------------------------------------------ one-time setup
async function setup(url, env) {
  const missing = [];
  if (!env.DB) { missing.push("D1 binding named DB"); }
  if (!env.BOT_TOKEN) { missing.push("secret BOT_TOKEN"); }
  if (!env.WEBHOOK_SECRET) { missing.push("secret WEBHOOK_SECRET"); }
  if (missing.length) { return text("❌ Missing: " + missing.join(", "), 500); }
  const secret = webhookSecret(env);
  const problem = secretProblem(secret);
  if (problem) {
    return text("❌ WEBHOOK_SECRET problem: " + problem +
      "\n\nRule: 20 or more characters, only English letters A-Z a-z, numbers 0-9, _ or -" +
      "\nFix: Worker → Settings → Variables and Secrets → edit WEBHOOK_SECRET → type a new one → Deploy.", 500);
  }
  if (String(url.searchParams.get("key") || "").trim() !== secret) { return text("❌ Wrong key (the key in the link is not the same as WEBHOOK_SECRET)", 403); }

  await ensureTables(env);
  const lines = ["✅ Database tables: OK"];
  const hook = url.origin + "/telegram";
  const r1 = await tg(env, "setWebhook", {
    url: hook, secret_token: secret, allowed_updates: ["message", "callback_query"], drop_pending_updates: true
  });
  lines.push((r1.ok ? "✅" : "❌") + " Telegram webhook: " + (r1.ok ? "OK (" + hook + ")" : r1.description));
  const r2 = await tg(env, "setMyCommands", { commands: COMMANDS });
  lines.push((r2.ok ? "✅" : "❌") + " Bot menu: " + (r2.ok ? "OK" : r2.description));
  lines.push(env.OWNER_ID ? "✅ OWNER_ID is set" : "➡️ Next: send /start to your bot to get your ID, then add OWNER_ID.");
  return text(lines.join("\n"));
}

async function tg(env, method, body) {
  try {
    const res = await fetch(tgBase(env) + "/bot" + env.BOT_TOKEN + "/" + method, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body)
    });
    try { return await res.json(); } catch (e) { return { ok: false, description: "HTTP " + res.status }; }
  } catch (e) {
    return { ok: false, description: "Could not reach Telegram" };
  }
}

// ------------------------------------------------------------------ helpers
// Spaces or new lines copied by mistake at the start/end are removed.
function webhookSecret(env) {
  return String(env.WEBHOOK_SECRET || "").trim();
}

// Says what is wrong, without showing the secret.
function secretProblem(s) {
  if (s.length < 20) { return "it is too short (it needs 20 or more characters)."; }
  if (s.length > 256) { return "it is too long (256 characters at most)."; }
  if (/\s/.test(s)) { return "it has a space inside it."; }
  if (/[^\x00-\x7F]/.test(s)) { return "it has a non-English letter (for example Amharic) or a special symbol."; }
  if (/[^A-Za-z0-9_-]/.test(s)) { return "it has a symbol that is not allowed (like @ # ! $ % . or +). Only _ and - are allowed."; }
  return "";
}
function dayStart(now) {
  return Math.floor((now + TZ_OFFSET) / DAY) * DAY - TZ_OFFSET;
}

function clean(s, max) {
  return String(s || "").replace(/[^0-9A-Za-z._-]/g, "").slice(0, max);
}

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status: status || 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function text(s, status) {
  return new Response(s, { status: status || 200, headers: { "content-type": "text/plain; charset=utf-8" } });
}

function cors(res) {
  const r = new Response(res.body, res);
  r.headers.set("Access-Control-Allow-Origin", "*");
  r.headers.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  return r;
}
