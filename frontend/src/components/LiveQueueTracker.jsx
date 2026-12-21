import { useEffect, useState, useCallback, useRef } from "react";
import {
  RefreshCw,
  AlertTriangle,
  Clock,
  Users,
  Hash,
  Activity,
  Bell,
  BellOff,
  CheckCircle2,
  Flame,
} from "lucide-react";
import axiosClient from "../api/axiosClient";
import LiveAnnouncementsFeed from "./LiveAnnouncementsFeed";

function playTurnChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.08, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.35);
    });
  } catch {
    // Audio playback blocked by browser autoplay policy
  }
}

export default function LiveQueueTracker({
  appointmentId,
  onStatusChange,
  onAppointmentUpdate,
}) {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [liveMode, setLiveMode] = useState("Polling (10s)");
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const alertedTurnRef = useRef("");
  const alertsEnabledRef = useRef(alertsEnabled);
  const onStatusChangeRef = useRef(onStatusChange);
  const onAppointmentUpdateRef = useRef(onAppointmentUpdate);

  useEffect(() => {
    alertsEnabledRef.current = alertsEnabled;
  }, [alertsEnabled]);
  useEffect(() => {
    onStatusChangeRef.current = onStatusChange;
  }, [onStatusChange]);
  useEffect(() => {
    onAppointmentUpdateRef.current = onAppointmentUpdate;
  }, [onAppointmentUpdate]);

  const handleIncomingStatus = useCallback(
    (data) => {
      if (!data) return;
      setStatus(data);
      setError("");
      setLoading(false);
      setRefreshing(false);
      setLastUpdated(new Date());

      if (onStatusChangeRef.current && data.queueStatus) {
        onStatusChangeRef.current(appointmentId, data.queueStatus);
      }
      if (onAppointmentUpdateRef.current) {
        onAppointmentUpdateRef.current(appointmentId, {
          queueStatus: data.queueStatus,
          checkedIn: Boolean(data.checkedIn),
          priorityLevel: data.priorityLevel || "NORMAL",
        });
      }

      if (alertsEnabledRef.current) {
        const alertKey =
          data.queueStatus === "IN_PROGRESS"
            ? "IN_PROGRESS"
            : data.queueStatus === "WAITING" && data.patientsAhead <= 1
            ? `AHEAD_${data.patientsAhead}`
            : "";

        if (alertKey && alertedTurnRef.current !== alertKey) {
          alertedTurnRef.current = alertKey;
          playTurnChime();
          if (
            typeof Notification !== "undefined" &&
            Notification.permission === "granted"
          ) {
            const msg =
              data.queueStatus === "IN_PROGRESS"
                ? `Token #${data.tokenNumber}: It's your turn now with ${data.doctor?.name}!`
                : data.patientsAhead === 0
                ? `Token #${data.tokenNumber}: You are up next!`
                : `Token #${data.tokenNumber}: Only 1 patient ahead of you.`;
            new Notification("MediQueue Live Alert", { body: msg });
          }
        }
      }
    },
    [appointmentId]
  );

  const handleToggleCheckIn = async () => {
    if (!status || status.queueStatus !== "WAITING") return;
    setCheckingIn(true);
    try {
      const res = await axiosClient.patch(`/api/queue/check-in/${appointmentId}`, {
        checkedIn: !status.checkedIn,
      });
      const updated = res.data?.data?.appointment;
      if (updated) {
        setStatus((prev) =>
          prev
            ? {
                ...prev,
                checkedIn: Boolean(updated.checkedIn),
                checkedInAt: updated.checkedInAt || null,
              }
            : prev
        );
        if (onAppointmentUpdate) {
          onAppointmentUpdate(appointmentId, {
            checkedIn: Boolean(updated.checkedIn),
          });
        }
      }
      await fetchStatus(false);
    } catch (err) {
      setError(err.response?.data?.message || "Could not update check-in");
    } finally {
      setCheckingIn(false);
    }
  };

  const fetchStatus = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await axiosClient.get(`/api/queue/status/${appointmentId}`);
        handleIncomingStatus(res.data?.data);
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load live queue status");
        setLoading(false);
        setRefreshing(false);
      }
    },
    [appointmentId, handleIncomingStatus]
  );

  useEffect(() => {
    fetchStatus(false);

    // Connect SSE stream for instant updates; keep 10s polling fallback
    const token = localStorage.getItem("mq_patient_token");
    const baseUrl = import.meta.env.VITE_API_URL || "http://localhost:4000";
    let eventSource = null;

    if (token && typeof EventSource !== "undefined") {
      eventSource = new EventSource(
        `${baseUrl}/api/queue/stream/${appointmentId}?token=${encodeURIComponent(token)}`
      );
      eventSource.onopen = () => setLiveMode("Live Stream + 10s Sync");
      eventSource.addEventListener("status", (evt) => {
        try {
          const parsed = JSON.parse(evt.data);
          handleIncomingStatus(parsed);
        } catch {
          // Ignore malformed event
        }
      });
      eventSource.onerror = () => {
        setLiveMode("Polling (10s)");
      };
    }

    const intervalId = setInterval(() => {
      fetchStatus(false);
    }, 10000);

    return () => {
      clearInterval(intervalId);
      eventSource?.close();
    };
  }, [appointmentId, fetchStatus, handleIncomingStatus]);

  const toggleAlerts = async () => {
    const next = !alertsEnabled;
    setAlertsEnabled(next);
    if (
      next &&
      typeof Notification !== "undefined" &&
      Notification.permission === "default"
    ) {
      try {
        await Notification.requestPermission();
      } catch {
        // Ignore notification permission denial
      }
    }
  };

  if (loading) {
    return (
      <div className="mt-4 p-4 rounded-xl bg-soft-tint/60 border border-[#C8DCEB] text-sm text-gray-600">
        Loading live queue status...
      </div>
    );
  }

  if (error) {
    return (
      <div className="mt-4 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center justify-between">
        <span>{error}</span>
        <button
          type="button"
          onClick={() => fetchStatus(true)}
          className="px-3 py-1 rounded-lg bg-white border border-red-200 text-xs font-medium hover:bg-red-100"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!status) return null;

  const progressRatio = (() => {
    if (status.queueStatus === "COMPLETED" || status.queueStatus === "IN_PROGRESS") {
      return 100;
    }
    if (!status.tokenNumber || status.tokenNumber <= 1) {
      return status.currentToken > 0 ? 100 : 15;
    }
    const done = Math.max(0, status.tokenNumber - 1 - status.patientsAhead);
    const totalBeforeMe = Math.max(1, status.tokenNumber - 1);
    return Math.min(95, Math.max(10, Math.round((done / totalBeforeMe) * 100)));
  })();

  return (
    <div className="mt-4 p-4 sm:p-5 rounded-xl bg-[#F8F9FD] border border-[#C8DCEB] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <h4 className="text-sm font-semibold text-gray-900">
            Live Queue Tracker
          </h4>
          <span className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
            {liveMode}
          </span>
          {status.priorityLevel === "URGENT" && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
              <Flame className="w-3 h-3" />
              Urgent Priority
            </span>
          )}
          {status.checkedIn && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              <CheckCircle2 className="w-3 h-3" />
              Checked In
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {status.queueStatus === "WAITING" && (
            <button
              type="button"
              disabled={checkingIn}
              onClick={handleToggleCheckIn}
              className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border transition-colors disabled:opacity-50 ${
                status.checkedIn
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                  : "bg-primary text-white border-primary hover:bg-primary-hover"
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {status.checkedIn ? "Checked In" : "I'm at Clinic (Check In)"}
            </button>
          )}
          {lastUpdated && (
            <span className="text-xs text-gray-400 hidden sm:inline">
              Updated {lastUpdated.toLocaleTimeString()}
            </span>
          )}
          <button
            type="button"
            onClick={toggleAlerts}
            title="Toggle Turn Alert Chime"
            className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border transition-colors ${
              alertsEnabled
                ? "bg-soft-tint text-primary border-[#C8DCEB]"
                : "bg-white text-gray-500 border-gray-200"
            }`}
          >
            {alertsEnabled ? (
              <Bell className="w-3.5 h-3.5" />
            ) : (
              <BellOff className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {alertsEnabled ? "Alerts On" : "Muted"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => fetchStatus(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-white border border-gray-200 hover:border-primary hover:text-primary transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {status.queueStatus === "IN_PROGRESS" && (
        <div className="flex items-center gap-2.5 p-3 rounded-lg bg-soft-tint border border-primary/40 text-primary text-xs sm:text-sm font-semibold">
          <Activity className="w-4 h-4 shrink-0" />
          <span>
            It&apos;s your turn now! Please proceed to {status.doctor?.name}&apos;s consultation room.
          </span>
        </div>
      )}

      {status.queueStatus === "WAITING" && status.patientsAhead === 0 && (
        <div className="flex items-center gap-2.5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>
            You are up next! {!status.checkedIn ? "Tap Check In when you reach the clinic." : "Stay near the consultation room."}
          </span>
        </div>
      )}

      {status.delayMinutes > 0 && (
        <div className="flex items-center gap-2.5 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-medium">
          <AlertTriangle className="w-4 h-4 shrink-0 text-red-500" />
          <span>
            Doctor is running {status.delayMinutes} mins behind schedule
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-3 rounded-xl border border-gray-200">
          <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
            <Hash className="w-3.5 h-3.5 text-primary" />
            <span>Your Token</span>
          </div>
          <p className="text-xl font-bold text-gray-900">#{status.tokenNumber}</p>
        </div>

        <div className="bg-white p-3 rounded-xl border border-gray-200">
          <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
            <Activity className="w-3.5 h-3.5 text-primary" />
            <span>Now Serving</span>
          </div>
          <p className="text-xl font-bold text-primary">
            {status.currentToken > 0 ? `#${status.currentToken}` : "Not Started"}
          </p>
        </div>

        <div className="bg-white p-3 rounded-xl border border-gray-200">
          <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
            <Users className="w-3.5 h-3.5 text-amber-500" />
            <span>Patients Ahead</span>
          </div>
          <p className="text-xl font-bold text-gray-900">{status.patientsAhead}</p>
        </div>

        <div className="bg-white p-3 rounded-xl border border-gray-200">
          <div className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
            <Clock className="w-3.5 h-3.5 text-emerald-500" />
            <span>Estimated Wait</span>
          </div>
          <p className="text-xl font-bold text-gray-900">
            {status.queueStatus === "IN_PROGRESS"
              ? "Your Turn!"
              : `${status.estimatedWaitMins} mins`}
          </p>
        </div>
      </div>

      {/* Visual queue progress bar */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs text-gray-500">
          <span>Queue Progress</span>
          <span>
            {status.queueStatus === "IN_PROGRESS"
              ? "In Consultation"
              : status.queueStatus === "COMPLETED"
              ? "Completed"
              : status.patientsAhead === 0
              ? "Up Next"
              : `${status.patientsAhead} ahead (~${status.avgConsultMins}m/patient)`}
          </span>
        </div>
        <div className="w-full h-2.5 bg-soft-tint rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-500"
            style={{ width: `${progressRatio}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-gray-500">
          <span>
            Clinic Today: {status.servedCount ?? 0} served &bull; {status.waitingCount ?? 0} waiting
          </span>
          <span>
            {status.checkedInCount ?? 0} checked in at clinic
          </span>
        </div>
      </div>

      <LiveAnnouncementsFeed
        doctorId={status.doctor?._id}
        slotDate={status.slotDate}
      />
    </div>
  );
}
