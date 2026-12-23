import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { assetUrl } from "../utils/assetUrl";

const DISMISS_KEY = "mq_pwa_banner_dismissed";

export default function InstallAppBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    if (isStandalone || dismissed) return;

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setShowIosHint(false);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isSafari = /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);
    if (isIos && isSafari) {
      setShowIosHint(true);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, [dismissed]);

  if (dismissed || (!deferredPrompt && !showIosHint)) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8 pt-3">
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#0B3B8C] to-[#0A6680] px-4 py-3 text-white shadow-md">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={assetUrl("/images/mediqueue-icon.png")}
            alt="MediQueue"
            className="w-9 h-9 rounded-xl bg-white p-1 object-contain shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">
              Install MediQueue App
            </p>
            {deferredPrompt ? (
              <p className="text-[11px] text-sky-100 truncate">
                Quick access to bookings, live tokens &amp; doctor queue
              </p>
            ) : (
              <p className="text-[11px] text-sky-100 flex items-center gap-1 flex-wrap">
                Tap <Share className="w-3 h-3 inline" /> Share, then{" "}
                <strong>Add to Home Screen</strong>
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {deferredPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B3B8C] hover:bg-sky-50 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Install
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install banner"
            className="p-1.5 rounded-full text-sky-100 hover:bg-white/15"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
