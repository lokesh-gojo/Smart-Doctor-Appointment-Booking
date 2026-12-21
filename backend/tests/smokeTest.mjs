import "../config/env.js";
import assert from "node:assert/strict";
import http from "node:http";

process.env.JWT_SECRET =
  process.env.JWT_SECRET ||
  "test_jwt_secret_64_chars_long_1234567890abcdef1234567890abcdef";
process.env.JWT_EXPIRES_IN = "7d";
process.env.ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@mediqueue.com";
process.env.ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "Admin@123";
process.env.RAZORPAY_KEY_ID = "";
process.env.RAZORPAY_KEY_SECRET = "";
process.env.RAZORPAY_PAYMENT_LINK_URL = "";
process.env.AUTH_RATE_LIMIT_MAX = "500";
process.env.FIREBASE_PROJECT_ID =
  process.env.FIREBASE_PROJECT_ID || "project-f005e1ae-34cf-4bd5-b83";

import { functionBaseUrl } from "@neon/env";
import { connectDB, disconnectDB } from "../config/db.js";
import { query } from "../db/postgres.js";
import { createApp } from "../server.js";
import { seedDatabase } from "../seeds/seedData.js";
import { deleteObject } from "../services/storageService.js";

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

async function cleanupTestDate(doctorId, slotDate) {
  await query("DELETE FROM appointments WHERE doctor_id = $1 AND slot_date = $2", [
    doctorId,
    slotDate,
  ]);
  await query("DELETE FROM queue_states WHERE doctor_id = $1 AND slot_date = $2", [
    doctorId,
    slotDate,
  ]);
  const docRes = await query("SELECT slots_booked FROM doctors WHERE id = $1", [
    doctorId,
  ]);
  if (docRes.rowCount > 0) {
    const slots = { ...(docRes.rows[0].slots_booked || {}) };
    delete slots[slotDate];
    await query("UPDATE doctors SET slots_booked = $1::jsonb WHERE id = $2", [
      JSON.stringify(slots),
      doctorId,
    ]);
  }
}

