import "../config/env.js";
import assert from "node:assert/strict";
import { createRealtimeClient } from "@neon/realtime/client";
import { connectDB, disconnectDB } from "../config/db.js";
import { query } from "../db/postgres.js";

const BASE_URL = process.env.API_BASE_URL || "http://localhost:4000";
const TEST_DATE = "2099-03-01";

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

async function cleanup(doctorId) {
  await query("DELETE FROM token_notifications WHERE doctor_id = $1 AND slot_date = $2", [
    doctorId,
    TEST_DATE,
  ]);
  await query("DELETE FROM appointments WHERE doctor_id = $1 AND slot_date = $2", [
    doctorId,
    TEST_DATE,
  ]);
  await query("DELETE FROM queue_states WHERE doctor_id = $1 AND slot_date = $2", [
    doctorId,
    TEST_DATE,
  ]);
  const docRes = await query("SELECT slots_booked FROM doctors WHERE id = $1", [doctorId]);
  if (docRes.rowCount > 0) {
    const slots = { ...(docRes.rows[0].slots_booked || {}) };
    delete slots[TEST_DATE];
    await query("UPDATE doctors SET slots_booked = $1::jsonb WHERE id = $2", [
      JSON.stringify(slots),
      doctorId,
    ]);
  }
}

async function runTest() {
  await connectDB();
  let doctorId = null;
  const rtClient = createRealtimeClient({ url: process.env.NEON_REALTIME_URL });

  try {
    console.log("1. Logging in Patient and Doctor...");
    const pLogin = await apiJson("/api/auth/unified-login", {
      method: "POST",
      body: { email: "patient@mediqueue.com", password: "Patient@123", role: "auto" },
    });
    assert.equal(pLogin.status, 200);
    const patientToken = pLogin.json.data.token;

    const dLogin = await apiJson("/api/auth/unified-login", {
      method: "POST",
      body: { email: "richard.james@mediqueue.com", password: "Doctor@123", role: "auto" },
    });
    assert.equal(dLogin.status, 200);
    const doctorToken = dLogin.json.data.token;
    doctorId = dLogin.json.data.doctor._id;

    await cleanup(doctorId);

    console.log("2. Sealing & subscribing to patient token_notifications live query...");
    const sealRes = await apiJson("/api/realtime/notifications/live", {
      method: "POST",
      token: patientToken,
    });
    assert.equal(sealRes.status, 200);
    const sub = rtClient.subscribe(sealRes.json);

    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error("Timed out waiting for LIVE")), 15000);
      sub.onStateChange((state) => {
        if (state.status === "live") {
          clearTimeout(t);
          resolve();
        } else if (state.status === "error") {
          clearTimeout(t);
          reject(state.error || new Error("Realtime subscription error"));
        }
      });
    });
    console.log("   Notification subscription is LIVE.");

    const waitForEvent = (eventType, tokenNum) =>
      new Promise((resolve, reject) => {
        const check = (snap) => {
          const hit = (snap.data || []).find(
            (n) =>
              n.slot_date === TEST_DATE &&
              n.event_type === eventType &&
              Number(n.token_number) === Number(tokenNum)
          );
          if (hit) {
            clearTimeout(timer);
            unsub();
            resolve(hit);
          }
        };
        const timer = setTimeout(() => {
          unsub();
          reject(new Error(`Timed out waiting for ${eventType} on token #${tokenNum}`));
        }, 12000);
        const unsub = sub.onChange(check);
        check(sub.getSnapshot());
      });

    console.log("3. Booking Token #1 and Token #2...");
    const b1 = await apiJson("/api/appointments/book", {
      method: "POST",
      token: patientToken,
      body: { doctorId, slotDate: TEST_DATE, slotTime: "10:00 am" },
    });
    assert.equal(b1.status, 201);
    const evBook1 = await waitForEvent("TOKEN_BOOKED", 1);
    console.log("   Received live:", evBook1.event_type, "-", evBook1.title);

    const b2 = await apiJson("/api/appointments/book", {
      method: "POST",
      token: patientToken,
      body: { doctorId, slotDate: TEST_DATE, slotTime: "10:30 am" },
    });
    assert.equal(b2.status, 201);
    const evBook2 = await waitForEvent("TOKEN_BOOKED", 2);
    console.log("   Received live:", evBook2.event_type, "-", evBook2.title);

    console.log("4. Updating delay (+10 min)...");
    const delayRes = await apiJson("/api/queue/delay", {
      method: "PATCH",
      token: doctorToken,
      body: { slotDate: TEST_DATE, delayMinutes: 10 },
    });
    assert.equal(delayRes.status, 200);
    const evDelay = await waitForEvent("TOKEN_DELAY", 1);
    console.log("   Received live:", evDelay.event_type, "-", evDelay.title);

    console.log("5. Advancing queue (Call Next)...");
    const advRes = await apiJson("/api/queue/advance", {
      method: "PATCH",
      token: doctorToken,
      body: { slotDate: TEST_DATE },
    });
    assert.equal(advRes.status, 200);
    const evCalled = await waitForEvent("TOKEN_CALLED", 1);
    const evUpNext = await waitForEvent("TOKEN_UP_NEXT", 2);
    console.log("   Received live:", evCalled.event_type, "-", evCalled.title);
    console.log("   Received live:", evUpNext.event_type, "-", evUpNext.title);

    console.log("6. Marking Token #2 No-Show & Re-Queueing...");
    const nsRes = await apiJson(`/api/queue/no-show/${b2.json.data.appointment._id}`, {
      method: "PATCH",
      token: doctorToken,
    });
    assert.equal(nsRes.status, 200);
    const evNoShow = await waitForEvent("TOKEN_NO_SHOW", 2);
    console.log("   Received live:", evNoShow.event_type, "-", evNoShow.title);

    const rqRes = await apiJson(`/api/queue/requeue/${b2.json.data.appointment._id}`, {
      method: "PATCH",
      token: doctorToken,
    });
    assert.equal(rqRes.status, 200);
    const evRequeue = await waitForEvent("TOKEN_REQUEUED", 2);
    console.log("   Received live:", evRequeue.event_type, "-", evRequeue.title);

    console.log("7. Marking all notifications read via REST + awaitTxId...");
    const readAll = await apiJson("/api/realtime/notifications/read-all", {
      method: "PATCH",
      token: patientToken,
    });
    assert.equal(readAll.status, 200);
    if (readAll.json.kind === "committed") {
      await sub.awaitTxId(readAll.json.txid, 12000);
    }
    const afterRead = (sub.getSnapshot().data || []).filter(
      (n) => n.slot_date === TEST_DATE && !n.is_read
    );
    assert.equal(afterRead.length, 0, "Expected 0 unread test notifications after read-all");
    console.log("   All test notifications marked read & synced live!");

    sub.unsubscribe();
    console.log("ALL TOKEN NOTIFICATION REALTIME TESTS PASSED!");
  } finally {
    rtClient.close();
    if (doctorId) {
      await cleanup(doctorId).catch(() => {});
    }
    await disconnectDB();
  }
}

runTest().catch((err) => {
  console.error("Token notifications test failed:", err);
  process.exit(1);
});
