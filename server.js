/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import compression from "compression";
import helmet from "helmet";
import { createServer as createViteServer } from "vite";
import { 
  db, 
  seedDatabase, 
  hashPassword, 
  verifyPassword, 
  signToken, 
  verifyToken,
  ensureSchema,
  getDbMode
} from "./backend/src/server/mysql-db.js";
import { sendVerificationEmail } from "./backend/services/emailService.js";
import multer from "multer";
import dotenv from "dotenv";
import { fileURLToPath } from "url";

// Load environment variables from root or backend/.env
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(__dirname, 'backend', '.env') });

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize DB schema (MySQL when available)
await ensureSchema();

// Seed DB in non-production (or fallback JSON)
if (process.env.NODE_ENV !== "production") {
  seedDatabase();
}


// Security & Utility Middlewares
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));

// Ensure upload folder exists and serve statically
const UPLOADS_DIR = path.join(process.cwd(), "data", "uploads");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
app.use("/uploads", express.static(UPLOADS_DIR, { maxAge: 0 }));

// Enable compression for responses (gzip/brotli via upstream when available)
app.use(compression());

// Security headers via helmet
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: false,
}));

// CORS configuration - restrict in production
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000').split(',').map(s => s.trim());
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  } else if (!origin) {
    res.setHeader("Access-Control-Allow-Origin", allowedOrigins[0]);
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});