async function runSmokeTests() {
  console.log("1. Connecting to Neon Lakebase Postgres and running idempotent seed...");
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

  const TEST_DATE = "2099-01-15";
  const TEST_DATE_2 = "2099-01-16";
  let primaryDoctorId = null;
  let uploadedObjectKey = null;

  try {
    console.log("2. Checking /health...");
    const health = await request(baseUrl, "/health");
    assert.equal(health.status, 200);
    assert.equal(health.json.status, "ok");
    assert.equal(health.json.database, "neon-lakebase-postgres");
    assert.equal(health.json.objectStorageConfigured, true);

    console.log("3. Checking public doctors list & no passwordHash leakage...");
    const docsRes = await request(baseUrl, "/api/doctors");
    assert.equal(docsRes.status, 200);
    assert.equal(docsRes.json.data.doctors.length >= 10, true);
    assert.equal(docsRes.json.data.doctors[0].passwordHash, undefined);
    const primaryDoctor = docsRes.json.data.doctors.find(
      (d) => d.email === "richard.james@mediqueue.com"
    );
    assert.ok(primaryDoctor, "Primary seeded doctor should exist");
    primaryDoctorId = primaryDoctor._id;

    // Reset isolated test dates before running
    await cleanupTestDate(primaryDoctorId, TEST_DATE);
    await cleanupTestDate(primaryDoctorId, TEST_DATE_2);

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

    console.log("5. Verifying RBAC 401/403 & Firebase token rejection...");
    const unauthRes = await request(baseUrl, "/api/appointments/my");
    assert.equal(unauthRes.status, 401);

    const patAdminRes = await request(baseUrl, "/api/admin/dashboard", {
      token: patientToken,
    });
    assert.equal(patAdminRes.status, 403);

    const badFirebaseRes = await request(baseUrl, "/api/auth/firebase-login", {
      method: "POST",
      body: {
        idToken:
          "eyJhbGciOiJSUzI1NiIsImtpZCI6ImZha2UifQ.eyJzdWIiOiIxMjMifQ.fake",
      },
    });
    assert.equal(badFirebaseRes.status, 401);

    console.log("6. Verifying booking, token generation & double-booking 409...");
    const b1 = await request(baseUrl, "/api/appointments/book", {
      method: "POST",
      token: patientToken,
      body: { doctorId: primaryDoctorId, slotDate: TEST_DATE, slotTime: "10:00 am" },
    });
    assert.equal(b1.status, 201);
    assert.equal(b1.json.data.tokenNumber, 1);

    const b2 = await request(baseUrl, "/api/appointments/book", {
      method: "POST",
      token: patientToken,
      body: { doctorId: primaryDoctorId, slotDate: TEST_DATE, slotTime: "10:30 am" },
    });
    assert.equal(b2.status, 201);
    assert.equal(b2.json.data.tokenNumber, 2);

    const b3 = await request(baseUrl, "/api/appointments/book", {
      method: "POST",
      token: patientToken,
      body: { doctorId: primaryDoctorId, slotDate: TEST_DATE, slotTime: "11:00 am" },
    });
    assert.equal(b3.status, 201);
    assert.equal(b3.json.data.tokenNumber, 3);

    const b4 = await request(baseUrl, "/api/appointments/book", {
      method: "POST",
      token: patientToken,
      body: { doctorId: primaryDoctorId, slotDate: TEST_DATE, slotTime: "11:30 am" },
    });
    assert.equal(b4.status, 201);
    assert.equal(b4.json.data.tokenNumber, 4);
    const appt4Id = b4.json.data.appointment._id;

    const doubleBookRes = await request(baseUrl, "/api/appointments/book", {
      method: "POST",
      token: patientToken,
      body: { doctorId: primaryDoctorId, slotDate: TEST_DATE, slotTime: "11:30 am" },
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

    console.log("7b. Verifying Razorpay Payment Link flow & admin verification...");
    const appt3Id = b3.json.data.appointment._id;
    process.env.RAZORPAY_PAYMENT_LINK_URL = "https://rzp.io/rzp/Js9ym04";
    process.env.RAZORPAY_PAYMENT_LINK_AMOUNT = "10";
    process.env.RAZORPAY_PAYMENT_LINK_MODE = "live";

    const linkOrderRes = await request(baseUrl, "/api/payments/create-order", {
      method: "POST",
      token: patientToken,
      body: { appointmentId: appt3Id },
    });
    assert.equal(linkOrderRes.status, 200);
    assert.equal(linkOrderRes.json.data.paymentMode, "payment_link");
    assert.equal(linkOrderRes.json.data.paymentLinkUrl, "https://rzp.io/rzp/Js9ym04");
    assert.equal(linkOrderRes.json.data.linkAmount, 10);

    const linkVerifyRes = await request(baseUrl, "/api/payments/verify", {
      method: "POST",
      token: patientToken,
      body: {
        appointmentId: appt3Id,
        razorpay_order_id: linkOrderRes.json.data.order.id,
        paymentReference: "pay_TestRef12345",
      },
    });
    assert.equal(linkVerifyRes.status, 200);
    assert.equal(linkVerifyRes.json.data.verificationPending, true);
    assert.equal(linkVerifyRes.json.data.appointment.paymentStatus, "PENDING");
    assert.equal(
      linkVerifyRes.json.data.appointment.razorpayPaymentId,
      "pay_TestRef12345"
    );

    const nonAdminVerifyRes = await request(
      baseUrl,
      `/api/admin/appointments/${appt3Id}/verify-payment`,
      { method: "PATCH", token: patientToken, body: { paymentStatus: "PAID" } }
    );
    assert.equal(nonAdminVerifyRes.status, 403);

    const adminVerifyRes = await request(
      baseUrl,
      `/api/admin/appointments/${appt3Id}/verify-payment`,
      { method: "PATCH", token: adminToken, body: { paymentStatus: "PAID" } }
    );
    assert.equal(adminVerifyRes.status, 200);
    assert.equal(adminVerifyRes.json.data.appointment.paymentStatus, "PAID");

    process.env.RAZORPAY_PAYMENT_LINK_URL = "";

    console.log("8. Verifying Neon Object Storage upload & presigned download...");
    const sampleReportText = "MediQueue Lab Report: Hemoglobin 14.2 g/dL - Normal";
    const uploadRes = await request(
      baseUrl,
      `/api/appointments/${appt4Id}/attachment`,
      {
        method: "POST",
        token: patientToken,
        body: {
          fileName: "cbc-report.txt",
          contentType: "text/plain",
          contentBase64: Buffer.from(sampleReportText).toString("base64"),
        },
      }
    );
    assert.equal(uploadRes.status, 200);
    uploadedObjectKey = uploadRes.json.data.attachmentKey;
    assert.ok(uploadedObjectKey.startsWith(`appointments/${appt4Id}/`));

    const dlMetaRes = await request(
      baseUrl,
      `/api/appointments/${appt4Id}/attachment`,
      { token: doctorToken }
    );
    assert.equal(dlMetaRes.status, 200);
    const dlFetch = await fetch(dlMetaRes.json.data.url);
    assert.equal(dlFetch.status, 200);
    assert.equal(await dlFetch.text(), sampleReportText);

    console.log("9. Verifying live queue calculation, delay, advance & no-show...");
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
      body: { slotDate: TEST_DATE, delayMinutes: 10 },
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
      body: { slotDate: TEST_DATE },
    });
    assert.equal(advanceRes.status, 200);
    assert.equal(advanceRes.json.data.queueState.currentToken, 1);

    const noShowRes = await request(
      baseUrl,
      `/api/queue/no-show/${b2.json.data.appointment._id}`,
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

    console.log("10. Verifying deployed Neon Function (`queue`) against Lakebase Postgres...");
    const fnUrl = health.json.neonFunctionUrl || functionBaseUrl("queue");
    const fnHealthRes = await fetch(`${fnUrl}/health`);
    assert.equal(fnHealthRes.status, 200);
    const fnHealthJson = await fnHealthRes.json();
    assert.equal(fnHealthJson.status, "ok");

    const fnDisplayRes = await fetch(
      `${fnUrl}/display/${primaryDoctorId}/${TEST_DATE}`
    );
    assert.equal(fnDisplayRes.status, 200);
    const fnDisplayJson = await fnDisplayRes.json();
    assert.equal(fnDisplayJson.data.queueState.currentToken, 1);
    assert.equal(fnDisplayJson.data.queueState.delayMinutes, 10);
    assert.ok(fnDisplayJson.data.tokens.some((t) => t.tokenNumber === 4));

    console.log("11. Verifying cancellation, refund, reschedule & walk-in...");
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
      body: { doctorId: primaryDoctorId, slotDate: TEST_DATE, slotTime: "11:30 am" },
    });
    assert.equal(rebookRes.status, 201);
    const rebookId = rebookRes.json.data.appointment._id;

    const reschedRes = await request(
      baseUrl,
      `/api/appointments/${rebookId}/reschedule`,
      {
        method: "PATCH",
        token: patientToken,
        body: { slotDate: TEST_DATE_2, slotTime: "10:00 am" },
      }
    );
    assert.equal(reschedRes.status, 200);
    assert.equal(reschedRes.json.data.appointment.slotDate, TEST_DATE_2);

    const walkInRes = await request(baseUrl, "/api/queue/walk-in", {
      method: "POST",
      token: doctorToken,
      body: {
        slotDate: TEST_DATE,
        walkInName: "Ramesh Walkin",
        walkInPhone: "9898989898",
        reason: "Fever check",
      },
    });
    assert.equal(walkInRes.status, 201);
    assert.equal(walkInRes.json.data.appointment.checkedIn, true);

    console.log("11b. Verifying Check-In, Re-Queue No-Show, Urgent Priority & Call-Specific-Token...");
    const b3Id = b3.json.data.appointment._id;
    const b2Id = b2.json.data.appointment._id;

    const checkInRes = await request(baseUrl, `/api/queue/check-in/${b3Id}`, {
      method: "PATCH",
      token: patientToken,
      body: { checkedIn: true },
    });
    assert.equal(checkInRes.status, 200);
    assert.equal(checkInRes.json.data.appointment.checkedIn, true);

    const requeueRes = await request(baseUrl, `/api/queue/requeue/${b2Id}`, {
      method: "PATCH",
      token: doctorToken,
    });
    assert.equal(requeueRes.status, 200);
    assert.equal(requeueRes.json.data.appointment.queueStatus, "WAITING");

    const urgentWalkInRes = await request(baseUrl, "/api/queue/walk-in", {
      method: "POST",
      token: doctorToken,
      body: {
        slotDate: TEST_DATE,
        walkInName: "Urgent Walkin",
        walkInPhone: "9111111111",
        reason: "Acute pain",
        priorityLevel: "URGENT",
      },
    });
    assert.equal(urgentWalkInRes.status, 201);
    assert.equal(urgentWalkInRes.json.data.appointment.priorityLevel, "URGENT");

    const urgentStatusRes = await request(
      baseUrl,
      `/api/queue/status/${urgentWalkInRes.json.data.appointment._id}`,
      { token: doctorToken }
    );
    assert.equal(urgentStatusRes.status, 200);
    assert.equal(urgentStatusRes.json.data.patientsAhead, 0);

    const normalStatusRes = await request(baseUrl, `/api/queue/status/${b3Id}`, {
      token: patientToken,
    });
    assert.equal(normalStatusRes.status, 200);
    assert.equal(normalStatusRes.json.data.patientsAhead, 2);

    const prioUpRes = await request(baseUrl, `/api/queue/priority/${b3Id}`, {
      method: "PATCH",
      token: doctorToken,
      body: { priorityLevel: "URGENT" },
    });
    assert.equal(prioUpRes.status, 200);
    assert.equal(prioUpRes.json.data.appointment.priorityLevel, "URGENT");

    const prioDownRes = await request(baseUrl, `/api/queue/priority/${b3Id}`, {
      method: "PATCH",
      token: doctorToken,
      body: { priorityLevel: "NORMAL" },
    });
    assert.equal(prioDownRes.status, 200);
    assert.equal(prioDownRes.json.data.appointment.priorityLevel, "NORMAL");

    const callSpecificRes = await request(baseUrl, `/api/queue/call/${b2Id}`, {
      method: "PATCH",
      token: doctorToken,
    });
    assert.equal(callSpecificRes.status, 200);
    assert.equal(callSpecificRes.json.data.queueState.currentToken, 2);
    assert.equal(callSpecificRes.json.data.activeAppointment.queueStatus, "IN_PROGRESS");

    console.log("12. Verifying SSE stream & admin availability toggle...");
    const sseController = new AbortController();
    const sseRes = await fetch(
      `${baseUrl}/api/queue/stream/${b3.json.data.appointment._id}?token=${encodeURIComponent(
        patientToken
      )}`,
      { signal: sseController.signal }
    );
    assert.equal(sseRes.status, 200);
    const reader = sseRes.body.getReader();
    const firstChunk = await reader.read();
    const chunkText = new TextDecoder().decode(firstChunk.value);
    assert.ok(chunkText.includes("event: status"), "SSE should emit status event");
    sseController.abort();

    const toggleOff = await request(
      baseUrl,
      `/api/admin/doctors/${primaryDoctorId}/availability`,
      { method: "PATCH", token: adminToken, body: { available: false } }
    );
    assert.equal(toggleOff.status, 200);
    assert.equal(toggleOff.json.data.doctor.available, false);

    const toggleOn = await request(
      baseUrl,
      `/api/admin/doctors/${primaryDoctorId}/availability`,
      { method: "PATCH", token: adminToken, body: { available: true } }
    );
    assert.equal(toggleOn.status, 200);
    assert.equal(toggleOn.json.data.doctor.available, true);

    console.log("ALL NEON END-TO-END SMOKE TESTS PASSED SUCCESSFULLY!");
  } finally {
    if (uploadedObjectKey) {
      try {
        await deleteObject(uploadedObjectKey);
      } catch {
        // Ignore cleanup failure
      }
    }
    if (primaryDoctorId) {
      try {
        await cleanupTestDate(primaryDoctorId, TEST_DATE);
        await cleanupTestDate(primaryDoctorId, TEST_DATE_2);
      } catch {
        // Ignore cleanup failure
      }
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectDB();
  }
}

runSmokeTests().catch((err) => {
  console.error("Smoke test failed:", err);
  process.exit(1);
});
