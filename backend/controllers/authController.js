import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Doctor from "../models/Doctor.js";
import { AppError } from "../middleware/errorHandler.js";
import { verifyFirebaseIdToken } from "../config/firebaseAdmin.js";

function signToken(sub, role) {
  return jwt.sign({ sub, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

function sanitizeUser(user) {
  const obj = user.toObject ? user.toObject() : { ...user };
  delete obj.passwordHash;
  return obj;
}

function sanitizeDoctor(doctor) {
  const obj = doctor.toObject ? doctor.toObject() : { ...doctor };
  delete obj.passwordHash;
  return obj;
}

export async function register(req, res, next) {
  try {
    const { name, email, password, phone } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError("An account with this email already exists", 409);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      phone: phone || "",
    });

    const token = signToken(user._id.toString(), "patient");

    return res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: {
        token,
        role: "patient",
        user: sanitizeUser(user),
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user || !user.passwordHash) {
      throw new AppError("Invalid email or password", 401);
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError("Invalid email or password", 401);
    }

    const token = signToken(user._id.toString(), "patient");

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        token,
        role: "patient",
        user: sanitizeUser(user),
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
    if (!decoded?.email) {
      throw new AppError("Firebase account must have a verified email", 400);
    }

    const email = decoded.email.toLowerCase();
    let user = await User.findOne({
      $or: [{ firebaseUid: decoded.uid }, { email }],
    });

    if (!user) {
      user = await User.create({
        name: decoded.name || email.split("@")[0],
        email,
        firebaseUid: decoded.uid,
        authProvider: "firebase",
        image: decoded.picture || "",
      });
    } else if (!user.firebaseUid) {
      user.firebaseUid = decoded.uid;
      if (!user.image && decoded.picture) {
        user.image = decoded.picture;
      }
      await user.save();
    }

    const token = signToken(user._id.toString(), "patient");

    return res.status(200).json({
      success: true,
      message: "Firebase login successful",
      data: {
        token,
        role: "patient",
        user: sanitizeUser(user),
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
    const doctor = await Doctor.findOne({ email }).select("+passwordHash");
    if (!doctor) {
      throw new AppError("Invalid doctor email or password", 401);
    }

    const valid = await bcrypt.compare(password, doctor.passwordHash);
    if (!valid) {
      throw new AppError("Invalid doctor email or password", 401);
    }

    const token = signToken(doctor._id.toString(), "doctor");

    return res.status(200).json({
      success: true,
      message: "Doctor login successful",
      data: {
        token,
        role: "doctor",
        doctor: sanitizeDoctor(doctor),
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

    if (email.toLowerCase() !== expectedEmail || password !== expectedPassword) {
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

export async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.auth.sub);
    if (!user) {
      throw new AppError("Patient account not found", 404);
    }
    return res.status(200).json({
      success: true,
      message: "Profile fetched",
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMe(req, res, next) {
  try {
    const updates = {};
    const { name, phone, gender, dob, address, image } = req.body;

    if (name !== undefined) updates.name = name;
    if (phone !== undefined) updates.phone = phone;
    if (gender !== undefined) updates.gender = gender;
    if (dob !== undefined) updates.dob = dob;
    if (image !== undefined) updates.image = image;
    if (address !== undefined) {
      const existing = await User.findById(req.auth.sub);
      if (!existing) {
        throw new AppError("Patient account not found", 404);
      }
      updates.address = {
        line1: address.line1 !== undefined ? address.line1 : existing.address?.line1 || "",
        line2: address.line2 !== undefined ? address.line2 : existing.address?.line2 || "",
      };
    }

    const user = await User.findByIdAndUpdate(
      req.auth.sub,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!user) {
      throw new AppError("Patient account not found", 404);
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}