// Language Detection & Systemic i18n Translation Dictionary
const serverTranslations = {
  en: {
    "rate_limit": "Too many requests. Please try again in a minute.",
    "auth_required": "Access denied. Authentication token required.",
    "invalid_token": "Invalid or expired session token.",
    "admin_required": "Access denied. Administrative rights required.",
    "register_fields": "Name, email and password are required.",
    "email_exists": "An account with this email address already exists.",
    "login_fields": "Email and password are required.",
    "invalid_creds": "Invalid email or password.",
    "profile_not_found": "User profile not found.",
    "email_required": "Email is required.",
    "forgot_dispatched": "If that email is registered, password instructions have been dispatched.",
    "forgot_dispatched_demo": "If that email is registered, password instructions have been dispatched. (Check logs/inbox for demo resetting link)",
    "ministry_not_found": "Ministry not found.",
    "sermon_not_found": "Sermon not found.",
    "event_not_found": "Target event not found.",
    "event_already_registered": "You possess an active reservation for this event!",
    "event_reg_success": "Registered Successfully",
    "event_reg_message": "You are booked for \"{name}\" on {date}.",
    "blog_not_found": "Article not found.",
    "prayer_blank": "Prayer request details cannot be blank.",
    "prayer_not_found": "Request not found",
    "story_required": "Story is required",
    "valid_amount": "Valid amount required",
    "donation_received": "Donation Received",
    "donation_message": "Thank you for your generous gift of ${amount} to the {purpose}.",
    "pick_ministry": "Please pick a ministry structure.",
    "ministry_already_joined": "You have already applied/registered for this ministry.",
    "app_received": "Application Received",
    "app_message": "Thank you for registering to volunteer for {name}. An administrator will reach out soon.",
    "app_message_default": "Thank you for registering to volunteer for our teams. An administrator will reach out soon.",
    "media_not_found": "Media item not found.",
    "media_fields_required": "Title, type (image or video), and url are required.",
    "no_base64": "No base64 data provided.",
    "malformed_base64": "Malformed base64 file data.",
    "file_too_large": "File exceeds 30MB size limit.",
    "email_sent": "If that email is registered, a verification link has been sent.",
    "invalid_or_expired": "Invalid or expired verification token.",
    "avatar_required": "Please upload a profile avatar before continuing.",
    "avatar_invalid_type": "Only JPG, PNG, and WEBP images are allowed.",
    "avatar_too_large": "Avatar must be under 5MB.",
    "avatar_uploaded": "Avatar uploaded successfully.",
    "already_verified": "Account is already verified.",
    "login_success": "Login successful. Your account has been verified."
  },
  fr: {
    "rate_limit": "Trop de requêtes. Veuillez réessayer dans une minute.",
    "auth_required": "Accès refusé. Jeton d'authentification requis.",
    "invalid_token": "Session invalide ou expirée.",
    "admin_required": "Accès refusé. Droits administratifs requis.",
    "register_fields": "Le nom, l'e-mail et le mot de passe sont requis.",
    "email_exists": "Un compte avec cette adresse e-mail existe déjà.",
    "login_fields": "L'e-mail et le mot de passe sont requis.",
    "invalid_creds": "E-mail ou mot de passe invalide.",
    "profile_not_found": "Profil utilisateur introuvable.",
    "email_required": "L'e-mail est requis.",
    "forgot_dispatched": "Si cet e-mail est enregistré, les instructions pour réinitialiser le mot de passe ont été envoyées.",
    "forgot_dispatched_demo": "Si cet e-mail est enregistré, les instructions pour réinitialiser le mot de passe ont été envoyées. (Check logs/inbox for demo resetting link)",
    "ministry_not_found": "Ministère introuvable.",
    "sermon_not_found": "Prédication introuvable.",
    "event_not_found": "Événement cible introuvable.",
    "event_already_registered": "Vous possédez déjà une réservation active pour cet événement !",
    "event_reg_success": "Inscription réussie",
    "event_reg_message": "Vous êtes inscrit pour \"{name}\" le {date}.",
    "blog_not_found": "Article introuvable.",
    "prayer_blank": "Les détails de la demande de prière ne peuvent pas être vides.",
    "prayer_not_found": "Demande introuvable",
    "story_required": "Le témoignage est requis",
    "valid_amount": "Montant valide requis",
    "donation_received": "Don reçu",
    "donation_message": "Merci pour votre don généreux de {amount}$ pour {purpose}.",
    "pick_ministry": "Veuillez choisir un ministère.",
    "ministry_already_joined": "Vous avez déjà postulé ou vous êtes déjà inscrit pour ce ministère.",
    "app_received": "Candidature reçue",
    "app_message": "Merci de vous être inscrit comme bénévole pour {name}. Un administrateur vous contactera bientôt.",
    "app_message_default": "Merci de vous être inscrit comme bénévole pour nos équipes. Un administrateur vous contactera bientôt.",
    "media_not_found": "Élément multimédia introuvable.",
    "media_fields_required": "Le titre, le type (image ou vidéo) et l'URL sont requis.",
    "no_base64": "Aucune donnée base64 fournie.",
    "malformed_base64": "Données de fichier base64 corrompues.",
    "file_too_large": "Le fichier dépasse la limite de taille de 30 Mo.",
    "email_sent": "Si cet e-mail est enregistré, un lien de vérification a été envoyé.",
    "invalid_or_expired": "Jeton de vérification invalide ou expiré.",
    "avatar_required": "Veuillez télécharger un avatar avant de continuer.",
    "avatar_invalid_type": "Seules les images JPG, PNG et WEBP sont autorisées.",
    "avatar_too_large": "L'avatar doit faire moins de 5 Mo.",
    "avatar_uploaded": "Avatar téléchargé avec succès.",
    "already_verified": "Le compte est déjà vérifié.",
    "login_success": "Connexion réussie. Votre compte a été vérifié."
  },
  rw: {
    "rate_limit": "Ibyosabwa ni byinshi cyane. Ongera ugerageze mu munota umwe.",
    "auth_required": "Ntabwo wemerewe kwinjira. Token irakenewe.",
    "invalid_token": "Token yakoreshejwe ntabwo ari yo cyangwa yarangiye agaciro.",
    "admin_required": "Ntabwo wemerewe kwinjira. Uburenganzira bw'ubuyobozi burakenewe.",
    "register_fields": "Izina, imeri n'ijambo ry'ibanga birakenewe.",
    "email_exists": "Iyi meri isanzwe ifite indi konti muri iyi sisitemu.",
    "login_fields": "Imeri n'ijambo ry'ibanga birakenewe.",
    "invalid_creds": "Imeri cyangwa ijambo ry'ibanga ntabwo ari ryo.",
    "profile_not_found": "Konti y'umukoresha ntabwo ibonetse.",
    "email_required": "Imeri irakenewe.",
    "forgot_dispatched": "Niba iyo meri yanditse, amabwiriza yo guhindura ijambo ry'ibanga yoherejwe.",
    "forgot_dispatched_demo": "Niba iyo meri yanditse, amabwiriza yo guhindura ijambo ry'ibanga yoherejwe. (Reba logs/inbox kugira ngo ubone resetting link)",
    "ministry_not_found": "Itsinda ntiribonetse.",
    "sermon_not_found": "Inyigisho ntibonetse.",
    "event_not_found": "Igikorwa nticyaboneka.",
    "event_already_registered": "Ufite isano idahinduka n'iki gikorwa ubu!",
    "event_reg_success": "Byoherejwe neza",
    "event_reg_message": "Wabitswe neza kuri \"{name}\" ku itariki ya {date}.",
    "blog_not_found": "Inyandiko ntibonetse.",
    "prayer_blank": "Ibisobanuro byo gusaba isengesho ntibishobora kuba ntabyo.",
    "prayer_not_found": "Ubusabe ntibubonetse",
    "story_required": "Ubuhamya burakenewe cyane",
    "valid_amount": "Usubiremo umubare w'amafaranga ukwiye",
    "donation_received": "Ituro ryakiriwe",
    "donation_message": "Urakoze cyane ku bw'ituro ryawe rya ${amount} ryo gushyigikira {purpose}.",
    "pick_ministry": "Hitamo itsinda n'urubaho rukurikira.",
    "ministry_already_joined": "Usanzwe waranditswe muri iri tsinda.",
    "app_received": "Ubusabe bwakiriwe",
    "app_message": "Urakoze cyane kwiyandikisha nko gukorera bushake muri {name}. Ubuyobozi burakwandikira vuba.",
    "app_message_default": "Urakoze cyane kwiyandikisha nko gukorera bushake mu matsinda yacu. Ubuyobozi burakwandikira vuba.",
    "media_not_found": "Ifoto cyangwa amashusho ntibibonetse.",
    "media_fields_required": "Umutwe, ibyiciro by'amashusho, hamwe na URL birakenewe.",
    "no_base64": "Nta base64 data yoherejwe.",
    "malformed_base64": "Ibyanditswe bya base64 ntabwo bitunganye.",
    "file_too_large": "Imiterere ya dosiye irenga MB 30.",
    "email_sent": "Niba iyo meri yanditse, link yo gusuzuma yoherejwe.",
    "invalid_or_expired": "Token yo gusuzuma ntabwo ikora cyangwa yarangiye igihe.",
    "avatar_required": "Nyamuneka shyiramo avatar mbere y'igikorwa.",
    "avatar_invalid_type": "JPG, PNG, na WEBP gusa ni byo byemewe.",
    "avatar_too_large": "Avatar igomba kuba munsi ya 5MB.",
    "avatar_uploaded": "Avatar yashyizwe neza.",
    "already_verified": "Konti isanzwe yemejwe.",
    "login_success": "Kwinjira byagenze neza. Konti yawe yemejwe."
  }
};

