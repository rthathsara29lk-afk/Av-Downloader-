// server.ts
import "dotenv/config";
import express from "express";
import crypto2 from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { execFile } from "child_process";
import { fileURLToPath } from "url";
import multer from "multer";

// src/utils/media.ts
var YOUTUBE_HOSTS = /* @__PURE__ */ new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com"
]);
var FACEBOOK_HOSTS = /* @__PURE__ */ new Set([
  "facebook.com",
  "www.facebook.com",
  "m.facebook.com",
  "web.facebook.com",
  "fb.watch",
  "www.fb.watch"
]);
var TIKTOK_HOSTS = /* @__PURE__ */ new Set([
  "tiktok.com",
  "www.tiktok.com",
  "m.tiktok.com",
  "vm.tiktok.com",
  "vt.tiktok.com"
]);
function normalizeUrl(rawUrl) {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^[a-z0-9.-]+\.[a-z]{2,}\//i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return null;
    }
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
function detectPlatform(rawUrl) {
  const parsed = normalizeUrl(rawUrl);
  if (!parsed) return null;
  const host = parsed.hostname.toLowerCase();
  if (YOUTUBE_HOSTS.has(host)) return "youtube";
  if (FACEBOOK_HOSTS.has(host)) return "facebook";
  if (TIKTOK_HOSTS.has(host)) return "tiktok";
  return null;
}
function extractYouTubeId(parsed) {
  const host = parsed.hostname.toLowerCase();
  const segments = parsed.pathname.split("/").filter(Boolean);
  let id = null;
  if (host === "youtu.be" || host === "www.youtu.be") {
    id = segments[0] ?? null;
  } else if (parsed.searchParams.has("v")) {
    id = parsed.searchParams.get("v");
  } else if (segments.length >= 2 && ["embed", "shorts", "live", "v"].includes(segments[0])) {
    id = segments[1];
  }
  if (!id) return null;
  return /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
}
function extractFacebookVideoId(parsed) {
  const watchV = parsed.searchParams.get("v");
  if (watchV && /^\d{5,25}$/.test(watchV)) return watchV;
  const segments = parsed.pathname.split("/").filter(Boolean);
  const videosIdx = segments.indexOf("videos");
  if (videosIdx !== -1 && segments[videosIdx + 1] && /^\d{5,25}$/.test(segments[videosIdx + 1])) {
    return segments[videosIdx + 1];
  }
  const reelIdx = segments.indexOf("reel");
  if (reelIdx !== -1 && segments[reelIdx + 1] && /^\d{5,25}$/.test(segments[reelIdx + 1])) {
    return segments[reelIdx + 1];
  }
  return null;
}
function extractTikTokVideoId(parsed) {
  const segments = parsed.pathname.split("/").filter(Boolean);
  const videoIdx = segments.indexOf("video");
  if (videoIdx !== -1 && segments[videoIdx + 1] && /^\d{8,25}$/.test(segments[videoIdx + 1])) {
    return segments[videoIdx + 1];
  }
  const embedIdx = segments.indexOf("v2");
  if (embedIdx !== -1 && segments[embedIdx + 1] && /^\d{8,25}$/.test(segments[embedIdx + 1])) {
    return segments[embedIdx + 1];
  }
  return null;
}
function parseMediaUrl(rawUrl, expectedPlatform) {
  const parsed = normalizeUrl(rawUrl);
  if (!parsed) return null;
  const platform = detectPlatform(parsed.toString());
  if (!platform) return null;
  if (expectedPlatform && platform !== expectedPlatform) return null;
  const canonicalUrl = parsed.toString();
  if (platform === "youtube") {
    const videoId2 = extractYouTubeId(parsed);
    const embedUrl2 = videoId2 ? `https://www.youtube-nocookie.com/embed/${videoId2}?rel=0&modestbranding=1` : null;
    return {
      platform,
      videoId: videoId2,
      canonicalUrl: videoId2 ? `https://www.youtube.com/watch?v=${videoId2}` : canonicalUrl,
      embedUrl: embedUrl2,
      supportsInlineEmbed: Boolean(embedUrl2)
    };
  }
  if (platform === "facebook") {
    const videoId2 = extractFacebookVideoId(parsed);
    const embedUrl2 = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(canonicalUrl)}&show_text=false&width=560`;
    return {
      platform,
      videoId: videoId2,
      canonicalUrl,
      embedUrl: embedUrl2,
      supportsInlineEmbed: true
    };
  }
  const videoId = extractTikTokVideoId(parsed);
  const embedUrl = videoId ? `https://www.tiktok.com/embed/v2/${videoId}` : null;
  return {
    platform,
    videoId,
    canonicalUrl,
    embedUrl,
    supportsInlineEmbed: Boolean(embedUrl)
  };
}
function sanitizeFileName(title, ext) {
  const base = title.replace(/[^a-zA-Z0-9._ -]/g, "").trim().replace(/\s+/g, "_").slice(0, 64);
  const cleanExt = ext.replace(/[^a-zA-Z0-9]/g, "").toLowerCase() || "mp4";
  return `${base || "av_downloader_media"}.${cleanExt}`;
}
function shellSingleQuote(value) {
  return `'${value.replace(/'/g, "'\\''")}'`;
}
function buildDownloadCommand(platform, url, format, qualityId) {
  const quotedUrl = shellSingleQuote(url.trim());
  const outputTemplate = shellSingleQuote(`%(title)s [${platform}-${qualityId}].%(ext)s`);
  if (format === "mp3") {
    const bitrate = qualityId.replace(/[^0-9]/g, "") || "320";
    return `yt-dlp -x --audio-format mp3 --audio-quality ${bitrate}K -o ${outputTemplate} ${quotedUrl}`;
  }
  if (format === "wav") {
    const sampleRate = qualityId.startsWith("44") ? "44100" : "48000";
    return `yt-dlp -x --audio-format wav --postprocessor-args "ffmpeg:-ar ${sampleRate}" -o ${outputTemplate} ${quotedUrl}`;
  }
  const height = qualityId.replace(/[^0-9]/g, "") || "1080";
  return `yt-dlp -f "bestvideo[height<=${height}]+bestaudio/best[height<=${height}]/best" --merge-output-format mp4 -o ${outputTemplate} ${quotedUrl}`;
}

