import "../config/env.js";
import assert from "node:assert/strict";
import { createRealtimeClient } from "@neon/realtime/client";
import { connectDB, disconnectDB } from "../config/db.js";
import { query } from "../db/postgres.js";

const BASE_URL = process.env.API_BASE_URL || "http://localhost:4000";
const TEST_DATE = "2099-02-01";

async function apiJson(path, { method = "GET", token, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

async function runRealtimeProof() {
  assert.ok(process.env.NEON_REALTIME_URL, "NEON_REALTIME_URL must be set in .env.local");
  assert.ok(process.env.NEON_REALTIME_SECRET, "NEON_REALTIME_SECRET must be set in .env.local");

  await connectDB();

  let insertedId = null;
  const rtClient = createRealtimeClient({
    url: process.env.NEON_REALTIME_URL,
  });

  try {
    console.log("1. Logging in Patient and Doctor against live backend API...");
    const patientLogin = await apiJson("/api/auth/login", {
      method: "POST",
      body: { email: "patient@mediqueue.com", password: "Patient@123" },
    });
    assert.equal(patientLogin.status, 200);
    const patientToken = patientLogin.json.data.token;

    const doctorLogin = await apiJson("/api/auth/doctor-login", {
      method: "POST",
      body: { email: "richard.james@mediqueue.com", password: "Doctor@123" },
    });
    assert.equal(doctorLogin.status, 200);
    const doctorToken = doctorLogin.json.data.token;
    const doctorId = doctorLogin.json.data.doctor?._id || doctorLogin.json.data.user?.id;
    assert.ok(doctorId, "Expected doctorId from doctor-login");

    console.log("2. Sealing live query on the server (/api/realtime/announcements/live)...");
    const sealRes = await apiJson("/api/realtime/announcements/live", {
      method: "POST",
      token: patientToken,
      body: { doctorId, slotDate: TEST_DATE },
    });
    assert.equal(sealRes.status, 200);
    const sealedQuery = sealRes.json;
    assert.ok(sealedQuery.capability, "Sealed query must include capability");
    assert.ok(sealedQuery.expiresAt > Date.now(), "Sealed query must have future expiresAt");
    assert.ok(sealedQuery.queryFingerprint, "Sealed query must include queryFingerprint");
    console.log("   Sealed query ready:", {
      queryFingerprint: sealedQuery.queryFingerprint,
      expiresAt: new Date(sealedQuery.expiresAt).toISOString(),
    });

    console.log("3. Subscribing via @neon/realtime/client...");
    const subscription = rtClient.subscribe(sealedQuery);

    const events = [];
    let resolveLive;
    let rejectLive;
    const liveReady = new Promise((resolve, reject) => {
      resolveLive = resolve;
      rejectLive = reject;
    });

    const timer = setTimeout(() => {
      rejectLive(new Error("Timed out waiting for Neon Realtime subscription to reach live status"));
    }, 15_000);

    subscription.onStateChange((state) => {
      if (state.status === "live") {
        clearTimeout(timer);
        resolveLive();
      } else if (state.status === "error") {
        clearTimeout(timer);
        rejectLive(state.error || new Error("Neon Realtime subscription entered error state"));
      }
    });

    let resolveRowReceived;
    const rowReceived = new Promise((resolve) => {
      resolveRowReceived = resolve;
    });

    const uniqueTitle = `Live Queue Proof ${Date.now()}`;

    subscription.onChange((snapshot) => {
      events.push({
        status: snapshot.status,
        rowCount: snapshot.data?.length ?? null,
      });
      const match = snapshot.data?.find((row) => row.title === uniqueTitle);
      if (match) {
        resolveRowReceived(match);
      }
    });

    await liveReady;
    console.log("   Subscription status is LIVE. Initial rows:", subscription.getSnapshot().data?.length ?? 0);

    console.log("4. Inserting a real row into queue_announcements via POST /api/realtime/announcements...");
    const writeRes = await apiJson("/api/realtime/announcements", {
      method: "POST",
      token: doctorToken,
      body: {
        slotDate: TEST_DATE,
        title: uniqueTitle,
        message: "Doctor has resumed consultations in Room 102.",
        level: "ALERT",
      },
    });
    assert.equal(writeRes.status, 201);
    assert.equal(writeRes.json.kind, "committed");
    assert.ok(writeRes.json.txid, "Write response must include Postgres txid");
    insertedId = writeRes.json.data.announcement.id;
    console.log("   Committed Postgres insert txid:", writeRes.json.txid, "row id:", insertedId);

    console.log("5. Waiting for awaitTxId() and client subscriber delivery...");
    await subscription.awaitTxId(writeRes.json.txid, 15_000);
    const receivedRow = await rowReceived;

    assert.equal(receivedRow.id, insertedId);
    assert.equal(receivedRow.title, uniqueTitle);
    assert.equal(receivedRow.level, "ALERT");
    assert.equal(receivedRow.slot_date, TEST_DATE);

    console.log("6. Subscriber received inserted row in real time:");
    console.log(
      JSON.stringify(
        {
          id: receivedRow.id,
          doctor_id: receivedRow.doctor_id,
          slot_date: receivedRow.slot_date,
          title: receivedRow.title,
          message: receivedRow.message,
          level: receivedRow.level,
          created_by_role: receivedRow.created_by_role,
          created_at:
            receivedRow.created_at instanceof Date
              ? receivedRow.created_at.toISOString()
              : receivedRow.created_at,
        },
        null,
        2
      )
    );

    subscription.unsubscribe();
    console.log("NEON REALTIME LIVE QUERY PROOF PASSED!");
  } finally {
    rtClient.close();
    if (insertedId) {
      await query("DELETE FROM queue_announcements WHERE id = $1", [insertedId]).catch(() => {});
    }
    await disconnectDB();
  }
}

runRealtimeProof().catch((err) => {
  console.error("Neon Realtime proof failed:", err);
  process.exit(1);
});
