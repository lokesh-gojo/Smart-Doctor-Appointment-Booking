import crypto from "crypto";
import Razorpay from "razorpay";
import { query } from "../db/postgres.js";
import {
  APPOINTMENT_WITH_RELATIONS_SELECT,
  mapAppointmentRow,
} from "../db/mappers.js";
import { AppError } from "../middleware/errorHandler.js";

function getRazorpayClient() {
  const keyId = (process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  if (!keyId || !keySecret) {
    return null;
  }
  return {
    client: new Razorpay({ key_id: keyId, key_secret: keySecret }),
    keyId,
    keySecret,
  };
}

function getPaymentLinkConfig() {
  const rawUrl = (process.env.RAZORPAY_PAYMENT_LINK_URL || "").trim();
  if (!rawUrl) {
    return null;
  }
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") {
    return null;
  }
  const slug =
    parsed.pathname
      .split("/")
      .filter(Boolean)
      .pop()
      ?.replace(/[^A-Za-z0-9_-]/g, "") || "link";
  const rawAmount = Number(process.env.RAZORPAY_PAYMENT_LINK_AMOUNT);
  const linkAmount =
    Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : null;
  const linkMode =
    (process.env.RAZORPAY_PAYMENT_LINK_MODE || "live").trim().toLowerCase() ===
    "test"
      ? "test"
      : "live";

  return {
    url: parsed.toString(),
    orderId: `plink_${slug}`,
    linkAmount,
    linkMode,
  };
}

function isMockPaymentAllowed() {
  return (
    process.env.ALLOW_MOCK_PAYMENTS === "true" ||
    process.env.NODE_ENV !== "production"
  );
}

