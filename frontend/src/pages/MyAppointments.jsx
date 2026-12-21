import { useEffect, useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  CreditCard,
  XCircle,
  Radio,
  CheckCircle2,
  ShieldCheck,
  CalendarPlus,
  CalendarClock,
  FileText,
  Star,
  Printer,
  Upload,
  ExternalLink,
} from "lucide-react";
import axiosClient from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";
import brandConfig from "../config/brandConfig";
import LiveQueueTracker from "../components/LiveQueueTracker";
import { downloadAppointmentICS } from "../utils/calendarExport";
import { assetUrl } from "../utils/assetUrl";

const QUEUE_BADGE_STYLES = {
  WAITING: "bg-amber-50 text-amber-700 border-amber-200",
  IN_PROGRESS: "bg-soft-tint text-primary border-[#C8DCEB]",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CANCELLED: "bg-red-50 text-red-700 border-red-200",
  NO_SHOW: "bg-gray-100 text-gray-600 border-gray-300",
};

const PAYMENT_BADGE_STYLES = {
  PENDING: "bg-gray-100 text-gray-700 border-gray-200",
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
  REFUNDED: "bg-purple-50 text-purple-700 border-purple-200",
};

const DAYS_OF_WEEK = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const ALL_TIME_SLOTS = [
  "10:00 am",
  "10:30 am",
  "11:00 am",
  "11:30 am",
  "12:00 pm",
  "12:30 pm",
  "02:00 pm",
  "02:30 pm",
  "03:00 pm",
  "03:30 pm",
  "04:00 pm",
  "04:30 pm",
  "05:00 pm",
  "05:30 pm",
  "06:00 pm",
];

function formatLocalYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isPastSlotToday(slotLabel, dateStr) {
  const now = new Date();
  if (dateStr !== formatLocalYMD(now)) return false;
  const match = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(slotLabel.trim());
  if (!match) return false;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3].toLowerCase();
  if (meridiem === "pm" && hour !== 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  const slotDate = new Date(now);
  slotDate.setHours(hour, minute, 0, 0);
  return slotDate <= now;
}