app.use((req, res, next) => {
  let lang = req.query.lang || req.headers["x-user-language"] || req.headers["accept-language"] || "en";
  if (typeof lang === "string") {
    lang = lang.toLowerCase();
    if (lang.startsWith("rw")) {
      lang = "rw";
    } else if (lang.startsWith("fr")) {
      lang = "fr";
    } else {
      lang = "en";
    }
  } else {
    lang = "en";
  }
  
  req.lang = lang;
  
  req.t = (key, interpolations = {}) => {
    const dict = serverTranslations[req.lang] || serverTranslations["en"];
    let translated = dict[key] || serverTranslations["en"][key] || key;
    
    for (const [varKey, varVal] of Object.entries(interpolations)) {
      translated = translated.replace(new RegExp(`{${varKey}}`, "g"), varVal);
    }
    return translated;
  };
  
  next();
});

// Input sanitization to prevent XSS
function sanitize(str) {
  if (typeof str !== 'string') return str;
  return str.replace(/[<>&"']/g, (c) => {
    const map = {'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#x27;'};
    return map[c];
  });
}

function sanitizeBody(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const result = Array.isArray(obj) ? [] : {};
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      result[key] = sanitize(value);
    } else if (typeof value === 'object' && value !== null) {
      result[key] = sanitizeBody(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

// Apply sanitization to all incoming requests
app.use((req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeBody(req.body);
  }
  next();
});

// Simple In-Memory Rate Limiter for secure endpoints
const rateLimitCache = new Map();
// Cleanup stale entries every 5 minutes
const RATE_LIMIT_CLEANUP_INTERVAL = 5 * 60 * 1000;
setInterval(() => {
  const windowStart = Date.now() - 60 * 1000;
  for (const [ip, timestamps] of rateLimitCache.entries()) {
    const valid = timestamps.filter(t => t > windowStart);
    if (valid.length === 0) {
      rateLimitCache.delete(ip);
    } else {
      rateLimitCache.set(ip, valid);
    }
  }
}, RATE_LIMIT_CLEANUP_INTERVAL);

function apiRateLimiter(req, res, next) {
  const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress;
  const now = Date.now();
  const limitWindow = 60 * 1000; // 1 minute
  const maxRequests = 100;

  if (!rateLimitCache.has(ip)) {
    rateLimitCache.set(ip, []);
  }

  const userTimeline = rateLimitCache.get(ip).filter(timestamp => now - timestamp < limitWindow);
  userTimeline.push(now);
  rateLimitCache.set(ip, userTimeline);

  if (userTimeline.length > maxRequests) {
    return res.status(429).json({ error: req.t("rate_limit") });
  }
  next();
}

// Authentication Middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ error: req.t("auth_required") });
  }

  const payload = verifyToken(token);
  if (!payload) {
    return res.status(403).json({ error: req.t("invalid_token") });
  }

  req.user = payload;
  next();
}

function requireAdmin(req, res, next) {
  authenticateToken(req, res, () => {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: req.t("admin_required") });
    }
    next();
  });
}

// ======================== PASSWORDLESS AUTH UTILITIES ========================

const loginRateLimiter = new Map();

function loginRateLimit(req, res, next) {
  const ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress;
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxAttempts = 5;

  if (!loginRateLimiter.has(ip)) {
    loginRateLimiter.set(ip, []);
  }

  const attempts = loginRateLimiter.get(ip).filter(t => now - t < windowMs);
  attempts.push(now);
  loginRateLimiter.set(ip, attempts);

  if (attempts.length > maxAttempts) {
    return res.status(429).json({ error: "Too many login attempts. Please try again later." });
  }
  next();
}

setInterval(() => {
  const windowStart = Date.now() - 60 * 1000;
  for (const [ip, attempts] of loginRateLimiter.entries()) {
    const valid = attempts.filter(t => t > windowStart);
    if (valid.length === 0) loginRateLimiter.delete(ip);
    else loginRateLimiter.set(ip, valid);
  }
}, 60 * 1000);

function generateLoginToken() {
  return crypto.randomBytes(32).toString("hex");
}

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

// Multer config for avatar uploads
const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(process.cwd(), "data", "uploads");
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `avatar-${Date.now()}-${Math.round(Math.random() * 10000)}${ext}`;
    cb(null, uniqueName);
  },
});

const ALLOWED_MIMES = ["image/jpeg", "image/png", "image/webp"];

function fileFilter(req, file, cb) {
  if (ALLOWED_MIMES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(req.t("avatar_invalid_type") || "Only JPG, PNG, and WEBP images are allowed."), false);
  }
}

const uploadAvatar = multer({
  storage: avatarStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter,
});

// ======================== API ROUTES ========================

// 1. AUTHENTICATION ENDPOINTS
app.post("/api/auth/register", apiRateLimiter, async (req, res) => {
  try {
    const { name, email, password } = req.body;
    
    if (!name || !email || !password) {
      return res.status(400).json({ error: req.t("register_fields") });
    }

    const existing = await db.findOne("users", { email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ error: req.t("email_exists") });
    }

    const newUser = await db.create("users", {
      name,
      email: email.toLowerCase(),
      password: hashPassword(password),
      role: "member"
    });

    const token = signToken({ _id: newUser._id, name: newUser.name, email: newUser.email, role: newUser.role });
    res.status(201).json({ token, user: { _id: newUser._id, name: newUser.name, email: newUser.email, role: newUser.role } });
  } catch (err) {
    res.status(500).json({ error: "Registration failed" });
  }
});

