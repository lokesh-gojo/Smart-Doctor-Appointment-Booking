import crypto from "crypto";
import Razorpay from "razorpay";
import Appointment from "../models/Appointment.js";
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

export async function createOrder(req, res, next) {
  try {
    const { appointmentId } = req.body;
    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      throw new AppError("Appointment not found", 404);
    }

    if (String(appointment.patientId) !== req.auth.sub) {
      throw new AppError("Forbidden: cannot pay for another patient's appointment", 403);
    }

    if (["CANCELLED", "NO_SHOW"].includes(appointment.queueStatus)) {
      throw new AppError("Cannot pay for a cancelled or no-show appointment", 400);
    }

    if (appointment.paymentStatus === "PAID") {
      throw new AppError("Appointment is already paid", 400);
    }

    const rzp = getRazorpayClient();

    if (!rzp) {
      const mockOrderId = `order_mock_${crypto.randomBytes(6).toString("hex")}`;
      appointment.razorpayOrderId = mockOrderId;
      await appointment.save();

      return res.status(200).json({
        success: true,
        message: "Mock payment order created",
        data: {
          mockMode: true,
          keyId: "rzp_test_mock",
          appointmentId: appointment._id,
          order: {
            id: mockOrderId,
            amount: appointment.amount * 100,
            currency: "INR",
            receipt: appointment._id.toString(),
          },
        },
      });
    }

    const order = await rzp.client.orders.create({
      amount: Math.round(appointment.amount * 100),
      currency: "INR",
      receipt: appointment._id.toString(),
    });

    appointment.razorpayOrderId = order.id;
    await appointment.save();

    return res.status(200).json({
      success: true,
      message: "Razorpay order created",
      data: {
        mockMode: false,
        keyId: rzp.keyId,
        appointmentId: appointment._id,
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
      mockMode,
    } = req.body;

    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) {
      throw new AppError("Appointment not found", 404);
    }

    if (String(appointment.patientId) !== req.auth.sub) {
      throw new AppError("Forbidden: cannot verify payment for another patient", 403);
    }

    if (["CANCELLED", "NO_SHOW"].includes(appointment.queueStatus)) {
      throw new AppError("Cannot verify payment for a cancelled or no-show appointment", 400);
    }

    if (appointment.paymentStatus === "PAID") {
      return res.status(200).json({
        success: true,
        message: "Payment already verified",
        data: { appointment },
      });
    }

    const rzp = getRazorpayClient();

    if (!rzp) {
      // Local Mock Fallback when RAZORPAY_KEY_ID / SECRET are blank
      if (!appointment.razorpayOrderId) {
        throw new AppError("No payment order found for this appointment", 400);
      }
      if (razorpay_order_id && razorpay_order_id !== appointment.razorpayOrderId) {
        throw new AppError("Order ID mismatch", 400);
      }
      if (!mockMode && !razorpay_payment_id) {
        throw new AppError("Missing mock payment confirmation", 400);
      }

      appointment.razorpayPaymentId =
        razorpay_payment_id || `pay_mock_${crypto.randomBytes(6).toString("hex")}`;
      appointment.paymentStatus = "PAID";
      await appointment.save();

      return res.status(200).json({
        success: true,
        message: "Payment verified successfully (Mock Mode)",
        data: { appointment },
      });
    }

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new AppError("Missing Razorpay payment verification parameters", 400);
    }

    if (appointment.razorpayOrderId !== razorpay_order_id) {
      throw new AppError("Razorpay order ID mismatch", 400);
    }

    const expectedSignature = crypto
      .createHmac("sha256", rzp.keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      throw new AppError("Invalid payment signature", 400);
    }

    appointment.razorpayPaymentId = razorpay_payment_id;
    appointment.paymentStatus = "PAID";
    await appointment.save();

    return res.status(200).json({
      success: true,
      message: "Payment verified successfully",
      data: { appointment },
    });
  } catch (err) {
    return next(err);
  }
}
