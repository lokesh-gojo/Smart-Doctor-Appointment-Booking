import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "@neon/realtime-react";
import {
  Bell,
  BellOff,
  CheckCheck,
  Clock,
  Flame,
  Megaphone,
  Play,
  RotateCcw,
  Ticket,
  UserX,
  X,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import axiosClient from "../api/axiosClient";
import { realtimeClient } from "../lib/realtimeClient";

const EVENT_META = {
  TOKEN_CALLED: {
    icon: Play,
    ring: "bg-primary text-white",
    toastBorder: "border-primary",
  },
  TOKEN_UP_NEXT: {
    icon: Bell,
    ring: "bg-emerald-500 text-white",
    toastBorder: "border-emerald-400",
  },
  TOKEN_DELAY: {
    icon: Clock,
    ring: "bg-amber-500 text-white",
    toastBorder: "border-amber-400",
  },
  TOKEN_PRIORITY: {
    icon: Flame,
    ring: "bg-red-500 text-white",
    toastBorder: "border-red-400",
  },
  TOKEN_NO_SHOW: {
    icon: UserX,
    ring: "bg-red-100 text-red-700",
    toastBorder: "border-red-300",
  },
  TOKEN_REQUEUED: {
    icon: RotateCcw,
    ring: "bg-amber-100 text-amber-800",
    toastBorder: "border-amber-300",
  },
  TOKEN_CHECKED_IN: {
    icon: CheckCircle2,
    ring: "bg-emerald-100 text-emerald-700",
    toastBorder: "border-emerald-300",
  },
  TOKEN_COMPLETED: {
    icon: CheckCircle2,
    ring: "bg-emerald-100 text-emerald-700",
    toastBorder: "border-emerald-300",
  },
  TOKEN_CANCELLED: {
    icon: XCircle,
    ring: "bg-gray-200 text-gray-700",
    toastBorder: "border-gray-300",
  },
  TOKEN_BOOKED: {
    icon: Ticket,
    ring: "bg-soft-tint text-primary",
    toastBorder: "border-[#C8DCEB]",
  },
};

function playAlertChime(isUrgent = false) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = isUrgent ? [659.25, 880, 1046.5] : [523.25, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.08, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.32);
    });
  } catch {
    // Autoplay may be blocked before user gesture
  }
}