app.post("/api/auth/login", apiRateLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: req.t("login_fields") });
    }

    const user = await db.findOne("users", { email: email.toLowerCase() });
    if (!user || !verifyPassword(password, user.password)) {
      return res.status(401).json({ error: req.t("invalid_creds") });
    }

    const token = signToken({ _id: user._id, name: user.name, email: user.email, role: user.role });
    res.json({ token, user: { _id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (err) {
    res.status(500).json({ error: "Login failed" });
  }
});

app.put("/api/auth/profile", authenticateToken, async (req, res) => {
  try {
    const { name, phone, password } = req.body;
    const updates = {};
    if (name) updates.name = name;
    if (phone !== undefined) updates.phone = phone;
    if (password) updates.password = hashPassword(password);

    const updated = await db.findByIdAndUpdate("users", req.user._id, updates);
    res.json({
      user: {
        _id: updated._id,
        name: updated.name,
        email: updated.email,
        role: updated.role,
        phone: updated.phone || ""
      }
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to update profile" });
  }
});

app.post("/api/auth/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: req.t("email_required") });
    }
    const user = await db.findOne("users", { email: email.toLowerCase() });
    if (!user) {
      return res.json({ message: req.t("forgot_dispatched") });
    }
    res.json({ message: req.t("forgot_dispatched_demo") });
  } catch (err) {
    res.status(500).json({ error: "Failed to process forgot password" });
  }
});

// =============== PASSWORDLESS EMAIL AUTH ENDPOINTS ===============

app.post("/api/auth/request-login", apiRateLimiter, loginRateLimit, async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: req.t("email_required") });
    }

    const normalizedEmail = email.toLowerCase().trim();
    let user = await db.findOne("users", { email: normalizedEmail });
    const isNewUser = !user;

    if (isNewUser) {
      const name = normalizedEmail.split("@")[0];
      user = await db.create("users", {
        name,
        email: normalizedEmail,
        role: "member",
        isVerified: false,
        avatarUrl: "",
        loginTokenHash: null,
        tokenExpiry: null,
      });
    }

    const token = generateLoginToken();
    const tokenHash = hashToken(token);
    const tokenExpiry = new Date(Date.now() + 15 * 60 * 1000);

    await db.findByIdAndUpdate("users", user._id, {
      loginTokenHash: tokenHash,
      tokenExpiry: tokenExpiry.toISOString(),
    });

    const appUrl = process.env.APP_URL || `http://localhost:${PORT}`;
    const lang = req.lang || "en";
    const verificationLink = `${appUrl}/${lang}/verify?token=${token}&email=${encodeURIComponent(normalizedEmail)}`;
    const oneTimeCode = token.slice(0, 8).toUpperCase();

    const emailResult = await sendVerificationEmail({
      to: normalizedEmail,
      verificationLink,
      oneTimeCode,
    });

    if (!emailResult.success && process.env.NODE_ENV === "production") {
      console.error("[Auth] Failed to send verification email:", emailResult.error);
    }

    res.json({
      message: req.t("email_sent"),
      email: normalizedEmail,
      ...(process.env.NODE_ENV !== "production" ? { devToken: token, devLink: verificationLink } : {}),
    });
  } catch (err) {
    console.error("[Auth] request-login error:", err);
    res.status(500).json({ error: "Failed to process login request." });
  }
});

app.get("/api/auth/verify", apiRateLimiter, async (req, res) => {
  try {
    const { token, email } = req.query;
    if (!token || !email) {
      return res.status(400).json({ error: "Token and email are required." });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await db.findOne("users", { email: normalizedEmail });

    if (!user) {
      return res.status(400).json({ error: req.t("invalid_or_expired") });
    }

    if (!user.loginTokenHash || !user.tokenExpiry) {
      return res.status(400).json({ error: req.t("invalid_or_expired") });
    }

    if (new Date(user.tokenExpiry) < new Date()) {
      await db.findByIdAndUpdate("users", user._id, {
        loginTokenHash: null,
        tokenExpiry: null,
      });
      return res.status(400).json({ error: req.t("invalid_or_expired") });
    }

    const tokenHash = hashToken(token);
    if (tokenHash !== user.loginTokenHash) {
      return res.status(400).json({ error: req.t("invalid_or_expired") });
    }

    await db.findByIdAndUpdate("users", user._id, {
      loginTokenHash: null,
      tokenExpiry: null,
      isVerified: true,
    });

    const jwtToken = signToken({ _id: user._id, name: user.name, email: user.email, role: user.role });
    const needsAvatar = !user.avatarUrl;

    res.json({
      message: req.t("login_success"),
      token: jwtToken,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isVerified: true,
        avatarUrl: user.avatarUrl || "",
      },
      needsAvatar,
    });
  } catch (err) {
    console.error("[Auth] verify error:", err);
    res.status(500).json({ error: "Verification failed." });
  }
});

app.post("/api/users/avatar", authenticateToken, uploadAvatar.single("avatar"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: req.t("avatar_required") });
    }

    const avatarUrl = `/uploads/${req.file.filename}`;

    await db.findByIdAndUpdate("users", req.user._id, { avatarUrl });

    res.json({
      message: req.t("avatar_uploaded"),
      avatarUrl,
      user: {
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        isVerified: true,
        avatarUrl,
      },
    });
  } catch (err) {
    if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: req.t("avatar_too_large") });
    }
    console.error("[Auth] avatar upload error:", err);
    res.status(500).json({ error: "Avatar upload failed." });
  }
});

app.get("/api/auth/me", authenticateToken, async (req, res) => {
  try {
    const user = await db.findById("users", req.user._id);
    if (!user) {
      return res.status(404).json({ error: req.t("profile_not_found") });
    }
    res.json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone || "",
        avatar: user.avatar || "",
        isVerified: !!user.isVerified,
        avatarUrl: user.avatarUrl || "",
      }
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch profile" });
  }
});

