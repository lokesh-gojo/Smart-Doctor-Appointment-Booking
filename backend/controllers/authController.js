import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { query } from "../db/postgres.js";
import { mapUserRow, mapDoctorRow } from "../db/mappers.js";
import { AppError } from "../middleware/errorHandler.js";
import { verifyFirebaseIdToken } from "../config/firebaseAdmin.js";

const consumedHandoffs = new Map();

function pruneConsumedHandoffs() {
  const now = Date.now();
  for (const [jti, exp] of consumedHandoffs.entries()) {
    if (exp <= now) consumedHandoffs.delete(jti);
  }
}

function safeEqualString(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function generateUhid() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `MQ-${year}-${suffix}`;
}

function signToken(sub, role) {
  return jwt.sign({ sub, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

function signStaffHandoff(sub, role) {
  return jwt.sign(
    { sub, role, purpose: "staff_handoff", jti: crypto.randomUUID() },
    process.env.JWT_SECRET,
    { expiresIn: "60s" }
  );
}

export async function register(req, res, next) {
  try {
    const { name, email, password, phone } = req.body;
    const normalizedEmail = email.toLowerCase();

    const existing = await query("SELECT id FROM users WHERE email = $1", [
      normalizedEmail,
    ]);
    if (existing.rowCount > 0) {
      throw new AppError("An account with this email already exists", 409);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const uhid = generateUhid();
    const created = await query(
      `INSERT INTO users (uhid, name, email, password_hash, phone, auth_provider)
       VALUES ($1, $2, $3, $4, $5, 'local')
       RETURNING id, uhid, name, email, firebase_uid, auth_provider, phone, gender, dob, address, image, created_at, updated_at`,
      [uhid, name, normalizedEmail, passwordHash, phone || ""]
    );

    const user = mapUserRow(created.rows[0]);
    const token = signToken(user._id, "patient");

    return res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: {
        token,
        role: "patient",
        user,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.toLowerCase();

    const result = await query(
      `SELECT id, uhid, name, email, password_hash, firebase_uid, auth_provider, phone, gender, dob, address, image, created_at, updated_at
       FROM users WHERE email = $1`,
      [normalizedEmail]
    );
    const row = result.rows[0];
    if (!row || !row.password_hash) {
      throw new AppError("Invalid email or password", 401);
    }

    const valid = await bcrypt.compare(password, row.password_hash);
    if (!valid) {
      throw new AppError("Invalid email or password", 401);
    }

    const user = mapUserRow(row);
    const token = signToken(user._id, "patient");

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        token,
        role: "patient",
        user,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function firebaseLogin(req, res, next) {
  try {
    const { idToken } = req.body;
    const decoded = await verifyFirebaseIdToken(idToken);
    if (!decoded?.email || decoded.email_verified !== true) {
      throw new AppError("Firebase account must have a verified email", 400);
    }

    const email = decoded.email.toLowerCase();
    const existing = await query(
      `SELECT id, name, email, firebase_uid, auth_provider, phone, gender, dob, address, image, created_at, updated_at
       FROM users WHERE firebase_uid = $1 OR email = $2 LIMIT 1`,
      [decoded.uid, email]
    );

    let row = existing.rows[0];
    if (!row) {
      const uhid = generateUhid();
      const inserted = await query(
        `INSERT INTO users (uhid, name, email, firebase_uid, auth_provider, image)
         VALUES ($1, $2, $3, $4, 'firebase', $5)
         RETURNING id, uhid, name, email, firebase_uid, auth_provider, phone, gender, dob, address, image, created_at, updated_at`,
        [uhid, decoded.name || email.split("@")[0], email, decoded.uid, decoded.picture || ""]
      );
      row = inserted.rows[0];
    } else if (!row.firebase_uid) {
      const updated = await query(
        `UPDATE users
         SET firebase_uid = $1,
             image = CASE WHEN image = '' THEN $2 ELSE image END,
             updated_at = NOW()
         WHERE id = $3
         RETURNING id, uhid, name, email, firebase_uid, auth_provider, phone, gender, dob, address, image, created_at, updated_at`,
        [decoded.uid, decoded.picture || "", row.id]
      );
      row = updated.rows[0];
    }

    const user = mapUserRow(row);
    const token = signToken(user._id, "patient");

    return res.status(200).json({
      success: true,
      message: "Firebase login successful",
      data: {
        token,
        role: "patient",
        user,
      },
    });
  } catch (err) {
    if (err?.code?.startsWith?.("auth/")) {
      return next(new AppError("Invalid or expired Firebase token", 401));
    }
    return next(err);
  }
}

export async function doctorLogin(req, res, next) {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.toLowerCase();

    const result = await query(
      `SELECT id, name, email, password_hash, image, speciality, degree, experience, about,
              available, fees, avg_consult_mins, rating_avg, rating_count, address, slots_booked, created_at, updated_at
       FROM doctors WHERE email = $1`,
      [normalizedEmail]
    );
    const row = result.rows[0];
    if (!row) {
      throw new AppError("Invalid doctor email or password", 401);
    }

    const valid = await bcrypt.compare(password, row.password_hash);
    if (!valid) {
      throw new AppError("Invalid doctor email or password", 401);
    }

    const doctor = mapDoctorRow(row);
    const token = signToken(doctor._id, "doctor");

    return res.status(200).json({
      success: true,
      message: "Doctor login successful",
      data: {
        token,
        role: "doctor",
        doctor,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function adminLogin(req, res, next) {
  try {
    const { email, password } = req.body;
    const expectedEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    const expectedPassword = process.env.ADMIN_PASSWORD || "";

    if (!expectedEmail || !expectedPassword) {
      throw new AppError("Admin credentials are not configured on server", 500);
    }

    if (
      !safeEqualString(email.toLowerCase(), expectedEmail) ||
      !safeEqualString(password, expectedPassword)
    ) {
      throw new AppError("Invalid admin credentials", 401);
    }

    const token = signToken("admin", "admin");

    return res.status(200).json({
      success: true,
      message: "Admin login successful",
      data: {
        token,
        role: "admin",
        admin: { email: expectedEmail, role: "admin" },
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function unifiedLogin(req, res, next) {
  try {
    const { email, password, role = "patient" } = req.body;
    const normalizedEmail = email.toLowerCase();
    const expectedAdminEmail = (process.env.ADMIN_EMAIL || "")
      .trim()
      .toLowerCase();
    const expectedAdminPassword = process.env.ADMIN_PASSWORD || "";

    // 1. Check Admin
    if (role === "admin") {
      if (
        expectedAdminEmail &&
        expectedAdminPassword &&
        safeEqualString(normalizedEmail, expectedAdminEmail) &&
        safeEqualString(password, expectedAdminPassword)
      ) {
        const token = signToken("admin", "admin");
        const handoffCode = signStaffHandoff("admin", "admin");
        return res.status(200).json({
          success: true,
          message: "Admin login successful",
          data: {
            token,
            handoffCode,
            role: "admin",
            admin: { email: expectedAdminEmail, role: "admin" },
          },
        });
      }
      throw new AppError("Invalid admin credentials", 401);
    }

    // 2. Check Doctor
    if (role === "doctor") {
      const docResult = await query(
        `SELECT id, name, email, password_hash, image, speciality, degree, experience, about,
                available, fees, avg_consult_mins, rating_avg, rating_count, address, slots_booked, created_at, updated_at
         FROM doctors WHERE email = $1`,
        [normalizedEmail]
      );
      const docRow = docResult.rows[0];
      if (docRow && (await bcrypt.compare(password, docRow.password_hash))) {
        const doctor = mapDoctorRow(docRow);
        const token = signToken(doctor._id, "doctor");
        const handoffCode = signStaffHandoff(doctor._id, "doctor");
        return res.status(200).json({
          success: true,
          message: "Doctor login successful",
          data: {
            token,
            handoffCode,
            role: "doctor",
            doctor,
          },
        });
      }
      throw new AppError("Invalid doctor email or password", 401);
    }

    // 3. Check Patient (supports Email OR Hospital UHID)
    if (role === "patient") {
      const isUhidLookup = !normalizedEmail.includes("@");
      const userResult = await query(
        isUhidLookup
          ? `SELECT id, uhid, name, email, password_hash, firebase_uid, auth_provider, phone, gender, dob, address, image, created_at, updated_at
             FROM users WHERE UPPER(uhid) = UPPER($1)`
          : `SELECT id, uhid, name, email, password_hash, firebase_uid, auth_provider, phone, gender, dob, address, image, created_at, updated_at
             FROM users WHERE email = $1`,
        [normalizedEmail]
      );
      const userRow = userResult.rows[0];
      if (
        userRow &&
        userRow.password_hash &&
        (await bcrypt.compare(password, userRow.password_hash))
      ) {
        const user = mapUserRow(userRow);
        const token = signToken(user._id, "patient");
        return res.status(200).json({
          success: true,
          message: "Login successful",
          data: {
            token,
            role: "patient",
            user,
          },
        });
      }
    }

    throw new AppError("Invalid email or password", 401);
  } catch (err) {
    return next(err);
  }
}

export async function exchangeHandoff(req, res, next) {
  try {
    const { handoffCode } = req.body;
    let decoded;
    try {
      decoded = jwt.verify(handoffCode, process.env.JWT_SECRET);
    } catch {
      throw new AppError("Invalid or expired login handoff link", 401);
    }

    if (
      decoded.purpose !== "staff_handoff" ||
      !["admin", "doctor"].includes(decoded.role)
    ) {
      throw new AppError("Invalid handoff token purpose", 401);
    }

    if (decoded.jti) {
      pruneConsumedHandoffs();
      if (consumedHandoffs.has(decoded.jti)) {
        throw new AppError("Login handoff code has already been used", 401);
      }
      consumedHandoffs.set(decoded.jti, (decoded.exp || 0) * 1000 || Date.now() + 60_000);
    }

    if (decoded.role === "admin") {
      const expectedAdminEmail = (process.env.ADMIN_EMAIL || "")
        .trim()
        .toLowerCase();
      const token = signToken("admin", "admin");
      return res.status(200).json({
        success: true,
        message: "Admin session verified",
        data: {
          token,
          role: "admin",
          admin: { email: expectedAdminEmail, role: "admin" },
        },
      });
    }

    const docResult = await query(
      `SELECT id, name, email, image, speciality, degree, experience, about,
              available, fees, avg_consult_mins, rating_avg, rating_count, address, slots_booked, created_at, updated_at
       FROM doctors WHERE id = $1`,
      [decoded.sub]
    );
    if (docResult.rowCount === 0) {
      throw new AppError("Doctor account not found", 401);
    }
    const doctor = mapDoctorRow(docResult.rows[0]);
    const token = signToken(doctor._id, "doctor");
    return res.status(200).json({
      success: true,
      message: "Doctor session verified",
      data: {
        token,
        role: "doctor",
        doctor,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const result = await query(
      `SELECT id, uhid, name, email, firebase_uid, auth_provider, phone, gender, dob, address, image, created_at, updated_at
       FROM users WHERE id = $1`,
      [req.auth.sub]
    );
    if (result.rowCount === 0) {
      throw new AppError("Patient account not found", 404);
    }
    return res.status(200).json({
      success: true,
      message: "Profile fetched",
      data: { user: mapUserRow(result.rows[0]) },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMe(req, res, next) {
  try {
    const existingRes = await query(
      `SELECT id, name, phone, gender, dob, address, image FROM users WHERE id = $1`,
      [req.auth.sub]
    );
    if (existingRes.rowCount === 0) {
      throw new AppError("Patient account not found", 404);
    }
    const existing = existingRes.rows[0];
    const { name, phone, gender, dob, address, image } = req.body;

    const nextAddress =
      address !== undefined
        ? {
            line1:
              address.line1 !== undefined
                ? address.line1
                : existing.address?.line1 || "",
            line2:
              address.line2 !== undefined
                ? address.line2
                : existing.address?.line2 || "",
          }
        : existing.address;

    const updated = await query(
      `UPDATE users
       SET name = $1, phone = $2, gender = $3, dob = $4, address = $5::jsonb, image = $6, updated_at = NOW()
       WHERE id = $7
       RETURNING id, uhid, name, email, firebase_uid, auth_provider, phone, gender, dob, address, image, created_at, updated_at`,
      [
        name ?? existing.name,
        phone ?? existing.phone,
        gender ?? existing.gender,
        dob ?? existing.dob,
        JSON.stringify(nextAddress),
        image ?? existing.image,
        req.auth.sub,
      ]
    );

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: { user: mapUserRow(updated.rows[0]) },
    });
  } catch (err) {
    return next(err);
  }
}