function formatTime(val) {
  if (!val) return "";
  const dt = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(dt.getTime())) return "";
  return dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function NotificationBellView({
  notifications,
  isLoaded = true,
  liveStatus,
  onMarkRead,
  onMarkAllRead,
}) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [toast, setToast] = useState(null);
  const seenIdsRef = useRef(null);
  const containerRef = useRef(null);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );

  // Close dropdown on outside click
  useEffect(() => {
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  // Trigger toast, chime, and browser notification only for newly arrived rows
  useEffect(() => {
    if (!isLoaded) return;
    if (seenIdsRef.current === null) {
      seenIdsRef.current = new Set(notifications.map((n) => n.id));
      return;
    }

    const freshUnread = notifications.find(
      (n) => !n.is_read && !seenIdsRef.current.has(n.id)
    );
    notifications.forEach((n) => seenIdsRef.current.add(n.id));

    if (!freshUnread) return;

    setToast(freshUnread);
    if (soundEnabled) {
      playAlertChime(
        ["TOKEN_CALLED", "TOKEN_PRIORITY"].includes(freshUnread.event_type)
      );
      if (
        typeof Notification !== "undefined" &&
        Notification.permission === "granted"
      ) {
        try {
          new Notification(freshUnread.title, {
            body: freshUnread.message,
          });
        } catch {
          // Ignore browser notification errors
        }
      }
    }
  }, [notifications, isLoaded, soundEnabled]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(t);
  }, [toast]);

  const toggleAlerts = async () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (
      next &&
      typeof Notification !== "undefined" &&
      Notification.permission === "default"
    ) {
      try {
        await Notification.requestPermission();
      } catch {
        // Ignore denied permission
      }
    }
  };

  const handleOpenItem = async (item) => {
    if (!item.is_read) {
      await onMarkRead(item.id);
    }
    setOpen(false);
    navigate("/my-appointments");
  };

  return (
    <>
      <div className="relative" ref={containerRef}>
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Token Notifications"
          className="relative p-2 rounded-full text-white hover:bg-white/20 transition-colors"
        >
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden z-50">
            <div className="px-4 py-3 border-b border-gray-100 bg-[#F8F9FD] flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  Token Notifications
                </p>
                <p className="text-[11px] text-gray-500 flex items-center gap-1.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      liveStatus === "live"
                        ? "bg-emerald-500 animate-pulse"
                        : "bg-amber-400"
                    }`}
                  />
                  {liveStatus === "live"
                    ? "Live via Neon Realtime"
                    : `Sync: ${liveStatus}`}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleAlerts}
                  title={soundEnabled ? "Mute chimes & push" : "Enable chimes & push"}
                  className={`p-1.5 rounded-lg border text-xs ${
                    soundEnabled
                      ? "bg-soft-tint text-primary border-[#C8DCEB]"
                      : "bg-white text-gray-500 border-gray-200"
                  }`}
                >
                  {soundEnabled ? (
                    <Bell className="w-3.5 h-3.5" />
                  ) : (
                    <BellOff className="w-3.5 h-3.5" />
                  )}
                </button>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-medium text-gray-700 hover:border-primary hover:text-primary"
                  >
                    <CheckCheck className="w-3 h-3" />
                    Read all
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
              {notifications.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs text-gray-500">
                  <Megaphone className="w-6 h-6 mx-auto text-gray-300 mb-2" />
                  No token alerts yet. Book an appointment to receive live queue notifications.
                </div>
              ) : (
                notifications.map((item) => {
                  const meta = EVENT_META[item.event_type] || EVENT_META.TOKEN_BOOKED;
                  const Icon = meta.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenItem(item)}
                      className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-gray-50 transition-colors ${
                        item.is_read ? "bg-white" : "bg-soft-tint/35"
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${meta.ring}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-gray-900 truncate">
                            {item.title}
                          </p>
                          <span className="text-[10px] text-gray-400 shrink-0">
                            {formatTime(item.created_at)}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-600 mt-0.5 leading-snug">
                          {item.message}
                        </p>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-gray-100 text-gray-700">
                            Token #{item.token_number}
                          </span>
                          {!item.is_read && (
                            <span className="w-2 h-2 rounded-full bg-primary" />
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate("/my-appointments");
              }}
              className="w-full py-2.5 text-center text-xs font-semibold text-primary bg-gray-50 hover:bg-soft-tint border-t border-gray-100 transition-colors"
            >
              Open My Live Queue &rarr;
            </button>
          </div>
        )}
      </div>

      {/* Global Live Token Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border-2 p-4 flex items-start gap-3 ${
            (EVENT_META[toast.event_type] || EVENT_META.TOKEN_BOOKED).toastBorder
          }`}
        >
          {(() => {
            const meta = EVENT_META[toast.event_type] || EVENT_META.TOKEN_BOOKED;
            const Icon = meta.icon;
            return (
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${meta.ring}`}
              >
                <Icon className="w-4 h-4" />
              </div>
            );
          })()}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-semibold text-gray-900">
                {toast.title}
              </p>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-gray-400 hover:text-gray-600"
                aria-label="Dismiss notification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-gray-600 mt-0.5">{toast.message}</p>
            <button
              type="button"
              onClick={() => {
                onMarkRead(toast.id);
                setToast(null);
                navigate("/my-appointments");
              }}
              className="mt-2 text-xs font-semibold text-primary hover:underline"
            >
              Track Token #{toast.token_number} &rarr;
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function RealtimeNotificationsStream({ sealedQuery, refreshQuery }) {
  const { data, status, utils } = useLiveQuery(sealedQuery, { refreshQuery });

  const handleMarkRead = useCallback(
    async (id) => {
      try {
        const res = await axiosClient.patch(`/api/realtime/notifications/${id}/read`);
        if (res.data?.kind === "committed" && res.data?.txid) {
          await utils.awaitTxId(res.data.txid, 10_000).catch(() => {});
        }
      } catch {
        // Ignore transient network errors
      }
    },
    [utils]
  );

  const handleMarkAllRead = useCallback(async () => {
    try {
      const res = await axiosClient.patch("/api/realtime/notifications/read-all");
      if (res.data?.kind === "committed" && res.data?.txid) {
        await utils.awaitTxId(res.data.txid, 10_000).catch(() => {});
      }
    } catch {
      // Ignore transient network errors
    }
  }, [utils]);

  return (
    <NotificationBellView
      notifications={data ?? []}
      isLoaded={data !== undefined}
      liveStatus={status}
      onMarkRead={handleMarkRead}
      onMarkAllRead={handleMarkAllRead}
    />
  );
}

export default function TokenNotificationBell() {
  const [sealedQuery, setSealedQuery] = useState(null);
  const [fallbackList, setFallbackList] = useState([]);
  const [useFallback, setUseFallback] = useState(!realtimeClient);

  const fetchSealedQuery = useCallback(async () => {
    const res = await axiosClient.post("/api/realtime/notifications/live");
    return res.data;
  }, []);

  const fetchRestNotifications = useCallback(async () => {
    try {
      const res = await axiosClient.get("/api/realtime/notifications");
      setFallbackList(res.data?.data?.notifications || []);
    } catch {
      // Ignore auth or transient errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (!realtimeClient) {
      setUseFallback(true);
      return undefined;
    }

    fetchSealedQuery()
      .then((sealed) => {
        if (active) {
          setSealedQuery(sealed);
          setUseFallback(false);
        }
      })
      .catch(() => {
        if (active) {
          setUseFallback(true);
        }
      });

    return () => {
      active = false;
    };
  }, [fetchSealedQuery]);

  useEffect(() => {
    if (!useFallback) return undefined;
    fetchRestNotifications();
    const id = setInterval(fetchRestNotifications, 10000);
    return () => clearInterval(id);
  }, [useFallback, fetchRestNotifications]);

  if (realtimeClient && sealedQuery && !useFallback) {
    return (
      <RealtimeNotificationsStream
        key={sealedQuery.queryFingerprint}
        sealedQuery={sealedQuery}
        refreshQuery={fetchSealedQuery}
      />
    );
  }

  return (
    <NotificationBellView
      notifications={fallbackList}
      liveStatus="polling"
      onMarkRead={async (id) => {
        await axiosClient
          .patch(`/api/realtime/notifications/${id}/read`)
          .catch(() => {});
        await fetchRestNotifications();
      }}
      onMarkAllRead={async () => {
        await axiosClient
          .patch("/api/realtime/notifications/read-all")
          .catch(() => {});
        await fetchRestNotifications();
      }}
    />
  );
}