// Protected WhatsApp configuration endpoint
app.get("/api/whatsapp/config", authenticateToken, async (req, res) => {
  try {
    const allSettings = await db.find("settings");
    const config = allSettings && allSettings[0] ? allSettings[0] : {};
    const pastors = await db.find("pastors");
    const ministries = await db.find("ministries");
    res.json({
      churchWhatsapp: config.whatsapp || "https://wa.me/250788623907",
      churchPhone: config.phone || "+250 788 623 907",
      pastors: (pastors || []).map(p => ({
        _id: p._id, name: p.name, role: p.role,
        whatsapp: p.whatsapp, phone: p.phone
      })),
      ministries: (ministries || []).map(m => ({
        _id: m._id, name: m.name,
        whatsapp: m.whatsapp, phone: m.phone
      }))
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch WhatsApp configuration" });
  }
});

app.get("/api/status", (req, res) => {
  res.json({ dbMode: getDbMode() });
});

// Simple in-memory API response cache
const apiCache = new Map();
const API_CACHE_TTL = 15_000;

function cacheApiResponse(key, data) {
  apiCache.set(key, { data, ts: Date.now() });
}

function getApiCached(key) {
  const entry = apiCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > API_CACHE_TTL) {
    apiCache.delete(key);
    return null;
  }
  return entry.data;
}

function invalidateApiCache(pattern) {
  for (const key of apiCache.keys()) {
    if (key.startsWith(pattern)) apiCache.delete(key);
  }
}

// Helper to extract pagination params
function getPagination(req) {
  const limit = Math.min(parseInt(req.query.limit) || 50, 100);
  const offset = parseInt(req.query.offset) || 0;
  return { limit, offset };
}

// 2. MINISTRIES ENDPOINTS
app.get("/api/ministries", async (req, res) => {
  try {
    const cacheKey = "ministries";
    const cached = getApiCached(cacheKey);
    if (cached) return res.json(cached);

    const ministries = await db.find("ministries");
    cacheApiResponse(cacheKey, ministries);
    res.json(ministries);
  } catch (err) {
    console.error('[API] /api/ministries failed:', err);
    res.status(500).json({ error: "Failed to fetch ministries", details: err?.message || String(err), dbMode: getDbMode?.() });
  }
});



app.post("/api/ministries", requireAdmin, async (req, res) => {
  try {
    const { name, description, leader, schedule, image } = req.body;
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const newM = await db.create("ministries", { name, slug, description, leader, schedule, image });
    invalidateApiCache("ministries");
    res.status(201).json(newM);
  } catch (err) {
    res.status(500).json({ error: "Failed to create ministry" });
  }
});

app.put("/api/ministries/:id", requireAdmin, async (req, res) => {
  try {
    const updated = await db.findByIdAndUpdate("ministries", req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: req.t("ministry_not_found") });
    invalidateApiCache("ministries");
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update ministry" });
  }
});

app.delete("/api/ministries/:id", requireAdmin, async (req, res) => {
  try {
    const deleted = await db.findByIdAndDelete("ministries", req.params.id);
    invalidateApiCache("ministries");
    res.json({ success: deleted });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete ministry" });
  }
});

// 3. PASTORS ENDPOINTS
app.get("/api/pastors", async (req, res) => {
  try {
    const pastors = await db.find("pastors");
    res.json(pastors);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch pastors" });
  }
});

app.post("/api/pastors", requireAdmin, async (req, res) => {
  try {
    const newP = await db.create("pastors", req.body);
    res.status(201).json(newP);
  } catch (err) {
    res.status(500).json({ error: "Failed to create pastor" });
  }
});

