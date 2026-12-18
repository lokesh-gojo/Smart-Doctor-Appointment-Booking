import assert from "node:assert/strict";
import http from "node:http";

// Configure test environment before importing app/db modules
process.env.JWT_SECRET =
  process.env.JWT_SECRET || "test_jwt_secret_64_chars_long_1234567890abcdef1234567890abcdef";
process.env.JWT_EXPIRES_IN = "7d";
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@mediqueue.com";
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Admin@123";
process.env.RAZORPAY_KEY_ID = "";
process.env.RAZORPAY_KEY_SECRET = "";
process.env.AUTH_RATE_LIMIT_MAX = "500";
if (!process.env.MONGO_URI) {
  process.env.USE_IN_MEMORY_DB = "true";
}

import { connectDB, disconnectDB } from "../config/db.js";
import { createApp } from "../server.js";
import { seedDatabase, getLocalDateString } from "../seeds/seedData.js";

async function request(baseUrl, path, { method = "GET", token, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

async function runSmokeTests() {
  console.log("1. Connecting to MongoDB and running idempotent seed...");
  await connectDB();

  const firstSeed = await seedDatabase();
  const secondSeed = await seedDatabase();
  assert.equal(firstSeed.doctorsCount, 10, "Expected 10 seeded doctors");
  assert.equal(secondSeed.doctorsCount, 10, "Idempotent re-seed should keep 10 doctors");

  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    console.log("2. Checking /health...");
    const health = await request(baseUrl, "/health");
    assert.equal(health.status, 200);
    assert.equal(health.json.status, "ok");

    console.log("3. Checking public doctors list & no passwordHash leakage...");
    const docsRes = await request(baseUrl, "/api/doctors");
    assert.equal(docsRes.status, 200);
    assert.equal(docsRes.json.data.doctors.length, 10);
    assert.equal(docsRes.json.data.doctors[0].passwordHash, undefined);
    const primaryDoctor = docsRes.json.data.doctors[0];

    console.log("4. Logging in Patient, Doctor, and Admin...");
    const patLogin = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: "patient@mediqueue.com", password: "Patient@123" },
    });
    assert.equal(patLogin.status, 200);
    const patientToken = patLogin.json.data.token;

    const docLogin = await request(baseUrl, "/api/auth/doctor-login", {
      method: "POST",
      body: { email: "richard.james@mediqueue.com", password: "Doctor@123" },
    });
    assert.equal(docLogin.status, 200);
    const doctorToken = docLogin.json.data.token;

    const admLogin = await request(baseUrl, "/api/auth/admin-login", {
      method: "POST",
      body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
    });
    assert.equal(admLogin.status, 200);
    const adminToken = admLogin.json.data.token;

    console.log("5. Verifying RBAC 401 & 403 enforcement...");
    const unauthRes = await request(baseUrl, "/api/appointments/my");
    assert.equal(unauthRes.status, 401);

    const patAdminRes = await request(baseUrl, "/api/admin/dashboard", {
      token: patientToken,
    });
    assert.equal(patAdminRes.status, 403);

    const patQueueAdvance = await request(baseUrl, "/api/queue/advance", {
      method: "PATCH",
      token: patientToken,
      body: { slotDate: getLocalDateString() },
    });
    assert.equal(patQueueAdvance.status, 403);

    const docAdminRes = await request(baseUrl, "/api/admin/doctors", {
      token: doctorToken,
    });
    assert.equal(docAdminRes.status, 403);

    // Reject forged Firebase ID token with 401
    process.env.FIREBASE_PROJECT_ID =
      process.env.FIREBASE_PROJECT_ID || "project-f005e1ae-34cf-4bd5-b83";
    const badFirebaseRes = await request(baseUrl, "/api/auth/firebase-login", {
      method: "POST",
      body: { idToken: "eyJhbGciOiJSUzI1NiIsImtpZCI6ImZha2UifQ.eyJzdWIiOiIxMjMifQ.fake" },
    });
    assert.equal(badFirebaseRes.status, 401);

    console.log("6. Verifying booking, token generation & double-booking 409...");
    const today = getLocalDateString();
    const bookRes = await request(baseUrl, "/api/appointments/book", {
      method: "POST",
      token: patientToken,
      body: {
        doctorId: primaryDoctor._id,
        slotDate: today,
        slotTime: "11:30 am",
      },
    });
    assert.equal(bookRes.status, 201);
    assert.equal(bookRes.json.data.tokenNumber, 4);
    const appt4Id = bookRes.json.data.appointment._id;

    const doubleBookRes = await request(baseUrl, "/api/appointments/book", {
      method: "POST",
      token: patientToken,
      body: {
        doctorId: primaryDoctor._id,
        slotDate: today,
        slotTime: "11:30 am",
      },
    });
    assert.equal(doubleBookRes.status, 409);

    console.log("7. Verifying Mock Razorpay payment flow...");
    const orderRes = await request(baseUrl, "/api/payments/create-order", {
      method: "POST",
      token: patientToken,
      body: { appointmentId: appt4Id },
    });
    assert.equal(orderRes.status, 200);
    assert.equal(orderRes.json.data.mockMode, true);

    const verifyRes = await request(baseUrl, "/api/payments/verify", {
      method: "POST",
      token: patientToken,
      body: {
        appointmentId: appt4Id,
        razorpay_order_id: orderRes.json.data.order.id,
        mockMode: true,
      },
    });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.json.data.appointment.paymentStatus, "PAID");

    console.log("8. Verifying live queue calculation, delay, advance & no-show...");
    let qStatus = await request(baseUrl, `/api/queue/status/${appt4Id}`, {
      token: patientToken,
    });
    assert.equal(qStatus.status, 200);
    assert.equal(qStatus.json.data.patientsAhead, 3);
    assert.equal(
      qStatus.json.data.estimatedWaitMins,
      3 * primaryDoctor.avgConsultMins
    );

    const delayRes = await request(baseUrl, "/api/queue/delay", {
      method: "PATCH",
      token: doctorToken,
      body: { slotDate: today, delayMinutes: 10 },
    });
    assert.equal(delayRes.status, 200);

    qStatus = await request(baseUrl, `/api/queue/status/${appt4Id}`, {
      token: patientToken,
    });
    assert.equal(qStatus.json.data.delayMinutes, 10);
    assert.equal(
      qStatus.json.data.estimatedWaitMins,
      3 * primaryDoctor.avgConsultMins + 10
    );

    const advanceRes = await request(baseUrl, "/api/queue/advance", {
      method: "PATCH",
      token: doctorToken,
      body: { slotDate: today },
    });
    assert.equal(advanceRes.status, 200);
    assert.equal(advanceRes.json.data.queueState.currentToken, 1);

    qStatus = await request(baseUrl, `/api/queue/status/${appt4Id}`, {
      token: patientToken,
    });
    assert.equal(qStatus.json.data.currentToken, 1);
    assert.equal(qStatus.json.data.patientsAhead, 2);

    // Fetch doctor's queue to get Token #2 ID and mark No-Show
    const docQueueRes = await request(
      baseUrl,
      `/api/queue/doctor/${primaryDoctor._id}/${today}`,
      { token: doctorToken }
    );
    assert.equal(docQueueRes.status, 200);
    const token2Appt = docQueueRes.json.data.appointments.find(
      (a) => a.tokenNumber === 2
    );
    assert.ok(token2Appt, "Token #2 should exist");

    const noShowRes = await request(
      baseUrl,
      `/api/queue/no-show/${token2Appt._id}`,
      {
        method: "PATCH",
        token: doctorToken,
      }
    );
    assert.equal(noShowRes.status, 200);

    qStatus = await request(baseUrl, `/api/queue/status/${appt4Id}`, {
      token: patientToken,
    });
    assert.equal(qStatus.json.data.patientsAhead, 1);

    console.log("9. Verifying cancellation, refund & slot release for re-booking...");
    const cancelRes = await request(
      baseUrl,
      `/api/appointments/${appt4Id}/cancel`,
      {
        method: "PATCH",
        token: patientToken,
      }
    );
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.json.data.appointment.queueStatus, "CANCELLED");
    assert.equal(cancelRes.json.data.appointment.paymentStatus, "REFUNDED");

    const rebookRes = await request(baseUrl, "/api/appointments/book", {
      method: "POST",
      token: patientToken,
      body: {
        doctorId: primaryDoctor._id,
        slotDate: today,
        slotTime: "11:30 am",
      },
    });
    assert.equal(rebookRes.status, 201);
    assert.equal(rebookRes.json.data.tokenNumber, 5);

    console.log("10. Verifying admin availability toggle & doctor dashboard...");
    const toggleOff = await request(
      baseUrl,
      `/api/admin/doctors/${primaryDoctor._id}/availability`,
      {
        method: "PATCH",
        token: adminToken,
        body: { available: false },
      }
    );
    assert.equal(toggleOff.status, 200);
    assert.equal(toggleOff.json.data.doctor.available, false);

    const bookUnavailable = await request(baseUrl, "/api/appointments/book", {
      method: "POST",
      token: patientToken,
      body: {
        doctorId: primaryDoctor._id,
        slotDate: today,
        slotTime: "12:00 pm",
      },
    });
    assert.equal(bookUnavailable.status, 400);

    const toggleOn = await request(
      baseUrl,
      `/api/admin/doctors/${primaryDoctor._id}/availability`,
      {
        method: "PATCH",
        token: adminToken,
        body: { available: true },
      }
    );
    assert.equal(toggleOn.status, 200);
    assert.equal(toggleOn.json.data.doctor.available, true);

    const docDash = await request(baseUrl, "/api/doctor/dashboard", {
      token: doctorToken,
    });
    assert.equal(docDash.status, 200);
    assert.ok(docDash.json.data.earnings > 0);

    console.log("11. Verifying walk-in token, reschedule, lobby display, notes & rating...");
    // Walk-in token for today
    const walkInRes = await request(baseUrl, "/api/queue/walk-in", {
      method: "POST",
      token: doctorToken,
      body: {
        slotDate: today,
        walkInName: "Ramesh Walkin",
        walkInPhone: "9898989898",
        reason: "Fever check",
      },
    });
    assert.equal(walkInRes.status, 201);
    assert.equal(walkInRes.json.data.tokenNumber, 6);

    // Public lobby display hides email/phone and shows masked names
    const lobbyRes = await request(
      baseUrl,
      `/api/queue/display/${primaryDoctor._id}/${today}`
    );
    assert.equal(lobbyRes.status, 200);
    const walkInToken = lobbyRes.json.data.tokens.find((t) => t.tokenNumber === 6);
    assert.equal(walkInToken.maskedName, "Ramesh W.");
    assert.equal(walkInToken.email, undefined);
    assert.equal(walkInToken.phone, undefined);

    // Book & pay a fresh slot, then reschedule to next day (must preserve PAID status)
    const tomorrow = getLocalDateString(new Date(Date.now() + 86400000));
    const preReschedBook = await request(baseUrl, "/api/appointments/book", {
      method: "POST",
      token: patientToken,
      body: {
        doctorId: primaryDoctor._id,
        slotDate: today,
        slotTime: "04:00 pm",
        reason: "Annual checkup",
      },
    });
    assert.equal(preReschedBook.status, 201);
    const reschedId = preReschedBook.json.data.appointment._id;

    const ord2 = await request(baseUrl, "/api/payments/create-order", {
      method: "POST",
      token: patientToken,
      body: { appointmentId: reschedId },
    });
    await request(baseUrl, "/api/payments/verify", {
      method: "POST",
      token: patientToken,
      body: {
        appointmentId: reschedId,
        razorpay_order_id: ord2.json.data.order.id,
        mockMode: true,
      },
    });

    const reschedRes = await request(
      baseUrl,
      `/api/appointments/${reschedId}/reschedule`,
      {
        method: "PATCH",
        token: patientToken,
        body: { slotDate: tomorrow, slotTime: "10:00 am" },
      }
    );
    assert.equal(reschedRes.status, 200);
    assert.equal(reschedRes.json.data.appointment.slotDate, tomorrow);
    assert.equal(reschedRes.json.data.appointment.paymentStatus, "PAID");

    // Old slot 04:00 pm on today should be freed for re-booking
    const freedSlotBook = await request(baseUrl, "/api/appointments/book", {
      method: "POST",
      token: patientToken,
      body: {
        doctorId: primaryDoctor._id,
        slotDate: today,
        slotTime: "04:00 pm",
      },
    });
    assert.equal(freedSlotBook.status, 201);

    // Doctor completes appointment with consultation notes, then patient rates it
    const completeRes = await request(
      baseUrl,
      `/api/doctor/appointments/${reschedId}/complete`,
      {
        method: "PATCH",
        token: doctorToken,
        body: { consultationNotes: "Prescribed Vitamin D3 once weekly for 8 weeks." },
      }
    );
    assert.equal(completeRes.status, 200);
    assert.ok(completeRes.json.data.appointment.consultationNotes.includes("Vitamin D3"));

    const reviewRes = await request(
      baseUrl,
      `/api/appointments/${reschedId}/review`,
      {
        method: "POST",
        token: patientToken,
        body: { rating: 5, reviewText: "Very attentive and clear advice." },
      }
    );
    assert.equal(reviewRes.status, 200);
    assert.equal(reviewRes.json.data.ratingAvg, 5);
    assert.equal(reviewRes.json.data.ratingCount, 1);

    const docDetailRes = await request(baseUrl, `/api/doctors/${primaryDoctor._id}`);
    assert.equal(docDetailRes.status, 200);
    assert.equal(docDetailRes.json.data.reviews.length, 1);
    assert.equal(docDetailRes.json.data.reviews[0].rating, 5);
    assert.equal(docDetailRes.json.data.reviews[0].patientName, "Aarav V.");

    // Verify SSE stream endpoint sends initial status event
    const sseController = new AbortController();
    const sseRes = await fetch(
      `${baseUrl}/api/queue/stream/${freedSlotBook.json.data.appointment._id}?token=${encodeURIComponent(patientToken)}`,
      { signal: sseController.signal }
    );
    assert.equal(sseRes.status, 200);
    const reader = sseRes.body.getReader();
    const firstChunk = await reader.read();
    const chunkText = new TextDecoder().decode(firstChunk.value);
    assert.ok(chunkText.includes("event: status"), "SSE should emit status event");
    sseController.abort();

    console.log("ALL SMOKE TESTS PASSED SUCCESSFULLY!");
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await disconnectDB();
  }
}

runSmokeTests().catch((err) => {
  console.error("Smoke test failed:", err);
  process.exit(1);
});
