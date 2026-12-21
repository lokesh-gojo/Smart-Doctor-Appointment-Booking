import { useEffect, useState, useCallback } from "react";
import {
  Play,
  Clock,
  CheckCircle2,
  UserX,
  RefreshCw,
  RotateCcw,
  UserPlus,
  Tv,
  FileText,
  Paperclip,
  Flame,
  UserCheck,
  Megaphone,
} from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { useStaffAuth } from "../../context/StaffAuthContext";

function getTodayYMD() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function LiveQueueControl() {
  const { profile } = useStaffAuth();
  const [slotDate, setSlotDate] = useState(getTodayYMD);
  const [queueState, setQueueState] = useState(null);
  const [queueSummary, setQueueSummary] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  // Walk-in modal state
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInForm, setWalkInForm] = useState({
    walkInName: "",
    walkInPhone: "",
    reason: "",
    priorityLevel: "NORMAL",
  });

  // Consultation notes modal state
  const [completeTarget, setCompleteTarget] = useState(null);
  const [consultNotes, setConsultNotes] = useState("");

  // Live Realtime Announcement state
  const [announceText, setAnnounceText] = useState("");
  const [announceLevel, setAnnounceLevel] = useState("INFO");

  const doctorId = profile?._id;
  const patientPortalUrl =
    import.meta.env.VITE_PATIENT_PORTAL_URL || "http://localhost:5173";

  const fetchQueue = useCallback(async () => {
    if (!doctorId) return;
    try {
      const res = await axiosClient.get(
        `/api/queue/doctor/${doctorId}/${slotDate}`
      );
      setQueueState(res.data?.data?.queueState || null);
      setQueueSummary(res.data?.data?.summary || null);
      setAppointments(res.data?.data?.appointments || []);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load queue",
      });
    } finally {
      setLoading(false);
    }
  }, [doctorId, slotDate]);

  useEffect(() => {
    setLoading(true);
    fetchQueue();
    const intervalId = setInterval(() => {
      fetchQueue();
    }, 10000);
    return () => clearInterval(intervalId);
  }, [fetchQueue]);

  const handleCallNext = async () => {
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await axiosClient.patch("/api/queue/advance", { slotDate });
      setFeedback({ type: "success", text: res.data?.message || "Queue advanced" });
      await fetchQueue();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not advance queue",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDelay = async (nextDelay) => {
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await axiosClient.patch("/api/queue/delay", {
        slotDate,
        delayMinutes: Math.min(240, Math.max(0, nextDelay)),
      });
      setFeedback({
        type: "success",
        text: res.data?.message || "Delay updated",
      });
      await fetchQueue();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not update delay",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAddWalkIn = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await axiosClient.post("/api/queue/walk-in", {
        slotDate,
        walkInName: walkInForm.walkInName,
        walkInPhone: walkInForm.walkInPhone,
        reason: walkInForm.reason,
        priorityLevel: walkInForm.priorityLevel,
      });
      setWalkInOpen(false);
      setWalkInForm({
        walkInName: "",
        walkInPhone: "",
        reason: "",
        priorityLevel: "NORMAL",
      });
      setFeedback({
        type: "success",
        text: res.data?.message || "Walk-in patient added",
      });
      await fetchQueue();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not add walk-in patient",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmComplete = async (e) => {
    e.preventDefault();
    if (!completeTarget) return;
    setBusy(true);
    try {
      const res = await axiosClient.patch(
        `/api/doctor/appointments/${completeTarget._id}/complete`,
        { consultationNotes: consultNotes.trim() }
      );
      setCompleteTarget(null);
      setConsultNotes("");
      setFeedback({
        type: "success",
        text: res.data?.message || "Marked completed",
      });
      await fetchQueue();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to complete appointment",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleNoShow = async (appointmentId) => {
    setBusy(true);
    try {
      const res = await axiosClient.patch(`/api/queue/no-show/${appointmentId}`);
      setFeedback({
        type: "success",
        text: res.data?.message || "Marked as no-show",
      });
      await fetchQueue();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to mark no-show",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCallSpecific = async (appointmentId) => {
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await axiosClient.patch(`/api/queue/call/${appointmentId}`);
      setFeedback({
        type: "success",
        text: res.data?.message || "Token called",
      });
      await fetchQueue();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not call token",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRequeue = async (appointmentId) => {
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await axiosClient.patch(`/api/queue/requeue/${appointmentId}`);
      setFeedback({
        type: "success",
        text: res.data?.message || "Token returned to waiting queue",
      });
      await fetchQueue();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not re-queue token",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCheckIn = async (appt) => {
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await axiosClient.patch(`/api/queue/check-in/${appt._id}`, {
        checkedIn: !appt.checkedIn,
      });
      setFeedback({
        type: "success",
        text: res.data?.message || "Check-in updated",
      });
      await fetchQueue();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not update check-in",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePriority = async (appt) => {
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const nextPriority =
        appt.priorityLevel === "URGENT" ? "NORMAL" : "URGENT";
      const res = await axiosClient.patch(`/api/queue/priority/${appt._id}`, {
        priorityLevel: nextPriority,
      });
      setFeedback({
        type: "success",
        text: res.data?.message || "Priority updated",
      });
      await fetchQueue();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not update priority",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleOpenAttachment = async (appointmentId) => {
    try {
      const res = await axiosClient.get(
        `/api/appointments/${appointmentId}/attachment`
      );
      if (res.data?.data?.url) {
        window.open(res.data.data.url, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not open report attachment",
      });
    }
  };

  const handleBroadcastAnnouncement = async (e) => {
    e.preventDefault();
    if (!announceText.trim()) return;
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      await axiosClient.post("/api/realtime/announcements", {
        slotDate,
        title:
          announceLevel === "ALERT"
            ? "Schedule Alert"
            : announceLevel === "TOKEN_CALL"
            ? "Token Callout"
            : "Clinic Update",
        message: announceText.trim(),
        level: announceLevel,
      });
      setAnnounceText("");
      setFeedback({
        type: "success",
        text: "Live announcement pushed to patients via Neon Realtime.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to publish announcement",
      });
    } finally {
      setBusy(false);
    }
  };

  const currentDelay = queueState?.delayMinutes || 0;
  const currentToken = queueState?.currentToken || 0;

  const filteredAppointments = appointments.filter((appt) => {
    if (statusFilter === "ACTIVE" && !["WAITING", "IN_PROGRESS"].includes(appt.queueStatus)) {
      return false;
    }
    if (statusFilter === "COMPLETED" && appt.queueStatus !== "COMPLETED") {
      return false;
    }
    if (statusFilter === "MISSED" && !["CANCELLED", "NO_SHOW"].includes(appt.queueStatus)) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const name = (appt.patientId?.name || appt.walkInName || "").toLowerCase();
      const tok = `#${appt.tokenNumber}`;
      return name.includes(q) || tok.includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header & Date Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">
            Live Queue Control
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Call patients in order, add walk-ins, broadcast delays, and attach consultation notes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            value={slotDate}
            onChange={(e) => setSlotDate(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={() => setWalkInOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-soft-tint text-primary border border-[#C8DCEB] text-sm font-medium hover:bg-primary hover:text-white transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            Add Walk-In
          </button>
          {doctorId && (
            <a
              href={`${patientPortalUrl}/queue-display/${doctorId}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 bg-white text-sm text-gray-700 hover:border-primary hover:text-primary"
            >
              <Tv className="w-4 h-4" />
              Lobby Display
            </a>
          )}
          <button
            type="button"
            onClick={fetchQueue}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 bg-white text-sm hover:border-primary hover:text-primary"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* Currently Serving Banner + Delay & Advance Controls */}
      <div className="bg-white border border-[#C8DCEB] rounded-2xl p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 rounded-2xl bg-primary text-white flex flex-col items-center justify-center shadow-sm">
            <span className="text-[10px] uppercase tracking-wider text-white/80">
              Serving
            </span>
            <span className="text-2xl font-bold">
              {currentToken > 0 ? `#${currentToken}` : "—"}
            </span>
          </div>

          <div>
            <p className="text-xs text-gray-500 uppercase tracking-wider font-medium">
              Currently Serving Token #
            </p>
            <h2 className="text-2xl font-bold text-gray-900 mt-0.5">
              {currentToken > 0 ? `Token #${currentToken}` : "Not Started"}
            </h2>
            <p className="text-sm text-gray-600 mt-1">
              Active Delay:{" "}
              <span
                className={`font-semibold ${
                  currentDelay > 0 ? "text-red-600" : "text-emerald-600"
                }`}
              >
                {currentDelay} mins
              </span>
              {queueSummary && (
                <span className="ml-3 text-xs text-gray-500">
                  &bull; Waiting: <strong>{queueSummary.waitingCount}</strong>
                  {" | "}Checked-In: <strong>{queueSummary.checkedInCount}</strong>
                  {" | "}Served: <strong>{queueSummary.servedCount}</strong>
                  {queueSummary.nextTokenNumber > 0 && (
                    <>
                      {" | "}Next: <strong className="text-primary">#{queueSummary.nextTokenNumber}</strong>
                    </>
                  )}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleDelay(currentDelay + 10)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-amber-300 bg-amber-50 text-amber-800 text-xs sm:text-sm font-medium hover:bg-amber-100 disabled:opacity-50"
          >
            <Clock className="w-4 h-4" />
            +10 min Delay
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => handleDelay(currentDelay + 15)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-300 bg-red-50 text-red-700 text-xs sm:text-sm font-medium hover:bg-red-100 disabled:opacity-50"
          >
            <Clock className="w-4 h-4" />
            +15 min Delay
          </button>

          <button
            type="button"
            disabled={busy || currentDelay === 0}
            onClick={() => handleDelay(0)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-gray-300 bg-white text-gray-700 text-xs sm:text-sm font-medium hover:bg-gray-50 disabled:opacity-40"
          >
            <RotateCcw className="w-4 h-4" />
            Reset Delay
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleCallNext}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
          >
            <Play className="w-4 h-4 fill-current" />
            Call Next Patient
          </button>
        </div>
      </div>

      {feedback.text && (
        <div
          className={`p-3.5 rounded-xl text-sm ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Broadcast Live Announcement (Neon Realtime) */}
      <form
        onSubmit={handleBroadcastAnnouncement}
        className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-gray-700 shrink-0">
          <Megaphone className="w-4 h-4 text-primary" />
          <span>Live Notice</span>
        </div>
        <select
          value={announceLevel}
          onChange={(e) => setAnnounceLevel(e.target.value)}
          className="border border-gray-300 rounded-lg px-2.5 py-2 text-xs bg-white focus:outline-none focus:border-primary"
        >
          <option value="INFO">Info Update</option>
          <option value="ALERT">Delay / Alert</option>
          <option value="TOKEN_CALL">Token Callout</option>
        </select>
        <input
          type="text"
          value={announceText}
          onChange={(e) => setAnnounceText(e.target.value)}
          placeholder="Push a live Postgres notice to waiting patients (e.g., Break for 10 mins)..."
          maxLength={400}
          className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-primary"
        />
        <button
          type="submit"
          disabled={busy || !announceText.trim()}
          className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-medium disabled:opacity-50"
        >
          Send Live
        </button>
      </form>

      {/* Search & Status Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: "ALL", label: "All Tokens" },
            { key: "ACTIVE", label: "Active Queue" },
            { key: "COMPLETED", label: "Completed" },
            { key: "MISSED", label: "Cancelled / No-Show" },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                statusFilter === tab.key
                  ? "bg-primary text-white border-primary"
                  : "bg-white text-gray-600 border-gray-200 hover:border-primary"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Auto-sync 10s
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search patient or #token..."
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      {/* Ordered Token Table */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-600">
            <tr>
              <th className="py-3.5 px-4">Token #</th>
              <th className="py-3.5 px-4">Patient</th>
              <th className="py-3.5 px-4">Slot / Type</th>
              <th className="py-3.5 px-4">Payment</th>
              <th className="py-3.5 px-4">Queue Status</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-gray-500">
                  Loading queue...
                </td>
              </tr>
            ) : filteredAppointments.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-gray-500">
                  No appointments match the current filter for {slotDate}.
                </td>
              </tr>
            ) : (
              filteredAppointments.map((appt) => {
                const isActive = ["WAITING", "IN_PROGRESS"].includes(
                  appt.queueStatus
                );
                const patientName =
                  appt.patientId?.name || appt.walkInName || "Patient";
                const patientSub =
                  appt.patientId?.phone ||
                  appt.walkInPhone ||
                  appt.patientId?.email ||
                  "";

                return (
                  <tr
                    key={appt._id}
                    className={
                      appt.queueStatus === "IN_PROGRESS"
                        ? "bg-soft-tint/60"
                        : "hover:bg-gray-50"
                    }
                  >
                    <td className="py-3.5 px-4 font-bold text-primary">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>#{appt.tokenNumber}</span>
                        {appt.priorityLevel === "URGENT" && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200">
                            <Flame className="w-2.5 h-2.5" />
                            URGENT
                          </span>
                        )}
                        {queueSummary?.nextTokenNumber === appt.tokenNumber &&
                          appt.queueStatus === "WAITING" && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                              Next
                            </span>
                          )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-gray-900">{patientName}</p>
                        {appt.visitType === "WALK_IN" && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                            Walk-In
                          </span>
                        )}
                        {appt.queueStatus === "WAITING" && (
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                              appt.checkedIn
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-gray-50 text-gray-500 border-gray-200"
                            }`}
                          >
                            {appt.checkedIn ? "Checked In" : "Not Checked In"}
                          </span>
                        )}
                      </div>
                      {patientSub && (
                        <p className="text-xs text-gray-500">{patientSub}</p>
                      )}
                      {appt.reason && (
                        <p className="text-xs text-gray-600 mt-0.5">
                          Reason: {appt.reason}
                        </p>
                      )}
                      {appt.attachmentKey && (
                        <button
                          type="button"
                          onClick={() => handleOpenAttachment(appt._id)}
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-1"
                        >
                          <Paperclip className="w-3 h-3" />
                          {appt.attachmentName || "View Patient Report"}
                        </button>
                      )}
                    </td>
                    <td className="py-3.5 px-4">{appt.slotTime}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                          appt.paymentStatus === "PAID"
                            ? "bg-emerald-50 text-emerald-700"
                            : appt.paymentStatus === "REFUNDED"
                            ? "bg-purple-50 text-purple-700"
                            : "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {appt.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                          appt.queueStatus === "IN_PROGRESS"
                            ? "bg-primary text-white"
                            : appt.queueStatus === "WAITING"
                            ? "bg-amber-50 text-amber-700"
                            : appt.queueStatus === "COMPLETED"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-600"
                        }`}
                      >
                        {appt.queueStatus.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {isActive ? (
                        <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                          {appt.queueStatus === "WAITING" && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleCallSpecific(appt._id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-white text-xs font-medium hover:bg-primary-hover disabled:opacity-50"
                              >
                                <Play className="w-3 h-3 fill-current" />
                                Call Now
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleToggleCheckIn(appt)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium disabled:opacity-50 ${
                                  appt.checkedIn
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-white text-gray-700 border-gray-200 hover:border-emerald-300"
                                }`}
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                {appt.checkedIn ? "Checked" : "Check In"}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleTogglePriority(appt)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium disabled:opacity-50 ${
                                  appt.priorityLevel === "URGENT"
                                    ? "bg-red-50 text-red-700 border-red-200"
                                    : "bg-white text-gray-600 border-gray-200 hover:border-red-300"
                                }`}
                              >
                                <Flame className="w-3.5 h-3.5" />
                                {appt.priorityLevel === "URGENT" ? "Normal" : "Urgent"}
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setCompleteTarget(appt);
                              setConsultNotes(appt.consultationNotes || "");
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium hover:bg-emerald-100 disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Complete
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleNoShow(appt._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-medium hover:bg-red-100 disabled:opacity-50"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            No-Show
                          </button>
                        </div>
                      ) : appt.queueStatus === "NO_SHOW" ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRequeue(appt._id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-medium hover:bg-amber-100 disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Recall / Re-Queue
                        </button>
                      ) : (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Add Walk-In Patient Modal */}
      {walkInOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddWalkIn}
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 text-sm"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-lg font-semibold text-gray-900">
                Add Walk-In Patient ({slotDate})
              </h3>
              <button
                type="button"
                onClick={() => setWalkInOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                Close
              </button>
            </div>

            <div>
              <label className="block font-medium text-gray-700 mb-1">
                Patient Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={walkInForm.walkInName}
                onChange={(e) =>
                  setWalkInForm({ ...walkInForm, walkInName: e.target.value })
                }
                placeholder="Ramesh Kumar"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block font-medium text-gray-700 mb-1">
                Phone Number (Optional)
              </label>
              <input
                type="text"
                value={walkInForm.walkInPhone}
                onChange={(e) =>
                  setWalkInForm({ ...walkInForm, walkInPhone: e.target.value })
                }
                placeholder="+91 98765 43210"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block font-medium text-gray-700 mb-1">
                Symptoms / Reason (Optional)
              </label>
              <input
                type="text"
                value={walkInForm.reason}
                onChange={(e) =>
                  setWalkInForm({ ...walkInForm, reason: e.target.value })
                }
                placeholder="High fever, headache"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block font-medium text-gray-700 mb-1">
                Queue Priority
              </label>
              <select
                value={walkInForm.priorityLevel}
                onChange={(e) =>
                  setWalkInForm({ ...walkInForm, priorityLevel: e.target.value })
                }
                className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:border-primary"
              >
                <option value="NORMAL">Normal (Sequential Token Order)</option>
                <option value="URGENT">Urgent Priority (Next in Queue)</option>
              </select>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setWalkInOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white font-medium disabled:opacity-50"
              >
                Issue Walk-In Token
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Complete & Consultation Notes Modal */}
      {completeTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmComplete}
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 text-sm"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-semibold text-gray-900">
                  Complete Token #{completeTarget.tokenNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCompleteTarget(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                Close
              </button>
            </div>

            <div>
              <label className="block font-medium text-gray-700 mb-1">
                Consultation / Prescription Notes (Optional)
              </label>
              <textarea
                rows={4}
                maxLength={2000}
                value={consultNotes}
                onChange={(e) => setConsultNotes(e.target.value)}
                placeholder="Diagnosis summary, prescribed medication, or follow-up instructions..."
                className="w-full border border-gray-300 rounded-xl p-3 focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setCompleteTarget(null)}
                className="flex-1 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium disabled:opacity-50"
              >
                Mark Completed
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
