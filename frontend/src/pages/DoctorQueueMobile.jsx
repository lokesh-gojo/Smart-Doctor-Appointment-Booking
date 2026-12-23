import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  LogOut,
  Play,
  RefreshCw,
  RotateCcw,
  Stethoscope,
  UserX,
} from "lucide-react";
import { assetUrl } from "../utils/assetUrl";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:4000").replace(
  /\/$/,
  ""
);

const TOKEN_KEY = "mq_doctor_token";
const USER_KEY = "mq_doctor_user";

function getLocalTodayYMD() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function doctorApi(token) {
  return axios.create({
    baseURL: API_BASE,
    timeout: 20000,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

const STATUS_BADGE = {
  WAITING: "bg-amber-50 text-amber-700 border-amber-200",
  IN_PROGRESS: "bg-[#EEF4F9] text-[#0B3B8C] border-[#C8DCEB]",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  NO_SHOW: "bg-gray-100 text-gray-600 border-gray-300",
  CANCELLED: "bg-red-50 text-red-700 border-red-200",
};

export default function DoctorQueueMobile() {
  const [doctorToken, setDoctorToken] = useState(
    () => localStorage.getItem(TOKEN_KEY) || ""
  );
  const [doctorUser, setDoctorUser] = useState(() => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  // Login form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // Queue state
  const [slotDate, setSlotDate] = useState(getLocalTodayYMD());
  const [queueState, setQueueState] = useState({
    currentToken: 0,
    delayMinutes: 0,
  });
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ type: "", text: "" });

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setDoctorToken("");
    setDoctorUser(null);
    setAppointments([]);
    setQueueState({ currentToken: 0, delayMinutes: 0 });
  }, []);

  const doctorId = doctorUser?._id || doctorUser?.id || "";

  const loadQueue = useCallback(async () => {
    if (!doctorToken || !doctorId) return;
    setLoading(true);
    try {
      const res = await doctorApi(doctorToken).get(
        `/api/queue/doctor/${doctorId}/${slotDate}`
      );
      const data = res.data?.data || {};
      setQueueState(data.queueState || { currentToken: 0, delayMinutes: 0 });
      setAppointments(data.appointments || []);
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        handleLogout();
        setAuthError("Doctor session expired. Please sign in again.");
      } else {
        setNotice({
          type: "error",
          text: err.response?.data?.message || "Could not load queue.",
        });
      }
    } finally {
      setLoading(false);
    }
  }, [doctorToken, doctorId, slotDate, handleLogout]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleDoctorLogin = async (e) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError("");
    try {
      const res = await axios.post(`${API_BASE}/api/auth/doctor-login`, {
        email: email.trim(),
        password,
      });
      const { token, doctor } = res.data.data;
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(doctor));
      setDoctorToken(token);
      setDoctorUser(doctor);
      setEmail("");
      setPassword("");
    } catch (err) {
      setAuthError(
        err.response?.data?.message || "Invalid doctor email or password"
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const runQueueAction = async (fn, fallbackSuccess) => {
    setBusy(true);
    setNotice({ type: "", text: "" });
    try {
      const res = await fn();
      setNotice({
        type: "success",
        text: res?.data?.message || fallbackSuccess,
      });
      await loadQueue();
    } catch (err) {
      setNotice({
        type: "error",
        text: err.response?.data?.message || "Action failed. Please try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCallNext = () =>
    runQueueAction(
      () => doctorApi(doctorToken).patch("/api/queue/advance", { slotDate }),
      "Called next patient."
    );

  const handleDelay = (minutes) =>
    runQueueAction(
      () =>
        doctorApi(doctorToken).patch("/api/queue/delay", {
          slotDate,
          delayMinutes: minutes,
        }),
      minutes > 0 ? `Delay updated to +${minutes} min.` : "Delay reset."
    );

  const handleComplete = (id) =>
    runQueueAction(
      () =>
        doctorApi(doctorToken).patch(
          `/api/doctor/appointments/${id}/complete`,
          {}
        ),
      "Consultation marked completed."
    );

  const handleNoShow = (id) =>
    runQueueAction(
      () => doctorApi(doctorToken).patch(`/api/queue/no-show/${id}`),
      "Token marked as No-Show."
    );

  const handleRequeue = (id) =>
    runQueueAction(
      () => doctorApi(doctorToken).patch(`/api/queue/requeue/${id}`),
      "Token re-queued as Waiting."
    );

  if (!doctorToken || !doctorUser) {
    return (
      <div className="py-6 max-w-md mx-auto">
        <div className="bg-white rounded-3xl border border-gray-200 shadow-lg p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-2">
            <img
              src={assetUrl("/images/mediqueue-icon.png")}
              alt="MediQueue"
              className="w-14 h-14 mx-auto object-contain"
            />
            <h1 className="text-xl font-bold text-gray-900">
              Doctor Queue Console
            </h1>
            <p className="text-xs text-gray-500">
              Sign in with your doctor email to manage live OPD tokens, delays,
              and consultations directly from your phone.
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
              {authError}
            </div>
          )}

          <form onSubmit={handleDoctorLogin} className="space-y-4 text-sm">
            <div>
              <label className="block font-medium text-gray-700 mb-1">
                Doctor Email
              </label>
              <input
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="doctor@hospital.com"
                className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0A6680]/30 focus:border-[#0A6680]"
              />
            </div>

            <div>
              <label className="block font-medium text-gray-700 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full border border-gray-300 rounded-xl px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0A6680]/30 focus:border-[#0A6680]"
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-xl bg-[#0B3B8C] hover:bg-[#082D6B] text-white font-semibold transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <Stethoscope className="w-4 h-4" />
              {authLoading ? "Signing in..." : "Open Live Queue"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const waitingCount = appointments.filter(
    (a) => a.queueStatus === "WAITING"
  ).length;

  return (
    <div className="py-4 max-w-3xl mx-auto space-y-4">
      {/* Doctor Header */}
      <div className="flex items-center justify-between gap-3 bg-white border border-gray-200 rounded-2xl p-4 shadow-sm">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider font-semibold text-[#0A6680]">
            Doctor Mobile Queue
          </p>
          <h1 className="text-lg font-bold text-gray-900 truncate">
            {doctorUser.name}
          </h1>
          <p className="text-xs text-gray-500 truncate">
            {doctorUser.speciality}
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-red-50 hover:text-red-600 hover:border-red-200 shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {/* Date & Refresh */}
      <div className="flex items-center gap-2">
        <input
          type="date"
          value={slotDate}
          onChange={(e) => setSlotDate(e.target.value)}
          className="flex-1 rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm font-medium text-gray-800 focus:outline-none focus:border-[#0B3B8C]"
        />
        <button
          type="button"
          onClick={loadQueue}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:border-[#0B3B8C]"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Hero Serving Card + Big Call Next CTA */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0B3B8C] via-[#094C86] to-[#0A6680] p-5 text-white shadow-lg space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-sky-200">
              Currently Serving
            </p>
            <p className="text-4xl font-bold mt-0.5">
              {queueState.currentToken > 0
                ? `#${queueState.currentToken}`
                : "Idle"}
            </p>
          </div>
          <div className="text-right space-y-1">
            <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              {waitingCount} waiting
            </span>
            <p className="text-xs text-sky-100">
              Delay: +{queueState.delayMinutes} min
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleCallNext}
          className="w-full py-3.5 rounded-xl bg-white text-[#0B3B8C] text-base font-bold hover:bg-sky-50 transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2 shadow-sm"
        >
          <Play className="w-5 h-5 fill-[#0B3B8C]" />
          Call Next Patient
        </button>
      </div>

      {/* Delay Controls */}
      <div className="bg-white border border-gray-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
          <Clock className="w-4 h-4 text-amber-500" />
          Schedule Delay
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
            +{queueState.delayMinutes}m
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleDelay(queueState.delayMinutes + 10)}
            className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold hover:bg-amber-100 disabled:opacity-50"
          >
            +10 min
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleDelay(queueState.delayMinutes + 15)}
            className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold hover:bg-amber-100 disabled:opacity-50"
          >
            +15 min
          </button>
          <button
            type="button"
            disabled={busy || queueState.delayMinutes === 0}
            onClick={() => handleDelay(0)}
            className="px-3 py-2 rounded-xl border border-gray-300 text-gray-700 text-xs font-semibold hover:bg-gray-50 disabled:opacity-40"
          >
            Reset
          </button>
        </div>
      </div>

      {notice.text && (
        <div
          className={`flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-medium border ${
            notice.type === "error"
              ? "bg-red-50 border-red-200 text-red-700"
              : "bg-emerald-50 border-emerald-200 text-emerald-700"
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {/* Token Cards */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-gray-800 px-1">
          Today&apos;s Token Queue ({appointments.length})
        </h2>

        {loading ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-400">
            Loading tokens...
          </div>
        ) : appointments.length === 0 ? (
          <div className="bg-white border border-dashed border-gray-300 rounded-2xl p-8 text-center text-sm text-gray-500">
            No appointments scheduled for {slotDate}.
          </div>
        ) : (
          appointments.map((appt) => {
            const patientName =
              appt.patientId?.name || appt.walkInName || "Walk-In Patient";
            return (
              <div
                key={appt._id}
                className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#EEF4F9] text-[#0B3B8C] flex items-center justify-center font-bold text-sm shrink-0">
                      #{appt.tokenNumber}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900 truncate">
                        {patientName}
                      </p>
                      <p className="text-xs text-gray-500">
                        {appt.slotTime} &bull; {appt.paymentStatus}
                        {appt.priorityLevel === "URGENT" ? " • URGENT" : ""}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${
                      STATUS_BADGE[appt.queueStatus] || STATUS_BADGE.WAITING
                    }`}
                  >
                    {appt.queueStatus.replace("_", " ")}
                  </span>
                </div>

                {(appt.queueStatus === "WAITING" ||
                  appt.queueStatus === "IN_PROGRESS" ||
                  appt.queueStatus === "NO_SHOW") && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(appt.queueStatus === "WAITING" ||
                      appt.queueStatus === "IN_PROGRESS") && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleComplete(appt._id)}
                          className="flex-1 min-w-[110px] py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Complete
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleNoShow(appt._id)}
                          className="flex-1 min-w-[110px] py-2 rounded-xl bg-gray-100 border border-gray-200 text-gray-700 text-xs font-semibold hover:bg-gray-200 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          <UserX className="w-3.5 h-3.5" />
                          No-Show
                        </button>
                      </>
                    )}
                    {appt.queueStatus === "NO_SHOW" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleRequeue(appt._id)}
                        className="flex-1 py-2 rounded-xl bg-[#EEF4F9] border border-[#C8DCEB] text-[#0B3B8C] text-xs font-semibold hover:bg-[#0B3B8C] hover:text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Re-Queue Patient
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