function safeEqualString(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function createOrder(req, res, next) {
  try {
    const { appointmentId } = req.body;
    const apptRes = await query("SELECT * FROM appointments WHERE id = $1", [
      appointmentId,
    ]);
    if (apptRes.rowCount === 0) {
      throw new AppError("Appointment not found", 404);
    }
    const appointment = apptRes.rows[0];

    if (appointment.patient_id !== req.auth.sub) {
      throw new AppError(
        "Forbidden: cannot pay for another patient's appointment",
        403
      );
    }
    if (["CANCELLED", "NO_SHOW"].includes(appointment.queue_status)) {
      throw new AppError(
        "Cannot pay for a cancelled or no-show appointment",
        400
      );
    }
    if (appointment.payment_status === "PAID") {
      throw new AppError("Appointment is already paid", 400);
    }

    const rzp = getRazorpayClient();

    if (!rzp) {
      const paymentLink = getPaymentLinkConfig();
      if (paymentLink) {
        await query(
          "UPDATE appointments SET razorpay_order_id = $1, updated_at = NOW() WHERE id = $2",
          [paymentLink.orderId, appointment.id]
        );

        return res.status(200).json({
          success: true,
          message: "Razorpay payment link ready",
          data: {
            paymentMode: "payment_link",
            mockMode: false,
            paymentLinkUrl: paymentLink.url,
            linkAmount: paymentLink.linkAmount,
            linkMode: paymentLink.linkMode,
            appointmentId: appointment.id,
            order: {
              id: paymentLink.orderId,
              amount: Number(appointment.amount) * 100,
              currency: "INR",
              receipt: appointment.id,
            },
          },
        });
      }

      if (!isMockPaymentAllowed()) {
        throw new AppError(
          "Payment gateway is not configured on this server",
          503
        );
      }
      const mockOrderId = `order_mock_${crypto.randomBytes(6).toString("hex")}`;
      await query(
        "UPDATE appointments SET razorpay_order_id = $1, updated_at = NOW() WHERE id = $2",
        [mockOrderId, appointment.id]
      );

      return res.status(200).json({
        success: true,
        message: "Mock payment order created",
        data: {
          paymentMode: "mock",
          mockMode: true,
          keyId: "rzp_test_mock",
          appointmentId: appointment.id,
          order: {
            id: mockOrderId,
            amount: Number(appointment.amount) * 100,
            currency: "INR",
            receipt: appointment.id,
          },
        },
      });
    }

    const order = await rzp.client.orders.create({
      amount: Math.round(Number(appointment.amount) * 100),
      currency: "INR",
      receipt: appointment.id,
    });

    await query(
      "UPDATE appointments SET razorpay_order_id = $1, updated_at = NOW() WHERE id = $2",
      [order.id, appointment.id]
    );

    return res.status(200).json({
      success: true,
      message: "Razorpay order created",
      data: {
        paymentMode: "razorpay_checkout",
        mockMode: false,
        keyId: rzp.keyId,
        appointmentId: appointment.id,
        order,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyPayment(req, res, next) {
  try {
    const {
      appointmentId,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      paymentReference,
      mockMode,
    } = req.body;

    const apptRes = await query("SELECT * FROM appointments WHERE id = $1", [
      appointmentId,
    ]);
    if (apptRes.rowCount === 0) {
      throw new AppError("Appointment not found", 404);
    }
    const appointment = apptRes.rows[0];

    if (appointment.patient_id !== req.auth.sub) {
      throw new AppError(
        "Forbidden: cannot verify payment for another patient",
        403
      );
    }
    if (["CANCELLED", "NO_SHOW"].includes(appointment.queue_status)) {
      throw new AppError(
        "Cannot verify payment for a cancelled or no-show appointment",
        400
      );
    }

    if (appointment.payment_status === "PAID") {
      const fullRes = await query(
        `${APPOINTMENT_WITH_RELATIONS_SELECT} WHERE a.id = $1`,
        [appointment.id]
      );
      return res.status(200).json({
        success: true,
        message: "Payment already verified",
        data: { appointment: mapAppointmentRow(fullRes.rows[0]) },
      });
    }

    const rzp = getRazorpayClient();
    let verifiedPaymentId = "";

    if (!rzp) {
      const paymentLink = getPaymentLinkConfig();
      if (paymentLink) {
        const ref = (paymentReference || razorpay_payment_id || "").trim();
        if (!ref || ref.length < 6) {
          throw new AppError(
            "Please enter a valid Razorpay Payment ID or UTR reference (min 6 characters)",
            400
          );
        }

        await query(
          `UPDATE appointments
           SET razorpay_order_id = COALESCE(razorpay_order_id, $1),
               razorpay_payment_id = $2,
               updated_at = NOW()
           WHERE id = $3`,
          [paymentLink.orderId, ref, appointment.id]
        );

        const fullRes = await query(
          `${APPOINTMENT_WITH_RELATIONS_SELECT} WHERE a.id = $1`,
          [appointment.id]
        );

        return res.status(200).json({
          success: true,
          message:
            "Payment reference submitted. Admin will verify and mark it as PAID.",
          data: {
            verificationPending: true,
            appointment: mapAppointmentRow(fullRes.rows[0]),
          },
        });
      }

      if (!isMockPaymentAllowed()) {
        throw new AppError(
          "Payment gateway is not configured on this server",
          503
        );
      }
      if (!appointment.razorpay_order_id) {
        throw new AppError("No payment order found for this appointment", 400);
      }
      if (razorpay_order_id && razorpay_order_id !== appointment.razorpay_order_id) {
        throw new AppError("Order ID mismatch", 400);
      }
      if (!mockMode && !razorpay_payment_id) {
        throw new AppError("Missing mock payment confirmation", 400);
      }
      verifiedPaymentId =
        razorpay_payment_id || `pay_mock_${crypto.randomBytes(6).toString("hex")}`;
    } else {
      if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        throw new AppError(
          "Missing Razorpay payment verification parameters",
          400
        );
      }
      if (appointment.razorpay_order_id !== razorpay_order_id) {
        throw new AppError("Razorpay order ID mismatch", 400);
      }

      const expectedSignature = crypto
        .createHmac("sha256", rzp.keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex");

      if (!safeEqualString(expectedSignature, razorpay_signature)) {
        throw new AppError("Invalid payment signature", 400);
      }
      verifiedPaymentId = razorpay_payment_id;
    }

    await query(
      `UPDATE appointments
       SET razorpay_payment_id = $1, payment_status = 'PAID', updated_at = NOW()
       WHERE id = $2`,
      [verifiedPaymentId, appointment.id]
    );

    const fullRes = await query(
      `${APPOINTMENT_WITH_RELATIONS_SELECT} WHERE a.id = $1`,
      [appointment.id]
    );

    return res.status(200).json({
      success: true,
      message: rzp
        ? "Payment verified successfully"
        : "Payment verified successfully (Mock Mode)",
      data: { appointment: mapAppointmentRow(fullRes.rows[0]) },
    });
  } catch (err) {
    return next(err);
  }
}