export default function MyAppointments() {
  const { isAuthenticated, currencySymbol, fetchDoctors } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [openTrackers, setOpenTrackers] = useState({});
  const [actionLoading, setActionLoading] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });
  const [mockCheckout, setMockCheckout] = useState(null);
  const [paymentLinkCheckout, setPaymentLinkCheckout] = useState(null);
  const [paymentRefInput, setPaymentRefInput] = useState("");
  const [receiptAppt, setReceiptAppt] = useState(null);

  // Reschedule modal state
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleDoctor, setRescheduleDoctor] = useState(null);
  const [reschedDayIdx, setReschedDayIdx] = useState(0);
  const [reschedSlot, setReschedSlot] = useState("");

  // Rating modal state
  const [reviewTarget, setReviewTarget] = useState(null);
  const [ratingValue, setRatingValue] = useState(5);
  const [reviewText, setReviewText] = useState("");

  const days = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(today);
      dt.setDate(today.getDate() + i);
      return {
        dateStr: formatLocalYMD(dt),
        dayName: DAYS_OF_WEEK[dt.getDay()],
        dayNum: dt.getDate(),
      };
    });
  }, []);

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

  const handleAppointmentUpdate = useCallback((appointmentId, patch) => {
    setAppointments((prev) =>
      prev.map((item) =>
        item._id === appointmentId ? { ...item, ...patch } : item
      )
    );
  }, []);

  const handleCheckIn = async (appt) => {
    setActionLoading(appt._id);
    setMessage({ type: "", text: "" });
    try {
      const res = await axiosClient.patch(`/api/queue/check-in/${appt._id}`, {
        checkedIn: !appt.checkedIn,
      });
      const updated = res.data?.data?.appointment;
      if (updated) {
        handleAppointmentUpdate(appt._id, {
          checkedIn: Boolean(updated.checkedIn),
          checkedInAt: updated.checkedInAt || null,
        });
      }
      setMessage({
        type: "success",
        text: res.data?.message || "Clinic check-in updated.",
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Failed to update check-in status",
      });
    } finally {
      setActionLoading("");
    }
  };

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

  const openRescheduleModal = async (appt) => {
    setRescheduleTarget(appt);
    setReschedDayIdx(0);
    setReschedSlot("");
    try {
      const res = await axiosClient.get(`/api/doctors/${appt.doctorId?._id}`);
      setRescheduleDoctor(res.data?.data?.doctor || null);
    } catch {
      setRescheduleDoctor(null);
    }
  };

  const confirmReschedule = async () => {
    if (!rescheduleTarget || !reschedSlot) return;
    const targetDate = days[reschedDayIdx]?.dateStr;
    setActionLoading(rescheduleTarget._id);
    setMessage({ type: "", text: "" });
    try {
      const res = await axiosClient.patch(
        `/api/appointments/${rescheduleTarget._id}/reschedule`,
        {
          slotDate: targetDate,
          slotTime: reschedSlot,
        }
      );
      setRescheduleTarget(null);
      setMessage({
        type: "success",
        text: res.data?.message || "Appointment rescheduled successfully.",
      });
      await Promise.all([loadAppointments(), fetchDoctors()]);
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Could not reschedule appointment",
      });
    } finally {
      setActionLoading("");
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setActionLoading(reviewTarget._id);
    try {
      await axiosClient.post(`/api/appointments/${reviewTarget._id}/review`, {
        rating: ratingValue,
        reviewText: reviewText.trim(),
      });
      setReviewTarget(null);
      setReviewText("");
      setRatingValue(5);
      setMessage({ type: "success", text: "Thank you for your feedback!" });
      await Promise.all([loadAppointments(), fetchDoctors()]);
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Could not submit review",
      });
    } finally {
      setActionLoading("");
    }
  };

  const handleUploadAttachment = async (appointmentId, file) => {
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      setMessage({ type: "error", text: "Report file must be under 3 MB." });
      return;
    }
    setActionLoading(appointmentId);
    setMessage({ type: "", text: "" });
    try {
      const contentBase64 = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      await axiosClient.post(`/api/appointments/${appointmentId}/attachment`, {
        fileName: file.name,
        contentType: file.type || "application/octet-stream",
        contentBase64,
      });

      setMessage({
        type: "success",
        text: `Report "${file.name}" uploaded to Neon Object Storage.`,
      });
      await loadAppointments();
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Could not upload report",
      });
    } finally {
      setActionLoading("");
    }
  };

  const handleViewAttachment = async (appointmentId) => {
    try {
      const res = await axiosClient.get(
        `/api/appointments/${appointmentId}/attachment`
      );
      const url = res.data?.data?.url;
      if (url) {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setMessage({
        type: "error",
        text: err.response?.data?.message || "Could not open report",
      });
    }
  };

  const handlePayOnline = async (appointment) => {
    setActionLoading(appointment._id);
    setMessage({ type: "", text: "" });
    try {
      const res = await axiosClient.post("/api/payments/create-order", {
        appointmentId: appointment._id,
      });
      const {
        paymentMode,
        mockMode,
        paymentLinkUrl,
        linkAmount,
        linkMode,
        keyId,
        order,
      } = res.data.data;

      if (paymentMode === "payment_link" && paymentLinkUrl) {
        setPaymentRefInput(appointment.razorpayPaymentId || "");
        setPaymentLinkCheckout({
          appointment,
          order,
          paymentLinkUrl,
          linkAmount,
          linkMode,
        });
        return;
      }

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
        name: brandConfig.appName,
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

  const submitPaymentLinkReference = async (e) => {
    e.preventDefault();
    if (!paymentLinkCheckout) return;
    const ref = paymentRefInput.trim();
    if (ref.length < 6) {
      setMessage({
        type: "error",
        text: "Please enter a valid Razorpay Payment ID or UTR reference (min 6 characters).",
      });
      return;
    }
    setActionLoading(paymentLinkCheckout.appointment._id);
    setMessage({ type: "", text: "" });
    try {
      const res = await axiosClient.post("/api/payments/verify", {
        appointmentId: paymentLinkCheckout.appointment._id,
        razorpay_order_id: paymentLinkCheckout.order.id,
        paymentReference: ref,
      });
      setPaymentLinkCheckout(null);
      setPaymentRefInput("");
      setMessage({
        type: "success",
        text:
          res.data?.message ||
          "Payment reference submitted. Awaiting admin verification.",
      });
      await loadAppointments();
    } catch (err) {
      setMessage({
        type: "error",
        text:
          err.response?.data?.message ||
          "Could not submit payment reference.",
      });
    } finally {
      setActionLoading("");
    }
  };

  const reschedActiveDate = days[reschedDayIdx]?.dateStr;
  const reschedBookedSlots =
    rescheduleDoctor?.slotsBooked?.[reschedActiveDate] || [];

  const filteredAppointments = useMemo(() => {
    if (statusFilter === "UPCOMING") {
      return appointments.filter((a) =>
        ["WAITING", "IN_PROGRESS"].includes(a.queueStatus)
      );
    }
    if (statusFilter === "COMPLETED") {
      return appointments.filter((a) => a.queueStatus === "COMPLETED");
    }
    if (statusFilter === "CANCELLED") {
      return appointments.filter((a) =>
        ["CANCELLED", "NO_SHOW"].includes(a.queueStatus)
      );
    }
    return appointments;
  }, [appointments, statusFilter]);

  const filterTabs = [
    { key: "ALL", label: "All", count: appointments.length },
    {
      key: "UPCOMING",
      label: "Upcoming",
      count: appointments.filter((a) =>
        ["WAITING", "IN_PROGRESS"].includes(a.queueStatus)
      ).length,
    },
    {
      key: "COMPLETED",
      label: "Completed",
      count: appointments.filter((a) => a.queueStatus === "COMPLETED").length,
    },
    {
      key: "CANCELLED",
      label: "Cancelled / Missed",
      count: appointments.filter((a) =>
        ["CANCELLED", "NO_SHOW"].includes(a.queueStatus)
      ).length,
    },
  ];

  return (
    <div className="py-6">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-200">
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

      {!loading && appointments.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-4">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                statusFilter === tab.key
                  ? "bg-primary text-white border-primary"
                  : "bg-white text-gray-600 border-gray-200 hover:border-primary"
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>
      )}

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
      ) : filteredAppointments.length === 0 ? (
        <div className="my-8 p-8 text-center border border-dashed border-gray-300 rounded-2xl text-gray-500 text-sm">
          No appointments in this category.
        </div>
      ) : (
        <div className="mt-4 divide-y divide-gray-200">
          {filteredAppointments.map((appt) => {
            const doc = appt.doctorId || {};
            const isTracking = Boolean(openTrackers[appt._id]);
            const canPay =
              appt.paymentStatus === "PENDING" &&
              ["WAITING", "IN_PROGRESS"].includes(appt.queueStatus);
            const canCancelOrReschedule = appt.queueStatus === "WAITING";
            const canTrack = ["WAITING", "IN_PROGRESS"].includes(appt.queueStatus);
            const canRate =
              appt.queueStatus === "COMPLETED" && appt.rating === null;

            return (
              <div key={appt._id} className="py-5">
                <div className="flex flex-col md:flex-row gap-5 md:items-center justify-between">
                  <div className="flex gap-4 items-start">
                    <img
                      src={assetUrl(doc.image)}
                      alt={doc.name}
                      className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl bg-soft-tint object-cover shrink-0 border border-[#C8DCEB]"
                    />

                    <div className="space-y-1 text-sm text-gray-600">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-base font-semibold text-gray-900">
                          {doc.name || "Doctor"}
                        </p>
                        <span className="px-2.5 py-0.5 rounded-full bg-soft-tint text-primary border border-[#C8DCEB] text-xs font-semibold">
                          Token #{appt.tokenNumber}
                        </span>
                        {appt.consultationType === "TELEMEDICINE" && (
                          <span className="px-2 py-0.5 rounded-full bg-orange-50 text-[#E8601A] border border-orange-200 text-[11px] font-semibold">
                            Telemedicine
                          </span>
                        )}
                        {appt.priorityLevel === "URGENT" && (
                          <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[11px] font-semibold">
                            Urgent
                          </span>
                        )}
                        {appt.checkedIn && appt.queueStatus === "WAITING" && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-medium">
                            Checked In
                          </span>
                        )}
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
                      {appt.reason && (
                        <p className="text-xs text-gray-500">
                          <span className="font-medium text-gray-700">Reason:</span>{" "}
                          {appt.reason}
                        </p>
                      )}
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
                          {appt.paymentStatus === "PENDING" &&
                          appt.razorpayPaymentId
                            ? "VERIFICATION PENDING"
                            : appt.paymentStatus}
                        </span>
                        {appt.paymentStatus === "PENDING" &&
                          appt.razorpayPaymentId && (
                            <span className="text-[11px] font-mono text-gray-500">
                              Ref: {appt.razorpayPaymentId}
                            </span>
                          )}
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full border font-medium ${
                            QUEUE_BADGE_STYLES[appt.queueStatus] ||
                            QUEUE_BADGE_STYLES.WAITING
                          }`}
                        >
                          {appt.queueStatus.replace("_", " ")}
                        </span>
                        {appt.rating !== null && (
                          <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-medium">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                            Rated {appt.rating}/5
                          </span>
                        )}
                      </div>

                      {appt.consultationNotes && (
                        <div className="mt-2 p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2 max-w-xl">
                          <FileText className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <div>
                            <span className="font-semibold">Doctor Notes: </span>
                            {appt.consultationNotes}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap md:flex-col gap-2 md:min-w-[195px]">
                    {canTrack && (
                      <button
                        type="button"
                        onClick={() => toggleTracker(appt._id)}
                        className={`inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-medium border transition-colors ${
                          isTracking
                            ? "bg-soft-tint text-primary border-primary"
                            : "bg-white text-primary border-[#C8DCEB] hover:bg-soft-tint"
                        }`}
                      >
                        <Radio className="w-4 h-4" />
                        {isTracking ? "Hide Live Queue" : "Track Live Queue"}
                      </button>
                    )}

                    {appt.queueStatus === "WAITING" && (
                      <button
                        type="button"
                        disabled={actionLoading === appt._id}
                        onClick={() => handleCheckIn(appt)}
                        className={`inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-medium border transition-colors disabled:opacity-50 ${
                          appt.checkedIn
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                            : "bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50"
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {appt.checkedIn ? "Checked In at Clinic" : "Check In at Clinic"}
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
                        {appt.razorpayPaymentId
                          ? "Pay / Update Ref"
                          : "Pay Online"}
                      </button>
                    )}

                    {canCancelOrReschedule && (
                      <>
                        <button
                          type="button"
                          onClick={() => downloadAppointmentICS(appt, brandConfig.appName)}
                          className="inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-medium border border-gray-200 text-gray-700 hover:border-primary hover:text-primary transition-colors"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          Add to Calendar (.ics)
                        </button>
                        <button
                          type="button"
                          disabled={actionLoading === appt._id}
                          onClick={() => openRescheduleModal(appt)}
                          className="inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-medium border border-gray-200 text-gray-700 hover:border-primary hover:text-primary transition-colors"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                          Reschedule
                        </button>
                        <button
                          type="button"
                          disabled={actionLoading === appt._id}
                          onClick={() => handleCancel(appt._id)}
                          className="inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-medium border border-gray-300 text-gray-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Cancel Appointment
                        </button>
                      </>
                    )}

                    {canRate && (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewTarget(appt);
                          setRatingValue(5);
                          setReviewText("");
                        }}
                        className="inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-medium bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                      >
                        <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                        Rate Doctor
                      </button>
                    )}

                    {(appt.paymentStatus === "PAID" ||
                      appt.queueStatus === "COMPLETED") && (
                      <button
                        type="button"
                        onClick={() => setReceiptAppt(appt)}
                        className="inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-medium border border-gray-200 text-gray-700 hover:border-primary hover:text-primary transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        View Receipt / Summary
                      </button>
                    )}

                    {appt.queueStatus !== "CANCELLED" && (
                      <label className="inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-medium border border-gray-200 text-gray-700 hover:border-primary hover:text-primary transition-colors cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {appt.attachmentName ? "Replace Report" : "Upload Report"}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,application/pdf,text/plain"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = "";
                            handleUploadAttachment(appt._id, f);
                          }}
                        />
                      </label>
                    )}

                    {appt.attachmentKey && (
                      <button
                        type="button"
                        onClick={() => handleViewAttachment(appt._id)}
                        className="inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-xs font-medium bg-soft-tint text-primary border border-[#C8DCEB] hover:bg-primary hover:text-white transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        View Report ({appt.attachmentName || "File"})
                      </button>
                    )}
                  </div>
                </div>

                {isTracking && (
                  <LiveQueueTracker
                    appointmentId={appt._id}
                    onStatusChange={handleStatusSync}
                    onAppointmentUpdate={handleAppointmentUpdate}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Printable Receipt / Visit Summary Modal */}
      {receiptAppt && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4 text-sm">
            <div className="flex items-center justify-between border-b border-gray-200 pb-3">
              <div className="flex items-center gap-3">
                <img
                  src={assetUrl("/images/mediqueue-icon.png")}
                  alt={brandConfig.appName}
                  className="w-10 h-10 object-contain shrink-0"
                />
                <div>
                  <h3 className="text-lg font-bold text-gray-900">
                    {brandConfig.appName} &mdash; Visit Receipt
                  </h3>
                  <p className="text-xs text-gray-500">
                    Booking ID: {receiptAppt._id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReceiptAppt(null)}
                className="text-gray-400 hover:text-gray-600 text-sm print:hidden"
              >
                Close
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-[#F8F9FD] p-4 rounded-xl border border-gray-200">
              <div>
                <p className="text-xs text-gray-500">Doctor</p>
                <p className="font-semibold text-gray-900">
                  {receiptAppt.doctorId?.name}
                </p>
                <p className="text-xs text-gray-600">
                  {receiptAppt.doctorId?.speciality}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500">Queue Token</p>
                <p className="text-xl font-bold text-primary">
                  #{receiptAppt.tokenNumber}
                </p>
              </div>
              <div>
                <p className="text-xs text-gray-500">Appointment Date &amp; Time</p>
                <p className="font-medium text-gray-900">
                  {receiptAppt.slotDate} at {receiptAppt.slotTime}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500">Fee &amp; Payment</p>
                <p className="font-semibold text-gray-900">
                  {currencySymbol}
                  {receiptAppt.amount} ({receiptAppt.paymentStatus})
                </p>
              </div>
            </div>

            {receiptAppt.razorpayPaymentId && (
              <p className="text-xs text-gray-500">
                Transaction Ref:{" "}
                <span className="font-mono text-gray-700">
                  {receiptAppt.razorpayPaymentId}
                </span>
              </p>
            )}

            {receiptAppt.consultationNotes && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                <p className="text-xs font-semibold uppercase tracking-wider mb-1">
                  Doctor Consultation Notes
                </p>
                <p className="text-sm leading-relaxed">
                  {receiptAppt.consultationNotes}
                </p>
              </div>
            )}

            <div className="flex gap-3 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => setReceiptAppt(null)}
                className="flex-1 py-2.5 rounded-xl border border-gray-300 font-medium text-gray-700"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white font-medium inline-flex items-center justify-center gap-2"
              >
                <Printer className="w-4 h-4" />
                Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Razorpay Payment Link Checkout Modal */}
      {paymentLinkCheckout && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-semibold text-gray-900">
                  Pay via Razorpay Link
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPaymentLinkCheckout(null)}
                className="text-gray-400 hover:text-gray-600 text-sm"
              >
                Close
              </button>
            </div>

            <div className="bg-[#F8F9FD] rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Doctor</span>
                <span className="font-medium text-gray-900">
                  {paymentLinkCheckout.appointment.doctorId?.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Token Number</span>
                <span className="font-medium text-primary">
                  #{paymentLinkCheckout.appointment.tokenNumber}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-gray-200 text-base">
                <span className="font-medium text-gray-900">
                  Consultation Fee
                </span>
                <span className="font-bold text-gray-900">
                  {currencySymbol}
                  {paymentLinkCheckout.appointment.amount}
                </span>
              </div>
              {paymentLinkCheckout.linkAmount &&
                paymentLinkCheckout.linkAmount !==
                  paymentLinkCheckout.appointment.amount && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    Note: This Razorpay link currently requests a fixed amount of{" "}
                    <span className="font-semibold">
                      {currencySymbol}
                      {paymentLinkCheckout.linkAmount}
                    </span>
                    . Confirm the amount on Razorpay before paying.
                  </p>
                )}
            </div>

            {paymentLinkCheckout.linkMode === "live" && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                Live Razorpay link — real funds will be charged if you complete
                payment on the next page.
              </p>
            )}

            <a
              href={paymentLinkCheckout.paymentLinkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              Open Razorpay Payment Link
              <ExternalLink className="w-4 h-4" />
            </a>

            <form
              onSubmit={submitPaymentLinkReference}
              className="pt-3 border-t border-gray-100 space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Already paid? Enter Razorpay Payment ID / UTR Reference
                </label>
                <input
                  type="text"
                  required
                  minLength={6}
                  maxLength={100}
                  value={paymentRefInput}
                  onChange={(e) => setPaymentRefInput(e.target.value)}
                  placeholder="e.g. pay_Q1abc23XYZ4567"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary"
                />
                <p className="text-[11px] text-gray-500 mt-1">
                  Payment stays pending until the hospital admin verifies your
                  reference ID.
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentLinkCheckout(null)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    actionLoading === paymentLinkCheckout.appointment._id
                  }
                  className="flex-1 py-2.5 rounded-xl bg-teal hover:opacity-95 text-white text-sm font-medium transition-opacity disabled:opacity-50"
                >
                  {actionLoading === paymentLinkCheckout.appointment._id
                    ? "Submitting..."
                    : "Submit Reference"}
                </button>
              </div>
            </form>
          </div>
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

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-lg font-semibold text-gray-900">
                Reschedule {rescheduleTarget.doctorId?.name}
              </h3>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="text-gray-400 hover:text-gray-600 text-sm"
              >
                Close
              </button>
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {days.map((day, idx) => (
                <button
                  key={day.dateStr}
                  type="button"
                  onClick={() => {
                    setReschedDayIdx(idx);
                    setReschedSlot("");
                  }}
                  className={`py-2.5 px-3.5 rounded-xl border text-center min-w-[60px] text-xs ${
                    reschedDayIdx === idx
                      ? "bg-primary text-white border-primary"
                      : "bg-white text-gray-700 border-gray-200"
                  }`}
                >
                  <p>{day.dayName}</p>
                  <p className="font-bold text-sm mt-0.5">{day.dayNum}</p>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
              {ALL_TIME_SLOTS.map((slot) => {
                const isBooked = reschedBookedSlots.includes(slot);
                const isPast = isPastSlotToday(slot, reschedActiveDate);
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={isBooked || isPast}
                    onClick={() => setReschedSlot(slot)}
                    className={`px-3.5 py-1.5 rounded-full text-xs border ${
                      isBooked || isPast
                        ? "bg-gray-100 text-gray-400 line-through cursor-not-allowed"
                        : reschedSlot === slot
                        ? "bg-primary text-white border-primary"
                        : "bg-white text-gray-700 border-gray-300 hover:border-primary"
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="flex-1 py-2.5 rounded-xl border border-gray-300 text-sm font-medium text-gray-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!reschedSlot || actionLoading === rescheduleTarget._id}
                onClick={confirmReschedule}
                className="flex-1 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-medium disabled:opacity-50"
              >
                Confirm New Slot
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rating Modal */}
      {reviewTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={submitReview}
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-lg font-semibold text-gray-900">
                Rate {reviewTarget.doctorId?.name}
              </h3>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="text-gray-400 hover:text-gray-600 text-sm"
              >
                Close
              </button>
            </div>

            <div className="flex items-center justify-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingValue(star)}
                  className="p-1"
                >
                  <Star
                    className={`w-8 h-8 ${
                      star <= ratingValue
                        ? "fill-amber-400 text-amber-500"
                        : "text-gray-300"
                    }`}
                  />
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              maxLength={500}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Share feedback on wait time and consultation quality (optional)..."
              className="w-full border border-gray-300 rounded-xl p-3 text-sm focus:outline-none focus:border-primary"
            />

            <button
              type="submit"
              disabled={actionLoading === reviewTarget._id}
              className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-medium disabled:opacity-50"
            >
              Submit Rating
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
