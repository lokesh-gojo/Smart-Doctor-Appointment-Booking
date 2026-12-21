import { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { AlertTriangle, Clock, Tv, ArrowLeft } from "lucide-react";
import axiosClient from "../api/axiosClient";

function todayYMD() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function LobbyDisplay() {
  const { doctorId } = useParams();
  const [date] = useState(todayYMD);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const fetchLobby = useCallback(async () => {
    try {
      const fnUrl = (import.meta.env.VITE_NEON_QUEUE_FUNCTION_URL || "").replace(/\/$/, "");
      if (fnUrl) {
        const res = await fetch(`${fnUrl}/display/${doctorId}/${date}`);
        if (res.ok) {
          const json = await res.json();
          setData(json?.data || null);
          setError("");
          return;
        }
      }
      const res = await axiosClient.get(`/api/queue/display/${doctorId}/${date}`);
      setData(res.data?.data || null);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load lobby display");
    }
  }, [doctorId, date]);

  useEffect(() => {
    fetchLobby();
    const id = setInterval(fetchLobby, 5000);
    return () => clearInterval(id);
  }, [fetchLobby]);

  if (error) {
    return <div className="py-16 text-center text-red-600">{error}</div>;
  }

  if (!data) {
    return <div className="py-16 text-center text-gray-500">Loading waiting-room display...</div>;
  }

  const { doctor, queueState, tokens, summary } = data;
  const activeToken = tokens.find((t) => t.queueStatus === "IN_PROGRESS");
  const waitingTokens = tokens.filter((t) => t.queueStatus === "WAITING");

  return (
    <div className="py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/appointment/${doctorId}`}
          className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-primary"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Doctor Profile
        </Link>
        <span className="inline-flex items-center gap-2 text-xs font-medium px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
          <Tv className="w-3.5 h-3.5" />
          Privacy-Safe Lobby Display (Auto-refreshes every 5s)
        </span>
      </div>

      <div className="bg-primary text-white rounded-3xl p-8 shadow-md flex flex-col md:flex-row items-center justify-between gap-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-white/80">
            {doctor.speciality} &bull; {date}
          </p>
          <h1 className="text-3xl font-bold mt-1">{doctor.name}</h1>
          <p className="text-sm text-white/85 mt-1 flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            Avg consult: {doctor.avgConsultMins} mins
          </p>
          {summary && (
            <div className="flex flex-wrap gap-2 mt-3 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-white/15 text-white font-medium">
                Waiting: {summary.waitingCount}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/15 text-white font-medium">
                Checked-In: {summary.checkedInCount}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/15 text-white font-medium">
                Served Today: {summary.servedCount}
              </span>
            </div>
          )}
        </div>

        <div className="bg-white text-gray-900 rounded-2xl px-8 py-5 text-center min-w-[220px] shadow-lg">
          <p className="text-xs uppercase tracking-wider text-gray-500 font-semibold">
            Now Serving
          </p>
          <p className="text-5xl font-bold text-primary mt-1">
            {queueState.currentToken > 0 ? `#${queueState.currentToken}` : "—"}
          </p>
          {activeToken && (
            <p className="text-sm font-medium text-gray-700 mt-1">
              {activeToken.maskedName}
            </p>
          )}
        </div>
      </div>

      {queueState.delayMinutes > 0 && (
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 font-medium">
          <AlertTriangle className="w-5 h-5 shrink-0 text-red-500" />
          <span>
            Schedule Notice: Doctor is running {queueState.delayMinutes} minutes behind schedule.
          </span>
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Up Next ({waitingTokens.length} Waiting)
        </h2>

        {waitingTokens.length === 0 ? (
          <p className="text-sm text-gray-500 py-4">
            No patients currently waiting in queue.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {waitingTokens.map((tok, index) => (
              <div
                key={tok.tokenNumber}
                className={`p-4 rounded-xl border flex items-center justify-between ${
                  index === 0
                    ? "bg-soft-tint/70 border-[#C8DCEB]"
                    : "bg-[#F8F9FD] border-gray-200"
                }`}
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs text-gray-500">{tok.slotTime}</p>
                    {tok.priorityLevel === "URGENT" && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700">
                        URGENT
                      </span>
                    )}
                    {tok.checkedIn && (
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">
                        At Clinic
                      </span>
                    )}
                  </div>
                  <p className="text-base font-semibold text-gray-900">
                    {tok.maskedName}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xl font-bold text-primary">
                    #{tok.tokenNumber}
                  </span>
                  {index === 0 && (
                    <p className="text-[11px] font-semibold text-amber-700">
                      Up Next
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
