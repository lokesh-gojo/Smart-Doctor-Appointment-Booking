import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { CreditCard, XCircle, Radio, CheckCircle2, ShieldCheck } from "lucide-react";
import axiosClient from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";
import LiveQueueTracker from "../components/LiveQueueTracker";

const QUEUE_BADGE_STYLES = {
  WAITING: "bg-amber-50 text-amber-700 border-amber-200",
  IN_PROGRESS: "bg-soft-tint text-primary border-[#C9D8FF]",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELLED: "bg-red-50 text-red-700 border-red-200",
  NO_SHOW: "bg-gray-100 text-gray-600 border-gray-300",
};

const PAYMENT_BADGE_STYLES = {
  PENDING: "bg-gray-100 text-gray-700 border-gray-200",
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
  REFUNDED: "bg-purple-50 text-purple-700 border-purple-200",
};

export default function MyAppointments() {
  const { isAuthenticated, currencySymbol, fetchDoctors } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openTrackers, setOpenTrackers] = useState({});
  const [actionLoading, setActionLoading] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });
  const [mockCheckout, setMockCheckout] = useState(null);

  const loadAppointments = useCallback(async () => {
    try {
      const res = await axiosClient.get("/api/appointments/my");
      setAppointments(res.data?.data?.appointments || []);
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Failed to load appointments",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: "/my-appointments" } });
      return;
    }
    loadAppointments();
  }, [isAuthenticated, navigate, loadAppointments]);

  const toggleTracker = (id) => {
    setOpenTrackers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleStatusSync = useCallback((appointmentId, latestQueueStatus) => {
    setAppointments((prev) =>
      prev.map((item) =>
        item._id === appointmentId && item.queueStatus !== latestQueueStatus
          ? { ...item, queueStatus: latestQueueStatus }
          : item
      )
    );
  }, []);

  const handleCancel = async (appointmentId) => {
    setActionLoading(appointmentId);
    setMessage({ type: "", text: "" });
    try {
      await axiosClient.patch(`/api/appointments/${appointmentId}/cancel`);
      setMessage({
        type: "success",
        text: "Appointment cancelled and time slot released.",
      });
      await Promise.all([loadAppointments(), fetchDoctors()]);
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Failed to cancel appointment",
      });
    } finally {
      setActionLoading("");
    }
  };

  const handlePayOnline = async (appointment) => {
    setActionLoading(appointment._id);
    setMessage({ type: "", text: "" });
    try {
      const res = await axiosClient.post("/api/payments/create-order", {
        appointmentId: appointment._id,
      });
      const { mockMode, keyId, order } = res.data.data;

      if (mockMode) {
        setMockCheckout({
          appointment,
          order,
        });
        return;
      }

      if (typeof window.Razorpay === "undefined") {
        setMessage({
          type: "error",
          text: "Razorpay checkout script not loaded. Please configure Razorpay or leave keys blank for local Mock Mode.",
        });
        return;
      }

      const options = {
        key: keyId,
        amount: order.amount,
        currency: order.currency,
        name: "MediQueue",
        description: `Consultation with ${appointment.doctorId?.name || "Doctor"}`,
        order_id: order.id,
        handler: async (response) => {
          try {
            await axiosClient.post("/api/payments/verify", {
              appointmentId: appointment._id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            setMessage({ type: "success", text: "Payment successful!" });
            await loadAppointments();
          } catch (err) {
            setMessage({
              type: "error",
              text: err.response?.data?.message || "Payment verification failed",
            });
          }
        },
      };
      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Could not initiate payment",
      });
    } finally {
      setActionLoading("");
    }
  };

  const confirmMockPayment = async () => {
    if (!mockCheckout) return;
    setActionLoading(mockCheckout.appointment._id);
    try {
      await axiosClient.post("/api/payments/verify", {
        appointmentId: mockCheckout.appointment._id,
        razorpay_order_id: mockCheckout.order.id,
        mockMode: true,
      });
      setMockCheckout(null);
      setMessage({
        type: "success",
        text: "Payment completed successfully (Test Mock Mode).",
      });
      await loadAppointments();
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Mock payment verification failed",
      });
    } finally {
      setActionLoading("");
    }
  };

  return (
    <div className="py-6">
      <div className="flex items-center justify-between pb-3 border-b border-gray-200">
        <h1 className="text-xl sm:text-2xl font-semibold text-gray-900">
          My Appointments
        </h1>
        <button
          type="button"
          onClick={() => navigate("/doctors")}
          className="text-sm text-primary font-medium hover:underline"
        >
          + Book New Appointment
        </button>
      </div>

      {message.text && (
        <div
          className={`mt-4 p-3.5 rounded-xl text-sm flex items-center gap-2 ${
            message.type === "success"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {message.type === "success" && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{message.text}</span>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-gray-500">
          Loading your appointments...
        </div>
      ) : appointments.length === 0 ? (
        <div className="my-10 p-10 text-center border border-dashed border-gray-300 rounded-2xl text-gray-500">
          <p className="mb-4">You have not booked any appointments yet.</p>
          <button
            type="button"
            onClick={() => navigate("/doctors")}
            className="bg-primary text-white px-6 py-2.5 rounded-full text-sm font-medium hover:bg-primary-hover"
          >
            Find a Doctor
          </button>
        </div>
      ) : (
        <div className="mt-4 divide-y divide-gray-200">
          {appointments.map((appt) => {
            const doc = appt.doctorId || {};
            const isTracking = Boolean(openTrackers[appt._id]);
            const canPay =
              appt.paymentStatus === "PENDING" &&
              ["WAITING", "IN_PROGRESS"].includes(appt.queueStatus);
            const canCancel = appt.queueStatus === "WAITING";
            const canTrack = ["WAITING", "IN_PROGRESS"].includes(appt.queueStatus);

            return (
              <div key={appt._id} className="py-5">
                <div className="flex flex-col md:flex-row gap-5 md:items-center justify-between">
                  <div className="flex gap-4 items-start">
                    <img
                      src={doc.image}
                      alt={doc.name}
                      className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl bg-soft-tint object-cover shrink-0 border border-[#C9D8FF]"
                    />

                    <div className="space-y-1 text-sm text-gray-600">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-semibold text-gray-900">
                          {doc.name || "Doctor"}
                        </p>
                        <span className="px-2.5 py-0.5 rounded-full bg-soft-tint text-primary border border-[#C9D8FF] text-xs font-semibold">
                          Token #{appt.tokenNumber}
                        </span>
                      </div>
                      <p className="text-gray-600">{doc.speciality}</p>
                      <p className="text-xs text-gray-500">
                        {doc.address?.line1}
                        {doc.address?.line2 ? `, ${doc.address.line2}` : ""}
                      </p>
                      <p className="text-xs sm:text-sm pt-1 text-gray-700">
                        <span className="font-medium text-gray-900">Date &amp; Time:</span>{" "}
                        {appt.slotDate} | {appt.slotTime}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1.5">
                        <span className="text-sm font-semibold text-gray-900">
                          Fee: {currencySymbol}
                          {appt.amount}
                        </span>
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full border font-medium ${
                            PAYMENT_BADGE_STYLES[appt.paymentStatus] ||
                            PAYMENT_BADGE_STYLES.PENDING
                          }`}
                        >
                          {appt.paymentStatus}
                        </span>
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full border font-medium ${
                            QUEUE_BADGE_STYLES[appt.queueStatus] ||
                            QUEUE_BADGE_STYLES.WAITING
                          }`}
                        >
                          {appt.queueStatus.replace("_", " ")}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap md:flex-col gap-2.5 md:min-w-[190px]">
                    {canTrack && (
                      <button
                        type="button"
                        onClick={() => toggleTracker(appt._id)}
                        className={`inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-medium border transition-colors ${
                          isTracking
                            ? "bg-soft-tint text-primary border-primary"
                            : "bg-white text-primary border-[#C9D8FF] hover:bg-soft-tint"
                        }`}
                      >
                        <Radio className="w-4 h-4" />
                        {isTracking ? "Hide Live Queue" : "Track Live Queue"}
                      </button>
                    )}

                    {canPay && (
                      <button
                        type="button"
                        disabled={actionLoading === appt._id}
                        onClick={() => handlePayOnline(appt)}
                        className="inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-medium bg-primary hover:bg-primary-hover text-white transition-colors disabled:opacity-50"
                      >
                        <CreditCard className="w-4 h-4" />
                        Pay Online
                      </button>
                    )}

                    {canCancel && (
                      <button
                        type="button"
                        disabled={actionLoading === appt._id}
                        onClick={() => handleCancel(appt._id)}
                        className="inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-medium border border-gray-300 text-gray-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors disabled:opacity-50"
                      >
                        <XCircle className="w-4 h-4" />
                        Cancel Appointment
                      </button>
                    )}
                  </div>
                </div>

                {isTracking && (
                  <LiveQueueTracker
                    appointmentId={appt._id}
                    onStatusChange={handleStatusSync}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Mock Razorpay Checkout Modal */}
      {mockCheckout && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-semibold text-gray-900">
                  Razorpay Test Checkout (Mock Mode)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMockCheckout(null)}
                className="text-gray-400 hover:text-gray-600 text-sm"
              >
                Close
              </button>
            </div>

            <div className="bg-[#F8F9FD] rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Doctor</span>
                <span className="font-medium text-gray-900">
                  {mockCheckout.appointment.doctorId?.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Token Number</span>
                <span className="font-medium text-primary">
                  #{mockCheckout.appointment.tokenNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Order ID</span>
                <span className="font-mono text-xs text-gray-700">
                  {mockCheckout.order.id}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-gray-200 text-base">
                <span className="font-medium text-gray-900">Payable Amount</span>
                <span className="font-bold text-gray-900">
                  {currencySymbol}
                  {mockCheckout.appointment.amount}
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setMockCheckout(null)}
                className="flex-1 py-2.5 rounded-xl border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading === mockCheckout.appointment._id}
                onClick={confirmMockPayment}
                className="flex-1 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-medium transition-colors disabled:opacity-50"
              >
                {actionLoading === mockCheckout.appointment._id
                  ? "Verifying..."
                  : "Simulate Paid"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
