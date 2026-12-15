import { useEffect, useState, useCallback } from "react";
import {
  Play,
  Clock,
  CheckCircle2,
  UserX,
  RefreshCw,
  RotateCcw,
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
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const doctorId = profile?._id;

  const fetchQueue = useCallback(async () => {
    if (!doctorId) return;
    try {
      const res = await axiosClient.get(
        `/api/queue/doctor/${doctorId}/${slotDate}`
      );
      setQueueState(res.data?.data?.queueState || null);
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

  const handleComplete = async (appointmentId) => {
    setBusy(true);
    try {
      const res = await axiosClient.patch(
        `/api/doctor/appointments/${appointmentId}/complete`
      );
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

  const currentDelay = queueState?.delayMinutes || 0;
  const currentToken = queueState?.currentToken || 0;

  return (
    <div className="space-y-6">
      {/* Header & Date Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">
            Live Queue Control
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Call patients in order, broadcast delays, and manage no-shows in real time.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="date"
            value={slotDate}
            onChange={(e) => setSlotDate(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-primary"
          />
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
      <div className="bg-white border border-[#C9D8FF] rounded-2xl p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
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

      {/* Ordered Token Table */}
      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-600">
            <tr>
              <th className="py-3.5 px-4">Token #</th>
              <th className="py-3.5 px-4">Patient</th>
              <th className="py-3.5 px-4">Slot Time</th>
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
            ) : appointments.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-gray-500">
                  No appointments scheduled for {slotDate}.
                </td>
              </tr>
            ) : (
              appointments.map((appt) => {
                const isActive = ["WAITING", "IN_PROGRESS"].includes(
                  appt.queueStatus
                );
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
                      #{appt.tokenNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-gray-900">
                        {appt.patientId?.name || "Patient"}
                      </p>
                      <p className="text-xs text-gray-500">
                        {appt.patientId?.phone || appt.patientId?.email}
                      </p>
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
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleComplete(appt._id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium hover:bg-emerald-100 disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Complete
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleNoShow(appt._id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-medium hover:bg-red-100 disabled:opacity-50"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            No-Show
                          </button>
                        </div>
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
    </div>
  );
}