// src/utils/ratings.ts
function validateRatingStars(stars) {
  if (typeof stars !== "number" || !Number.isInteger(stars)) return null;
  if (stars < 1 || stars > 5) return null;
  return stars;
}
function computeRatingStats(entries, currentUsername) {
  const distribution = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0
  };
  let sum = 0;
  let validCount = 0;
  for (const entry of entries) {
    const stars = validateRatingStars(entry.stars);
    if (stars === null) continue;
    sum += stars;
    validCount += 1;
    distribution[stars] += 1;
  }
  const average = validCount > 0 ? Number((sum / validCount).toFixed(1)) : 0;
  const sorted = [...entries].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  const userRating = currentUsername ? sorted.find((e) => e.username.toLowerCase() === currentUsername.toLowerCase()) ?? null : null;
  return {
    average,
    total: validCount,
    distribution,
    entries: sorted,
    userRating
  };
}

// server-webauthn.ts
import crypto from "crypto";
function decodeBase64Url(input) {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padding = (4 - normalized.length % 4) % 4;
  return Buffer.from(normalized + "=".repeat(padding), "base64");
}
function parseClientData(clientDataB64) {
  try {
    const raw = decodeBase64Url(clientDataB64);
    const parsed = JSON.parse(raw.toString("utf8"));
    if (!parsed || typeof parsed !== "object") return null;
    return {
      type: typeof parsed.type === "string" ? parsed.type : void 0,
      challenge: typeof parsed.challenge === "string" ? parsed.challenge : void 0,
      origin: typeof parsed.origin === "string" ? parsed.origin : void 0,
      raw
    };
  } catch {
    return null;
  }
}
function isOriginAllowed(origin, expectedHost) {
  if (!origin || !expectedHost) return false;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const originHost = parsed.host.toLowerCase();
    const expected = expectedHost.toLowerCase();
    return originHost === expected || parsed.hostname.toLowerCase() === expected.split(":")[0];
  } catch {
    return false;
  }
}
function verifyAuthenticatorData(authData, expectedRpId) {
  if (authData.length < 37) {
    return { ok: false, error: "Authenticator response was incomplete." };
  }
  const rpIdHash = authData.subarray(0, 32);
  const expectedHash = crypto.createHash("sha256").update(expectedRpId.toLowerCase()).digest();
  if (!crypto.timingSafeEqual(rpIdHash, expectedHash)) {
    return { ok: false, error: "Fingerprint response does not match this app domain." };
  }
  const flags = authData[32];
  const userPresent = (flags & 1) !== 0;
  const userVerified = (flags & 4) !== 0;
  if (!userPresent || !userVerified) {
    return { ok: false, error: "Biometric fingerprint verification was not confirmed." };
  }
  const counter = authData.readUInt32BE(33);
  return { ok: true, counter };
}
function verifyPasskeySignature(publicKeySpkiB64, authenticatorData, clientDataRaw, signature) {
  try {
    const spkiDer = decodeBase64Url(publicKeySpkiB64);
    const keyObject = crypto.createPublicKey({
      key: spkiDer,
      format: "der",
      type: "spki"
    });
    const clientDataHash = crypto.createHash("sha256").update(clientDataRaw).digest();
    const signedData = Buffer.concat([authenticatorData, clientDataHash]);
    return crypto.verify("sha256", signedData, keyObject, signature);
  } catch {
    return false;
  }
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var PORT = Number(process.env.PORT) || 3e3;
var IS_PROD = process.env.NODE_ENV === "production";
var DEFAULT_USERNAME = "Avoxx23";
var DEFAULT_SALT = "avoxx-studio-v1";
var DEFAULT_PASSWORD_HASH = "3ba4202215b6d78b31d2c971f13af67349ebe170968555e1fe3fc9be240e7c45";
var CONFIGURED_USERNAME = (process.env.AV_USERNAME || "").trim() || DEFAULT_USERNAME;
var CONFIGURED_PASSWORD_ENV = process.env.AV_PASSWORD || "";
function verifyCredentials(username, password) {
  const expectedUserBuf = Buffer.from(CONFIGURED_USERNAME, "utf8");
  const providedUserBuf = Buffer.from(username.trim(), "utf8");
  const userMatches = expectedUserBuf.length === providedUserBuf.length && crypto2.timingSafeEqual(expectedUserBuf, providedUserBuf);
  if (CONFIGURED_PASSWORD_ENV.length > 0) {
    const salt = crypto2.randomBytes(16).toString("hex");
    const expectedHash2 = crypto2.scryptSync(CONFIGURED_PASSWORD_ENV, salt, 32);
    const providedHash2 = crypto2.scryptSync(password, salt, 32);
    return userMatches && crypto2.timingSafeEqual(expectedHash2, providedHash2);
  }
  const providedHash = crypto2.scryptSync(password, DEFAULT_SALT, 32);
  const expectedHash = Buffer.from(DEFAULT_PASSWORD_HASH, "hex");
  return userMatches && expectedHash.length === providedHash.length && crypto2.timingSafeEqual(expectedHash, providedHash);
}
var SESSION_TTL_MS = 12 * 60 * 60 * 1e3;
var sessions = /* @__PURE__ */ new Map();
function issueSession(username) {
  const token = crypto2.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + SESSION_TTL_MS;
  sessions.set(token, { username, expiresAt });
  return { token, username, expiresAt };
}
function getAuthenticatedUser(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  if (!token) return null;
  const entry = sessions.get(token);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    sessions.delete(token);
    return null;
  }
  return entry.username;
}
function requireAuth(req, res, next) {
  const user = getAuthenticatedUser(req);
  if (!user) {
    res.status(401).json({ error: "Authentication required. Please sign in to AV DOWNLOADER." });
    return;
  }
  next();
}
var loginAttempts = /* @__PURE__ */ new Map();
var LOGIN_WINDOW_MS = 6e4;
var MAX_LOGIN_ATTEMPTS = 15;
function checkLoginThrottle(ip) {
  const now = Date.now();
  const record = loginAttempts.get(ip);
  if (!record || record.resetAt < now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return true;
  }
  if (record.count >= MAX_LOGIN_ATTEMPTS) return false;
  record.count += 1;
  return true;
}
var UPLOAD_ROOT = path.resolve(os.tmpdir(), "av-downloader-media");
fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
var RATINGS_DIR = path.resolve(__dirname, "data");
var RATINGS_FILE = path.resolve(RATINGS_DIR, "ratings.json");
function readRatings() {
  try {
    if (!fs.existsSync(RATINGS_FILE)) return [];
    const raw = fs.readFileSync(RATINGS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry) => Boolean(entry) && typeof entry.id === "string" && typeof entry.username === "string" && validateRatingStars(entry.stars) !== null && typeof entry.comment === "string" && typeof entry.updatedAt === "string"
    );
  } catch {
    return [];
  }
}
function writeRatings(entries) {
  try {
    if (!RATINGS_FILE.startsWith(RATINGS_DIR + path.sep)) return;
    fs.mkdirSync(RATINGS_DIR, { recursive: true });
    fs.writeFileSync(RATINGS_FILE, JSON.stringify(entries, null, 2), "utf8");
  } catch {
  }
}
var YT_LYRICS_FILE = path.resolve(RATINGS_DIR, "youtube-lyrics.json");
function readYouTubeLyrics() {
  try {
    if (!fs.existsSync(YT_LYRICS_FILE)) return {};
    const raw = fs.readFileSync(YT_LYRICS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
function writeYouTubeLyrics(map) {
  try {
    if (!YT_LYRICS_FILE.startsWith(RATINGS_DIR + path.sep)) return;
    fs.mkdirSync(RATINGS_DIR, { recursive: true });
    fs.writeFileSync(YT_LYRICS_FILE, JSON.stringify(map, null, 2), "utf8");
  } catch {
  }
}
var PASSKEYS_FILE = path.resolve(RATINGS_DIR, "passkeys.json");
var CHALLENGE_TTL_MS = 5 * 60 * 1e3;
var webauthnChallenges = /* @__PURE__ */ new Map();
function readPasskeys() {
  try {
    if (!fs.existsSync(PASSKEYS_FILE)) return [];
    const raw = fs.readFileSync(PASSKEYS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) => Boolean(item) && typeof item.id === "string" && typeof item.username === "string" && typeof item.publicKeySpki === "string" && typeof item.alg === "number" && typeof item.counter === "number" && typeof item.label === "string" && typeof item.createdAt === "string"
    );
  } catch {
    return [];
  }
}
function writePasskeys(entries) {
  try {
    if (!PASSKEYS_FILE.startsWith(RATINGS_DIR + path.sep)) return;
    fs.mkdirSync(RATINGS_DIR, { recursive: true });
    fs.writeFileSync(PASSKEYS_FILE, JSON.stringify(entries, null, 2), "utf8");
  } catch {
  }
}
function getRequestHost(req) {
  const forwarded = req.headers["x-forwarded-host"];
  const hostHeader = Array.isArray(forwarded) ? forwarded[0] : forwarded || req.headers.host || "localhost";
  return String(hostHeader).split(",")[0].trim();
}
function getRequestRpId(req) {
  return getRequestHost(req).split(":")[0].toLowerCase();
}
var ALLOWED_EXTENSIONS = /* @__PURE__ */ new Set([
  ".mp4",
  ".mov",
  ".mkv",
  ".webm",
  ".avi",
  ".mp3",
  ".wav",
  ".m4a",
  ".aac",
  ".flac",
  ".ogg"
]);
var upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_ROOT),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : ".bin";
      cb(null, `in-${crypto2.randomBytes(12).toString("hex")}${safeExt}`);
    }
  }),
  limits: {
    fileSize: 80 * 1024 * 1024
    // 80 MB safe limit
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error("Unsupported file format. Upload MP4, MOV, MKV, WebM, AVI, MP3, WAV, M4A, AAC, FLAC, or OGG."));
      return;
    }
    cb(null, true);
  }
});
function safeUnlink(targetPath) {
  if (!targetPath) return;
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(UPLOAD_ROOT + path.sep)) return;
  fs.unlink(resolved, () => {
  });
}
async function fetchJsonWithTimeout(url, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "AV-Downloader/1.0",
        Accept: "application/json"
      }
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data && typeof data === "object" ? data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
async function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", true);
  app.use(express.json({ limit: "1mb" }));
  app.post("/api/auth/login", (req, res) => {
    const clientIp = req.ip || "unknown";
    if (!checkLoginThrottle(clientIp)) {
      res.status(429).json({ error: "Too many sign-in attempts. Please wait a minute and try again." });
      return;
    }
    const username = typeof req.body?.username === "string" ? req.body.username : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!username.trim() || !password) {
      res.status(400).json({ error: "Enter both your username and password." });
      return;
    }
    if (!verifyCredentials(username, password)) {
      res.status(401).json({ error: "Invalid username or password. Contact Avoxx for access." });
      return;
    }
    const session = issueSession(CONFIGURED_USERNAME);
    res.json({
      token: session.token,
      user: { username: session.username, role: "Member" },
      expiresAt: session.expiresAt
    });
  });
  app.post("/api/auth/logout", (req, res) => {
    const header = req.headers.authorization;
    if (header && header.startsWith("Bearer ")) {
      const token = header.slice("Bearer ".length).trim();
      sessions.delete(token);
    }
    res.json({ ok: true });
  });
  app.get("/api/auth/session", (req, res) => {
    const username = getAuthenticatedUser(req);
    if (!username) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true, user: { username, role: "Member" } });
  });
  app.post("/api/auth/forgot-password", (req, res) => {
    const clientIp = req.ip || "unknown";
    if (!checkLoginThrottle(clientIp)) {
      res.status(429).json({ error: "Too many requests. Please wait a minute and try again." });
      return;
    }
    const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
    if (!username) {
      res.status(400).json({ error: "Enter your username so Avoxx can verify your account." });
      return;
    }
    res.json({
      ok: true,
      message: "Password recovery request prepared. Please message Developer Avoxx on Telegram with your username to receive a reset."
    });
  });
  app.get("/api/auth/webauthn/status", (_req, res) => {
    const passkeys = readPasskeys();
    res.json({ configuredCount: passkeys.length });
  });
  app.get("/api/auth/webauthn/credentials", requireAuth, (req, res) => {
    const username = getAuthenticatedUser(req);
    const list = readPasskeys().filter((item) => item.username === username).map(({ id, label, createdAt }) => ({ id, label, createdAt }));
    res.json({ credentials: list });
  });
  app.delete("/api/auth/webauthn/credentials/:id", requireAuth, (req, res) => {
    const username = getAuthenticatedUser(req);
    const id = typeof req.params.id === "string" ? req.params.id : "";
    const existing = readPasskeys();
    const filtered = existing.filter((item) => !(item.id === id && item.username === username));
    if (filtered.length === existing.length) {
      res.status(404).json({ error: "Fingerprint credential not found." });
      return;
    }
    writePasskeys(filtered);
    res.json({ ok: true });
  });
  app.post("/api/auth/webauthn/register/options", requireAuth, (req, res) => {
    const username = getAuthenticatedUser(req);
    if (!username) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const rpId = getRequestRpId(req);
    const challenge = crypto2.randomBytes(32).toString("base64url");
    const challengeId = crypto2.randomBytes(16).toString("hex");
    webauthnChallenges.set(challengeId, {
      challenge,
      purpose: "register",
      username,
      rpId,
      expiresAt: Date.now() + CHALLENGE_TTL_MS
    });
    const excludeIds = readPasskeys().filter((item) => item.username === username).map((item) => item.id);
    const userId = crypto2.createHash("sha256").update(username).digest("base64url");
    res.json({
      challengeId,
      challenge,
      rpId,
      rpName: "AV DOWNLOADER",
      userId,
      username,
      excludeIds
    });
  });
  app.post("/api/auth/webauthn/register/verify", requireAuth, (req, res) => {
    const username = getAuthenticatedUser(req);
    if (!username) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const challengeId = typeof req.body?.challengeId === "string" ? req.body.challengeId : "";
    const credentialId = typeof req.body?.credentialId === "string" ? req.body.credentialId.trim() : "";
    const clientDataJSON = typeof req.body?.clientDataJSON === "string" ? req.body.clientDataJSON : "";
    const publicKeySpki = typeof req.body?.publicKeySpki === "string" ? req.body.publicKeySpki : "";
    const alg = typeof req.body?.alg === "number" ? req.body.alg : -7;
    const rawLabel = typeof req.body?.label === "string" ? req.body.label.trim() : "";
    const label = rawLabel.slice(0, 48) || "My Device Fingerprint";
    const pending = webauthnChallenges.get(challengeId);
    webauthnChallenges.delete(challengeId);
    if (!pending || pending.purpose !== "register" || pending.username !== username || pending.expiresAt < Date.now()) {
      res.status(400).json({ error: "Fingerprint setup session expired. Please try again." });
      return;
    }
    if (!credentialId || credentialId.length > 512 || !publicKeySpki) {
      res.status(400).json({ error: "Your browser did not provide a valid fingerprint public key." });
      return;
    }
    const clientData = parseClientData(clientDataJSON);
    if (!clientData || clientData.type !== "webauthn.create" || clientData.challenge !== pending.challenge || !isOriginAllowed(clientData.origin, getRequestHost(req))) {
      res.status(400).json({ error: "Fingerprint registration could not be verified for this origin." });
      return;
    }
    try {
      const der = decodeBase64Url(publicKeySpki);
      crypto2.createPublicKey({ key: der, format: "der", type: "spki" });
    } catch {
      res.status(400).json({ error: "Unsupported fingerprint key format from this browser." });
      return;
    }
    const existing = readPasskeys().filter((item) => item.id !== credentialId);
    const entry = {
      id: credentialId,
      username,
      publicKeySpki,
      alg,
      counter: 0,
      label,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    existing.push(entry);
    writePasskeys(existing.slice(-20));
    res.json({ ok: true, credential: { id: entry.id, label: entry.label, createdAt: entry.createdAt } });
  });
  app.post("/api/auth/webauthn/login/options", (req, res) => {
    const clientIp = req.ip || "unknown";
    if (!checkLoginThrottle(clientIp)) {
      res.status(429).json({ error: "Too many attempts. Please wait a minute and try again." });
      return;
    }
    const passkeys = readPasskeys();
    if (passkeys.length === 0) {
      res.status(404).json({
        error: "No fingerprint is registered yet. Sign in with your username & password first, then click the Fingerprint icon to enable it."
      });
      return;
    }
    const rpId = getRequestRpId(req);
    const challenge = crypto2.randomBytes(32).toString("base64url");
    const challengeId = crypto2.randomBytes(16).toString("hex");
    webauthnChallenges.set(challengeId, {
      challenge,
      purpose: "login",
      rpId,
      expiresAt: Date.now() + CHALLENGE_TTL_MS
    });
    res.json({
      challengeId,
      challenge,
      rpId,
      allowCredentialIds: passkeys.map((item) => item.id)
    });
  });
  app.post("/api/auth/webauthn/login/verify", (req, res) => {
    const clientIp = req.ip || "unknown";
    if (!checkLoginThrottle(clientIp)) {
      res.status(429).json({ error: "Too many attempts. Please wait a minute and try again." });
      return;
    }
    const challengeId = typeof req.body?.challengeId === "string" ? req.body.challengeId : "";
    const credentialId = typeof req.body?.credentialId === "string" ? req.body.credentialId : "";
    const clientDataJSON = typeof req.body?.clientDataJSON === "string" ? req.body.clientDataJSON : "";
    const authenticatorDataB64 = typeof req.body?.authenticatorData === "string" ? req.body.authenticatorData : "";
    const signatureB64 = typeof req.body?.signature === "string" ? req.body.signature : "";
    const pending = webauthnChallenges.get(challengeId);
    webauthnChallenges.delete(challengeId);
    if (!pending || pending.purpose !== "login" || pending.expiresAt < Date.now()) {
      res.status(400).json({ error: "Fingerprint challenge expired. Tap Sign in with Fingerprint again." });
      return;
    }
    const passkeys = readPasskeys();
    const record = passkeys.find((item) => item.id === credentialId);
    if (!record) {
      res.status(401).json({ error: "Fingerprint is not recognized. Sign in with your password instead." });
      return;
    }
    const clientData = parseClientData(clientDataJSON);
    if (!clientData || clientData.type !== "webauthn.get" || clientData.challenge !== pending.challenge || !isOriginAllowed(clientData.origin, getRequestHost(req))) {
      res.status(401).json({ error: "Fingerprint verification failed origin or challenge validation." });
      return;
    }
    const authData = decodeBase64Url(authenticatorDataB64);
    const authCheck = verifyAuthenticatorData(authData, pending.rpId);
    if (!authCheck.ok) {
      res.status(401).json({ error: authCheck.error });
      return;
    }
    if (authCheck.counter > 0 && record.counter > 0 && authCheck.counter <= record.counter) {
      res.status(401).json({ error: "Fingerprint counter check failed. Sign in with your password." });
      return;
    }
    const signature = decodeBase64Url(signatureB64);
    if (!verifyPasskeySignature(record.publicKeySpki, authData, clientData.raw, signature)) {
      res.status(401).json({ error: "Fingerprint cryptographic signature was invalid." });
      return;
    }
    if (authCheck.counter > record.counter) {
      record.counter = authCheck.counter;
      writePasskeys(passkeys);
    }
    const session = issueSession(record.username);
    res.json({
      token: session.token,
      user: { username: session.username, role: "Member" },
      expiresAt: session.expiresAt
    });
  });
  app.get("/api/ratings", requireAuth, (req, res) => {
    const user = getAuthenticatedUser(req) || void 0;
    const entries = readRatings();
    res.json(computeRatingStats(entries, user));
  });
  app.post("/api/ratings", requireAuth, (req, res) => {
    const username = getAuthenticatedUser(req);
    if (!username) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const stars = validateRatingStars(req.body?.stars);
    if (stars === null) {
      res.status(400).json({ error: "Please select a star rating from 1 to 5." });
      return;
    }
    const rawComment = typeof req.body?.comment === "string" ? req.body.comment : "";
    const comment = rawComment.trim().slice(0, 280);
    const displayName = typeof req.body?.displayName === "string" && req.body.displayName.trim() ? req.body.displayName.trim().slice(0, 40) : username;
    const existing = readRatings();
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const idx = existing.findIndex(
      (entry) => entry.username.toLowerCase() === username.toLowerCase()
    );
    if (idx >= 0) {
      existing[idx] = {
        ...existing[idx],
        stars,
        comment,
        updatedAt: now
      };
    } else {
      existing.push({
        id: crypto2.randomBytes(8).toString("hex"),
        username: displayName,
        stars,
        comment,
        updatedAt: now
      });
    }
    const bounded = existing.slice(-200);
    writeRatings(bounded);
    res.json(computeRatingStats(bounded, displayName));
  });
  app.get("/api/lyrics/youtube", requireAuth, (_req, res) => {
    const store = readYouTubeLyrics();
    const list = Object.values(store).sort(
      (a, b) => b.updatedAt.localeCompare(a.updatedAt)
    );
    res.json({ lyrics: list });
  });
  app.get("/api/lyrics/youtube/:videoId", requireAuth, (req, res) => {
    const rawId = typeof req.params.videoId === "string" ? req.params.videoId.trim() : "";
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(rawId)) {
      res.status(400).json({ error: "Invalid YouTube video ID." });
      return;
    }
    const store = readYouTubeLyrics();
    res.json({ lyric: store[rawId] || null });
  });
  app.post("/api/lyrics/youtube", requireAuth, (req, res) => {
    const username = getAuthenticatedUser(req);
    if (!username) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    const rawUrlOrId = typeof req.body?.videoId === "string" ? req.body.videoId.trim() : "";
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(rawUrlOrId)) {
      res.status(400).json({ error: "Load a valid YouTube song first." });
      return;
    }
    const title = (typeof req.body?.title === "string" ? req.body.title.trim() : "").slice(0, 120) || "YouTube Music Track";
    const artist = (typeof req.body?.artist === "string" ? req.body.artist.trim() : "").slice(0, 80) || "YouTube Artist";
    const lyrics = (typeof req.body?.lyrics === "string" ? req.body.lyrics.trim() : "").slice(0, 12e3);
    if (!lyrics) {
      res.status(400).json({ error: "Enter lyrics text before sending." });
      return;
    }
    const store = readYouTubeLyrics();
    const record = {
      videoId: rawUrlOrId,
      title,
      artist,
      lyrics,
      submittedBy: username,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    store[rawUrlOrId] = record;
    writeYouTubeLyrics(store);
    res.json({ ok: true, lyric: record });
  });
  app.post("/api/media/inspect", requireAuth, async (req, res) => {
    const rawUrl = typeof req.body?.url === "string" ? req.body.url : "";
    const expectedPlatform = req.body?.platform === "youtube" || req.body?.platform === "facebook" || req.body?.platform === "tiktok" ? req.body.platform : void 0;
    const parsed = parseMediaUrl(rawUrl, expectedPlatform);
    if (!parsed) {
      res.status(400).json({
        error: expectedPlatform ? `Please enter a valid ${expectedPlatform.toUpperCase()} video link.` : "Please enter a valid YouTube, Facebook, or TikTok video URL."
      });
      return;
    }
    let title = parsed.platform === "youtube" ? "YouTube Video Stream" : parsed.platform === "facebook" ? "Facebook Video Clip" : "TikTok Video Reel";
    let author = parsed.platform === "youtube" ? "YouTube Creator" : parsed.platform === "facebook" ? "Facebook Page" : "TikTok Creator";
    let thumbnailUrl = "";
    let source = "fallback";
    if (parsed.platform === "youtube") {
      const oembed = await fetchJsonWithTimeout(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(parsed.canonicalUrl)}&format=json`
      );
      if (oembed) {
        if (typeof oembed.title === "string" && oembed.title.trim()) title = oembed.title.trim();
        if (typeof oembed.author_name === "string" && oembed.author_name.trim()) author = oembed.author_name.trim();
        if (typeof oembed.thumbnail_url === "string" && oembed.thumbnail_url.startsWith("https://")) {
          thumbnailUrl = oembed.thumbnail_url;
        }
        source = "oembed";
      } else if (parsed.videoId) {
        thumbnailUrl = `https://i.ytimg.com/vi/${parsed.videoId}/hqdefault.jpg`;
      }
    } else if (parsed.platform === "tiktok") {
      const oembed = await fetchJsonWithTimeout(
        `https://www.tiktok.com/oembed?url=${encodeURIComponent(parsed.canonicalUrl)}`
      );
      if (oembed) {
        if (typeof oembed.title === "string" && oembed.title.trim()) title = oembed.title.trim();
        if (typeof oembed.author_name === "string" && oembed.author_name.trim()) author = oembed.author_name.trim();
        if (typeof oembed.thumbnail_url === "string" && oembed.thumbnail_url.startsWith("https://")) {
          thumbnailUrl = oembed.thumbnail_url;
        }
        source = "oembed";
      }
    }
    res.json({
      platform: parsed.platform,
      videoId: parsed.videoId,
      url: parsed.canonicalUrl,
      embedUrl: parsed.embedUrl,
      title,
      author,
      thumbnailUrl,
      durationSec: parsed.platform === "tiktok" ? 45 : parsed.platform === "facebook" ? 120 : 210,
      source
    });
  });
  app.post("/api/media/download-script", requireAuth, (req, res) => {
    const rawUrl = typeof req.body?.url === "string" ? req.body.url : "";
    const format = req.body?.format === "mp3" || req.body?.format === "wav" ? req.body.format : "mp4";
    const qualityId = typeof req.body?.qualityId === "string" && /^[a-z0-9-]+$/i.test(req.body.qualityId) ? req.body.qualityId : format === "mp4" ? "1080p" : format === "mp3" ? "320k" : "48khz-16";
    const title = typeof req.body?.title === "string" ? req.body.title : "av_downloader_media";
    const parsed = parseMediaUrl(rawUrl);
    if (!parsed) {
      res.status(400).json({ error: "Invalid media URL." });
      return;
    }
    const command = buildDownloadCommand(parsed.platform, parsed.canonicalUrl, format, qualityId);
    const filename = sanitizeFileName(`${title}_${qualityId}`, "txt");
    const content = [
      "AV DOWNLOADER \u2014 Download Helper (By Avoxx)",
      "Contact: https://t.me/avoxx23",
      "----------------------------------------",
      `Platform : ${parsed.platform.toUpperCase()}`,
      `Title    : ${title}`,
      `URL      : ${parsed.canonicalUrl}`,
      `Format   : ${format.toUpperCase()}`,
      `Quality  : ${qualityId}`,
      "",
      "Run this command in your terminal (requires yt-dlp & ffmpeg):",
      "",
      command,
      ""
    ].join("\n");
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.send(content);
  });
  app.post("/api/media/convert", requireAuth, (req, res) => {
    upload.single("file")(req, res, (uploadErr) => {
      if (uploadErr) {
        const message = uploadErr instanceof Error ? uploadErr.message : "File upload failed.";
        res.status(400).json({ error: message });
        return;
      }
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: "Please select a video or audio file to convert." });
        return;
      }
      const inputPath = path.resolve(file.path);
      if (!inputPath.startsWith(UPLOAD_ROOT + path.sep)) {
        safeUnlink(inputPath);
        res.status(400).json({ error: "Invalid upload path." });
        return;
      }
      const format = req.body?.format === "mp3" || req.body?.format === "wav" ? req.body.format : "mp4";
      const qualityId = typeof req.body?.qualityId === "string" ? req.body.qualityId : "";
      const outName = `out-${crypto2.randomBytes(12).toString("hex")}.${format}`;
      const outputPath = path.resolve(UPLOAD_ROOT, outName);
      if (!outputPath.startsWith(UPLOAD_ROOT + path.sep)) {
        safeUnlink(inputPath);
        res.status(400).json({ error: "Invalid output path." });
        return;
      }
      const args = ["-y", "-i", inputPath];
      if (format === "mp3") {
        const bitrateMap = {
          "320k": "320k",
          "256k": "256k",
          "192k": "192k",
          "128k": "128k"
        };
        args.push("-vn", "-acodec", "libmp3lame", "-b:a", bitrateMap[qualityId] || "192k", outputPath);
      } else if (format === "wav") {
        const sampleRate = qualityId.startsWith("44") ? "44100" : "48000";
        const codec = qualityId.includes("24") ? "pcm_s24le" : "pcm_s16le";
        args.push("-vn", "-acodec", codec, "-ar", sampleRate, outputPath);
      } else {
        const scaleMap = {
          "2160p": "scale=-2:min(2160\\,ih)",
          "1080p": "scale=-2:min(1080\\,ih)",
          "720p": "scale=-2:min(720\\,ih)",
          "480p": "scale=-2:min(480\\,ih)",
          "360p": "scale=-2:min(360\\,ih)"
        };
        args.push(
          "-vf",
          scaleMap[qualityId] || "scale=-2:min(720\\,ih)",
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-crf",
          "23",
          "-c:a",
          "aac",
          "-b:a",
          "128k",
          "-movflags",
          "+faststart",
          outputPath
        );
      }
      execFile("ffmpeg", args, { timeout: 9e4 }, (err) => {
        if (err || !fs.existsSync(outputPath)) {
          safeUnlink(inputPath);
          safeUnlink(outputPath);
          res.status(500).json({
            error: "Conversion failed. Verify the uploaded file is a valid audio or video file."
          });
          return;
        }
        const originalBase = path.basename(file.originalname, path.extname(file.originalname));
        const downloadName = sanitizeFileName(`${originalBase}_${qualityId || format}`, format);
        const contentType = format === "mp3" ? "audio/mpeg" : format === "wav" ? "audio/wav" : "video/mp4";
        res.setHeader("Content-Type", contentType);
        res.setHeader("Content-Disposition", `attachment; filename="${downloadName}"`);
        res.sendFile(outputPath, () => {
          safeUnlink(inputPath);
          safeUnlink(outputPath);
        });
      });
    });
  });
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });
  if (IS_PROD) {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AV DOWNLOADER server listening on http://localhost:${PORT}`);
  });
}
createApp().catch((err) => {
  console.error("Failed to start AV DOWNLOADER server:", err);
  process.exit(1);
});
