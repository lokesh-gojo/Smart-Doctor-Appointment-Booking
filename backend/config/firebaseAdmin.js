import admin from "firebase-admin";
import jwt from "jsonwebtoken";

const GOOGLE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let initialized = false;
let cachedCerts = null;
let certsExpiresAt = 0;

export function getFirebaseAdmin() {
  if (initialized && admin.apps.length > 0) {
    return admin;
  }

  const projectId = (process.env.FIREBASE_PROJECT_ID || "").trim();
  const clientEmail = (process.env.FIREBASE_CLIENT_EMAIL || "").trim();
  const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY || "";
  const privateKey = rawPrivateKey.replace(/\\n/g, "\n").trim();

  if (projectId && clientEmail && privateKey) {
    if (admin.apps.length === 0) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId,
          clientEmail,
          privateKey,
        }),
      });
    }
    initialized = true;
    return admin;
  }

  return null;
}

async function fetchGooglePublicCerts() {
  if (cachedCerts && Date.now() < certsExpiresAt) {
    return cachedCerts;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error("Failed to fetch Google Firebase public certificates");
  }

  const cacheControl = res.headers.get("cache-control") || "";
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;

  cachedCerts = await res.json();
  certsExpiresAt = Date.now() + ttlMs;
  return cachedCerts;
}

export async function verifyFirebaseIdToken(idToken) {
  const firebaseAdmin = getFirebaseAdmin();
  if (firebaseAdmin) {
    return firebaseAdmin.auth().verifyIdToken(idToken);
  }

  const projectId = (process.env.FIREBASE_PROJECT_ID || "").trim();
  if (!projectId) {
    const err = new Error("Firebase project ID is not configured on server");
    err.statusCode = 503;
    throw err;
  }

  const decodedComplete = jwt.decode(idToken, { complete: true });
  const kid = decodedComplete?.header?.kid;
  if (!kid || decodedComplete?.header?.alg !== "RS256") {
    const err = new Error("Invalid Firebase token header");
    err.code = "auth/invalid-id-token";
    throw err;
  }

  const certs = await fetchGooglePublicCerts();
  const cert = certs[kid];
  if (!cert) {
    const err = new Error("Unknown Firebase signing key");
    err.code = "auth/invalid-id-token";
    throw err;
  }

  const payload = jwt.verify(idToken, cert, {
    algorithms: ["RS256"],
    audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
  });

  if (!payload?.sub || typeof payload.sub !== "string") {
    const err = new Error("Missing Firebase subject");
    err.code = "auth/invalid-id-token";
    throw err;
  }

  return {
    ...payload,
    uid: payload.sub,
  };
}