app.put("/api/pastors/:id", requireAdmin, async (req, res) => {
  try {
    const updated = await db.findByIdAndUpdate("pastors", req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update pastor" });
  }
});

app.delete("/api/pastors/:id", requireAdmin, async (req, res) => {
  try {
    await db.findByIdAndDelete("pastors", req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete pastor" });
  }
});

// 4. SERMONS ENDPOINTS
app.get("/api/sermons", async (req, res) => {
  try {
    const cacheKey = "sermons";
    const cached = getApiCached(cacheKey);
    if (cached) return res.json(cached);

    const { limit, offset } = getPagination(req);
    const sermons = await db.find("sermons", {}, { limit, offset });
    cacheApiResponse(cacheKey, sermons);
    res.json(sermons || []);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch sermons" });
  }
});

app.get("/api/sermons/:id", async (req, res) => {
  try {
    const sermon = await db.findById("sermons", req.params.id);
    if (!sermon) return res.status(404).json({ error: req.t("sermon_not_found") });
    
    // Track visual hit
    await db.findByIdAndUpdate("sermons", req.params.id, { views: (sermon.views || 0) + 1 });
    const updated = await db.findById("sermons", req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch sermon" });
  }
});

app.post("/api/sermons", requireAdmin, async (req, res) => {
  try {
    const newS = await db.create("sermons", { ...req.body, views: 0 });
    invalidateApiCache("sermons");
    res.status(201).json(newS);
  } catch (err) {
    res.status(500).json({ error: "Failed to create sermon" });
  }
});

app.put("/api/sermons/:id", requireAdmin, async (req, res) => {
  try {
    const updated = await db.findByIdAndUpdate("sermons", req.params.id, req.body);
    invalidateApiCache("sermons");
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update sermon" });
  }
});

app.delete("/api/sermons/:id", requireAdmin, async (req, res) => {
  try {
    await db.findByIdAndDelete("sermons", req.params.id);
    invalidateApiCache("sermons");
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete sermon" });
  }
});

// 5. EVENTS ENDPOINTS
app.get("/api/events", async (req, res) => {
  try {
    const cacheKey = "events";
    const cached = getApiCached(cacheKey);
    if (cached) return res.json(cached);

    const { limit, offset } = getPagination(req);
    const events = await db.find("events", {}, { limit, offset });
    cacheApiResponse(cacheKey, events);
    res.json(events || []);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch events" });
  }
});

app.post("/api/events", requireAdmin, async (req, res) => {
  try {
    const newE = await db.create("events", { ...req.body, registrationsCount: 0 });
    invalidateApiCache("events");
    res.status(201).json(newE);
  } catch (err) {
    res.status(500).json({ error: "Failed to create event" });
  }
});

app.put("/api/events/:id", requireAdmin, async (req, res) => {
  try {
    const updated = await db.findByIdAndUpdate("events", req.params.id, req.body);
    invalidateApiCache("events");
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update event" });
  }
});

app.delete("/api/events/:id", requireAdmin, async (req, res) => {
  try {
    await db.findByIdAndDelete("events", req.params.id);
    invalidateApiCache("events");
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete event" });
  }
});

app.post("/api/events/:id/register", authenticateToken, async (req, res) => {
  try {
    const event = await db.findById("events", req.params.id);
    if (!event) return res.status(404).json({ error: req.t("event_not_found") });
    
    const user = await db.findById("users", req.user._id);
    const currentSignups = await db.find("volunteers", { userId: req.user._id, eventId: req.params.id });
    if (currentSignups.length > 0) {
      return res.status(400).json({ error: req.t("event_already_registered") });
    }

    await db.create("volunteers", {
      userId: req.user._id,
      eventId: req.params.id,
      eventName: event.eventName,
      name: user.name,
      email: user.email,
      phone: req.body.phone || "",
      type: "Event Registration",
      status: "Confirmed"
    });

    const updatedEvent = await db.findByIdAndUpdate("events", req.params.id, {
      registrationsCount: (event.registrationsCount || 0) + 1
    });

    await db.create("notifications", {
      userId: req.user._id,
      title: req.t("event_reg_success"),
      message: req.t("event_reg_message", { name: event.eventName, date: event.date }),
      isRead: false
    });

    res.json(updatedEvent);
  } catch (err) {
    res.status(500).json({ error: "Failed to register event" });
  }
});

// 6. BLOGS ENDPOINTS
app.get("/api/blogs", async (req, res) => {
  try {
    const cacheKey = "blogs";
    const cached = getApiCached(cacheKey);
    if (cached) return res.json(cached);

    const { limit, offset } = getPagination(req);
    const blogs = await db.find("blogs", {}, { limit, offset });
    cacheApiResponse(cacheKey, blogs);
    res.json(blogs || []);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch blogs" });
  }
});

app.get("/api/blogs/:id", async (req, res) => {
  try {
    const blog = await db.findById("blogs", req.params.id);
    if (!blog) return res.status(404).json({ error: req.t("blog_not_found") });
    res.json(blog);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch blog" });
  }
});

app.post("/api/blogs", requireAdmin, async (req, res) => {
  try {
    const newB = await db.create("blogs", req.body);
    invalidateApiCache("blogs");
    res.status(201).json(newB);
  } catch (err) {
    res.status(500).json({ error: "Failed to create blog" });
  }
});

app.put("/api/blogs/:id", requireAdmin, async (req, res) => {
  try {
    const updated = await db.findByIdAndUpdate("blogs", req.params.id, req.body);
    invalidateApiCache("blogs");
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update blog" });
  }
});

app.delete("/api/blogs/:id", requireAdmin, async (req, res) => {
  try {
    await db.findByIdAndDelete("blogs", req.params.id);
    invalidateApiCache("blogs");
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete blog" });
  }
});

// 7. PRAYER REQUESTS ENDPOINTS
app.get("/api/prayers", async (req, res) => {
  try {
    const isAll = req.query.all === "true";
    const prayers = await db.find("prayer_requests");
    if (isAll) {
      return res.json(prayers || []);
    }
    const filtered = (prayers || []).filter(p => p.is_public && p.admin_moderated);
    res.json(filtered);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch prayers" });
  }
});

app.post("/api/prayers", async (req, res) => {
  try {
    const { name, request, category, isPublic } = req.body;
    if (!request) {
      return res.status(400).json({ error: req.t("prayer_blank") });
    }

    const newPr = await db.create("prayer_requests", {
      name: name || "Anonymous",
      request,
      category: category || "General",
      is_public: isPublic !== false,
      status: "Praying",
      admin_moderated: false,
      intercessors_count: 0
    });
    res.status(201).json(newPr);
  } catch (err) {
    res.status(500).json({ error: "Failed to create prayer request" });
  }
});

app.put("/api/prayers/:id", requireAdmin, async (req, res) => {
  try {
    const updated = await db.findByIdAndUpdate("prayer_requests", req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update prayer request" });
  }
});

app.post("/api/prayers/:id/pray", async (req, res) => {
  try {
    const pr = await db.findById("prayer_requests", req.params.id);
    if (!pr) return res.status(404).json({ error: req.t("prayer_not_found") });
    
    const updated = await db.findByIdAndUpdate("prayer_requests", req.params.id, {
      intercessors_count: (pr.intercessors_count || 0) + 1
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to pray" });
  }
});

app.delete("/api/prayers/:id", requireAdmin, async (req, res) => {
  try {
    await db.findByIdAndDelete("prayer_requests", req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete prayer request" });
  }
});

// 8. TESTIMONIALS ENDPOINTS
app.get("/api/testimonials", async (req, res) => {
  try {
    const isAll = req.query.all === "true";
    const testimonials = await db.find("testimonials");
    if (isAll) {
      return res.json(testimonials || []);
    }
    const filtered = (testimonials || []).filter(t => t.is_approved);
    res.json(filtered);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch testimonials" });
  }
});

app.post("/api/testimonials", async (req, res) => {
  try {
    const { name, story } = req.body;
    if (!story) return res.status(400).json({ error: req.t("story_required") });
    
    const newT = await db.create("testimonials", {
      name: name || "Anonymous Witness",
      story,
      is_approved: false
    });
    res.status(201).json(newT);
  } catch (err) {
    res.status(500).json({ error: "Failed to create testimonial" });
  }
});

app.put("/api/testimonials/:id", requireAdmin, async (req, res) => {
  try {
    const updated = await db.findByIdAndUpdate("testimonials", req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update testimonial" });
  }
});

app.delete("/api/testimonials/:id", requireAdmin, async (req, res) => {
  try {
    await db.findByIdAndDelete("testimonials", req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete testimonial" });
  }
});

// 9. FINANCIAL GIVING & DONATIONS
app.get("/api/donations", authenticateToken, async (req, res) => {
  try {
    if (req.user.role === "admin") {
      const donations = await db.find("donations");
      return res.json(donations || []);
    }
    const donations = await db.find("donations", { user_id: req.user._id });
    res.json(donations || []);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch donations" });
  }
});

app.post("/api/donations", async (req, res) => {
  try {
    const { amount, purpose, paymentMethod, donorName, email, userId } = req.body;
    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({ error: req.t("valid_amount") });
    }
    
    const newDonation = await db.create("donations", {
      user_id: userId || null,
      donor_name: donorName || "Faithful Giver",
      email: email || "donor@example.com",
      amount: Number(amount),
      purpose: purpose || "General Fund",
      payment_method: paymentMethod || "Stripe",
      status: "Completed",
      date: new Date().toISOString()
    });

    if (userId) {
      await db.create("notifications", {
        user_id: userId,
        title: req.t("donation_received"),
        message: req.t("donation_message", { amount, purpose }),
        is_read: false
      });
    }

    res.status(201).json({ success: true, donation: newDonation });
  } catch (err) {
    res.status(500).json({ error: "Failed to create donation" });
  }
});

// 10. VOLUNTEERING
app.get("/api/volunteers", authenticateToken, async (req, res) => {
  try {
    if (req.user.role === "admin") {
      const volunteers = await db.find("volunteers");
      return res.json(volunteers || []);
    }
    const volunteers = await db.find("volunteers", { user_id: req.user._id });
    res.json(volunteers || []);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch volunteers" });
  }
});

app.post("/api/volunteers", authenticateToken, async (req, res) => {
  try {
    const { ministryId, phone, experience } = req.body;
    if (!ministryId) {
      return res.status(400).json({ error: req.t("pick_ministry") });
    }

    const ministry = await db.findById("ministries", ministryId);
    const user = await db.findById("users", req.user._id);

    const existing = await db.find("volunteers", { user_id: req.user._id, ministry_id: ministryId });
    if (existing.length > 0) {
      return res.status(400).json({ error: req.t("ministry_already_joined") });
    }

    const volunteer = await db.create("volunteers", {
      user_id: req.user._id,
      name: user.name,
      email: user.email,
      phone,
      ministry_id: ministryId,
      ministry_name: ministry ? ministry.name : "Church Volunteer",
      experience: experience || "Eager to learn and serve where needed.",
      status: "Pending"
    });

    await db.create("notifications", {
      user_id: req.user._id,
      title: req.t("app_received"),
      message: ministry 
        ? req.t("app_message", { name: ministry.name })
        : req.t("app_message_default"),
      is_read: false
    });

    res.status(201).json(volunteer);
  } catch (err) {
    res.status(500).json({ error: "Failed to create volunteer application" });
  }
});

app.put("/api/volunteers/:id", requireAdmin, async (req, res) => {
  try {
    const updated = await db.findByIdAndUpdate("volunteers", req.params.id, req.body);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update volunteer" });
  }
});

app.delete("/api/volunteers/:id", requireAdmin, async (req, res) => {
  try {
    await db.findByIdAndDelete("volunteers", req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete volunteer" });
  }
});

// 11. USER NOTIFICATIONS
app.get("/api/notifications", authenticateToken, async (req, res) => {
  try {
    const notifications = await db.find("notifications", { user_id: req.user._id });
    res.json(notifications || []);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch notifications" });
  }
});

app.put("/api/notifications/:id/read", authenticateToken, async (req, res) => {
  try {
    const updated = await db.findByIdAndUpdate("notifications", req.params.id, { is_read: true });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update notification" });
  }
});

// 12. SETTINGS
app.get("/api/settings", async (req, res) => {
  try {
    const allSettings = await db.find("settings");
    res.json(allSettings && allSettings[0] ? allSettings[0] : {});
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch settings" });
  }
});

app.put("/api/settings", requireAdmin, async (req, res) => {
  try {
    const allSettings = await db.find("settings");
    const configId = allSettings && allSettings[0] ? allSettings[0]._id : "global";
    const updated = await db.findByIdAndUpdate("settings", configId, req.body);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to update settings" });
  }
});

  // 13. ANALYTICS (cached)
app.get("/api/admin/analytics", requireAdmin, async (req, res) => {
  try {
    const cacheKey = "analytics";
    const cached = getApiCached(cacheKey);
    if (cached) return res.json(cached);

    const [users, sermons, blogs, events, prayers, volunteers, donations] = await Promise.all([
      db.find("users"),
      db.find("sermons"),
      db.find("blogs"),
      db.find("events"),
      db.find("prayer_requests"),
      db.find("volunteers"),
      db.find("donations"),
    ]);
    
    const totalFinancials = (donations || []).reduce((sum, d) => sum + (d.amount || 0), 0);
    
    const result = {
      usersCount: (users || []).length,
      sermonsCount: (sermons || []).length,
      blogsCount: (blogs || []).length,
      eventsCount: (events || []).length,
      prayersCount: (prayers || []).length,
      volunteerApplications: (volunteers || []).length,
      totalFinancials,
      donationsCount: (donations || []).length
    };
    cacheApiResponse(cacheKey, result);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch analytics" });
  }
});

// 14. MEDIA GALLERY & FILE UPLOAD ENDPOINTS
app.get("/api/media", async (req, res) => {
  try {
    let media = await db.find("media");
    if (!media || media.length === 0) {
      const defaultMedia = [
        {
          _id: "media1",
          title: "Sunday Divine Worship Service",
          type: "image",
          category: "Sunday Service",
          url: "https://images.unsplash.com/photo-1438032005730-c779502df39b?auto=format&fit=crop&q=80&w=1200",
          description: "Congregants celebrating together during Sunday morning praise and worship.",
          createdAt: new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString()
        },
        {
          _id: "media2",
          title: "Youth Acoustic Fellowship",
          type: "image",
          category: "Youth Ministry",
          url: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&q=80&w=1200",
          description: "Youth members gathered for acoustical worship and bible discussion group.",
          createdAt: new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString()
        },
        {
          _id: "media3",
          title: "Grace & Fire Annual Convention Video",
          type: "video",
          category: "Conferences",
          url: "https://www.youtube.com/embed/UC3Ub80YXTP1r7Tg2IasAiNw",
          description: "Highlights from our recent Grace and Fire weekend convention blessings.",
          createdAt: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString()
        },
        {
          _id: "media4",
          title: "Baptism Outreach Ceremonies",
          type: "image",
          category: "Baptism",
          url: "https://images.unsplash.com/photo-1544427920-c49ccfb85579?auto=format&fit=crop&q=80&w=1200",
          description: "Celebrating public declarations of faith during our outreach sacraments.",
          createdAt: new Date(Date.now() - 4 * 24 * 3600 * 1000).toISOString()
        },
        {
          _id: "media5",
          title: "Kingdom Kids Fellowship Joy",
          type: "image",
          category: "Children Ministry",
          url: "https://images.unsplash.com/photo-1502086223501-7ea6ecd79368?auto=format&fit=crop&q=80&w=1200",
          description: "Our kids class learning Bible foundations and standard prayers through games.",
          createdAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString()
        }
      ];
      for (const item of defaultMedia) {
        await db.create("media", item);
      }
      media = await db.find("media");
    }
    media = (media || []).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(media);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch media" });
  }
});

app.post("/api/media", requireAdmin, async (req, res) => {
  try {
    const { title, type, category, url, description } = req.body;
    if (!title || !type || !url) {
      return res.status(400).json({ error: req.t("media_fields_required") });
    }

    const newMedia = await db.create("media", {
      title,
      type,
      category: category || "General",
      url,
      description: description || ""
    });
    res.status(201).json(newMedia);
  } catch (err) {
    res.status(500).json({ error: "Failed to create media" });
  }
});

app.post("/api/media/upload", requireAdmin, (req, res) => {
  const { base64Data, filename } = req.body;
  if (!base64Data) {
    return res.status(400).json({ error: req.t("no_base64") });
  }

  try {
    const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      return res.status(400).json({ error: req.t("malformed_base64") });
    }

    const mimeType = matches[1];
    const dataBuffer = Buffer.from(matches[2], "base64");

    // Max 30MB file size limit
    if (dataBuffer.length > 30 * 1024 * 1024) {
      return res.status(400).json({ error: req.t("file_too_large") });
    }

    // Determine extension
    let extension = "bin";
    if (mimeType.includes("jpeg") || mimeType.includes("jpg")) extension = "jpg";
    else if (mimeType.includes("png")) extension = "png";
    else if (mimeType.includes("gif")) extension = "gif";
    else if (mimeType.includes("webp")) extension = "webp";
    else if (mimeType.includes("mp4")) extension = "mp4";
    else if (mimeType.includes("webm")) extension = "webm";
    else if (mimeType.includes("ogg")) extension = "ogg";
    else if (mimeType.includes("quicktime") || mimeType.includes("mov")) extension = "mov";

    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 10000)}.${extension}`;
    const filePath = path.join(process.cwd(), "data/uploads", uniqueName);

    fs.writeFileSync(filePath, dataBuffer);

    res.json({ url: `/uploads/${uniqueName}` });
  } catch (error) {
    console.error("Base64 upload error:", error);
    res.status(500).json({ error: "Internal server error during upload processing." });
  }
});

// Multer error handling middleware (must be registered after all routes)
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "File exceeds 5MB size limit." });
    }
    if (err.code === "LIMIT_UNEXPECTED_FILE") {
      return res.status(400).json({ error: "Unexpected file field." });
    }
    return res.status(400).json({ error: err.message });
  }
  if (err.message && err.message.includes("JPG, PNG")) {
    return res.status(400).json({ error: err.message });
  }
  next(err);
});

app.delete("/api/media/:id", requireAdmin, async (req, res) => {
  try {
    const item = await db.findById("media", req.params.id);
    if (!item) {
      return res.status(404).json({ error: req.t("media_not_found") });
    }

    if (item.url && item.url.startsWith("/uploads/")) {
      const localPath = path.join(process.cwd(), "data", item.url);
      if (fs.existsSync(localPath)) {
        try {
          fs.unlinkSync(localPath);
        } catch (err) {
          console.error("Failed to delete local static media file:", err);
        }
      }
    }

    await db.findByIdAndDelete("media", req.params.id);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete media" });
  }
});

// ======================== MOUNT VITE MIDDLEWARE ========================

async function initializeServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else if (!process.env.VERCEL) {
    // On Vercel, static files are handled by Vercel's own infrastructure
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath, {
      maxAge: "1y",
      immutable: true,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        } else if (filePath.match(/\.(js|css|png|jpg|jpeg|svg|webp|woff2?)$/)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      }
    }));

    app.get("*", (req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  if (!process.env.VERCEL) {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server started running on port http://localhost:${PORT}`);
    });
  }
}

if (!process.env.VERCEL) {
  initializeServer();
}

export default app;
