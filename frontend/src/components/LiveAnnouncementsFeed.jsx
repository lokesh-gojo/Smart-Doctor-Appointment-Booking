import { useCallback, useEffect, useState } from "react";
import { useLiveQuery } from "@neon/realtime-react";
import { Megaphone, Radio } from "lucide-react";
import axiosClient from "../api/axiosClient";
import { realtimeClient } from "../lib/realtimeClient";

const LEVEL_STYLES = {
  INFO: "bg-white border-[#C8DCEB] text-gray-800",
  ALERT: "bg-amber-50 border-amber-200 text-amber-900",
  TOKEN_CALL: "bg-soft-tint border-primary/40 text-primary",
};

function SealedAnnouncementsStream({ sealedQuery, refreshQuery }) {
  const { data, status, error } = useLiveQuery(sealedQuery, { refreshQuery });

  const statusBadge =
    status === "live"
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : status === "error"
      ? "bg-red-50 text-red-700 border-red-200"
      : "bg-amber-50 text-amber-700 border-amber-200";

  return (
    <div className="pt-3 border-t border-[#C8DCEB]/70 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-800">
          <Megaphone className="w-3.5 h-3.5 text-primary" />
          <span>Doctor Live Announcements</span>
        </div>
        <span
          className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border ${statusBadge}`}
        >
          <Radio className="w-3 h-3" />
          Neon Realtime: {status}
        </span>
      </div>

      {status === "error" ? (
        <p className="text-xs text-red-600">
          Live announcements stopped: {error?.message || "Connection error"}
        </p>
      ) : data === undefined ? (
        <p className="text-xs text-gray-500">Connecting to live Postgres announcements...</p>
      ) : data.length === 0 ? (
        <p className="text-xs text-gray-500">
          No clinic announcements posted for today yet. Updates appear here instantly.
        </p>
      ) : (
        <ul className="space-y-2">
          {data.map((item) => {
            const created =
              item.created_at instanceof Date
                ? item.created_at
                : new Date(item.created_at);
            return (
              <li
                key={item.id}
                className={`p-2.5 rounded-lg border text-xs flex items-start justify-between gap-2 ${
                  LEVEL_STYLES[item.level] || LEVEL_STYLES.INFO
                }`}
              >
                <div>
                  <p className="font-semibold">{item.title}</p>
                  <p className="opacity-90 mt-0.5">{item.message}</p>
                </div>
                <span className="text-[10px] opacity-70 whitespace-nowrap">
                  {Number.isNaN(created.getTime())
                    ? ""
                    : created.toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function LiveAnnouncementsFeed({ doctorId, slotDate }) {
  const [sealedQuery, setSealedQuery] = useState(null);
  const [sealError, setSealError] = useState("");

  const fetchSealedQuery = useCallback(async () => {
    const res = await axiosClient.post("/api/realtime/announcements/live", {
      doctorId,
      slotDate,
    });
    return res.data;
  }, [doctorId, slotDate]);

  useEffect(() => {
    let active = true;
    if (!realtimeClient || !doctorId || !slotDate) return undefined;

    fetchSealedQuery()
      .then((sealed) => {
        if (active) {
          setSealedQuery(sealed);
          setSealError("");
        }
      })
      .catch((err) => {
        if (active) {
          setSealError(
            err.response?.data?.message || "Live announcements unavailable"
          );
        }
      });

    return () => {
      active = false;
    };
  }, [doctorId, slotDate, fetchSealedQuery]);

  if (!realtimeClient || !doctorId || !slotDate) {
    return null;
  }

  if (sealError) {
    return (
      <div className="pt-3 border-t border-[#C8DCEB]/70 text-xs text-gray-500">
        {sealError}
      </div>
    );
  }

  if (!sealedQuery) {
    return (
      <div className="pt-3 border-t border-[#C8DCEB]/70 text-xs text-gray-500">
        Sealing live announcement query...
      </div>
    );
  }

  return (
    <SealedAnnouncementsStream
      key={sealedQuery.queryFingerprint}
      sealedQuery={sealedQuery}
      refreshQuery={fetchSealedQuery}
    />
  );
}
