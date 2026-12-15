import { useEffect, useState, useCallback } from "react";
import { RefreshCw, AlertTriangle, Clock, Users, Hash, Activity } from "lucide-react";
import axiosClient from "../api/axiosClient";

export default function LiveQueueTracker({ appointmentId, onStatusChange }) {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchStatus = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const res = await axiosClient.get(`/api/queue/status/${appointmentId}`);
        const data = res.data?.data;
        setStatus(data);
        setError("");
        setLastUpdated(new Date());
        if (onStatusChange && data?.queueStatus) {
          onStatusChange(appointmentId, data.queueStatus);
        }
      } catch (err) {
        setError(err.response?.data?.message || "Failed to load live queue status");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [appointmentId, onStatusChange]
  );

  useEffect(() => {
    fetchStatus(false);
    const intervalId = setInterval(() => {
      fetchStatus(false);
    }, 10000);

    return () => clearInterval(intervalId);
  }, [fetchStatus]);

  if (loading) {
    return (
      <div className="mt-4 p-4 rounded-xl bg-soft-tint/60 border border-[#C9D8FF] text-sm text-gray-600">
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
    <div className="mt-4 p-4 sm:p-5 rounded-xl bg-[#F8F9FD] border border-[#C9D8FF] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <h4 className="text-sm font-semibold text-gray-900">
            Live Queue Tracker
          </h4>
          <span className="text-xs text-gray-500">
            (Auto-updates every 10s)
          </span>
        </div>

        <div className="flex items-center gap-3">
          {lastUpdated && (
            <span className="text-xs text-gray-400">
              Updated {lastUpdated.toLocaleTimeString()}
            </span>
          )}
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
      </div>
    </div>
  );
}
