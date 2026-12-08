"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, X, Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const DISMISS_KEY = "bise_pwa_install_dismissed_v1";

function subscribeNoop() {
  return () => {};
}

function getClientPlatformFlags(): string {
  if (typeof window === "undefined") return "server";
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true;
  if (isStandalone) return "standalone";

  try {
    if (window.localStorage.getItem(DISMISS_KEY) === "1") {
      return "dismissed";
    }
  } catch {
    // ignore storage errors
  }

  const ua = window.navigator.userAgent || "";
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);

  return isIos && isSafari ? "ios-safari" : "browser";
}

export default function PwaManager() {
  const platformState = useSyncExternalStore(
    subscribeNoop,
    getClientPlatformFlags,
    () => "server"
  );

  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      const registerSw = () => {
        navigator.serviceWorker
          .register("/sw.js", { scope: "/" })
          .catch(() => {
            // Silently ignore registration errors on unsupported environments
          });
      };

      if (document.readyState === "complete") {
        registerSw();
      } else {
        window.addEventListener("load", registerSw, { once: true });
      }
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    setShowIosGuide(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstalled(true);
      }
      setDeferredPrompt(null);
    } catch {
      setDeferredPrompt(null);
    }
  };

  if (
    installed ||
    dismissed ||
    platformState === "server" ||
    platformState === "standalone" ||
    platformState === "dismissed"
  ) {
    return null;
  }

  const canPromptInstall = Boolean(deferredPrompt);
  const isIosSafari = platformState === "ios-safari";

  if (!canPromptInstall && !isIosSafari) {
    return null;
  }

  return (
    <div className="no-print fixed left-3 right-3 bottom-20 sm:left-auto sm:right-4 lg:bottom-4 z-50 sm:max-w-sm">
      <div className="rounded-2xl border border-emerald-200 bg-white/95 p-3.5 shadow-xl backdrop-blur-md">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
            <Smartphone className="h-5 w-5" />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-slate-900">
              Install BISE Paper Maker
            </p>
            <p className="mt-0.5 text-xs leading-snug text-slate-600">
              {isIosSafari
                ? "Add to your iPhone Home Screen for fast full-screen app access."
                : "Install as an app for one-tap access on mobile or desktop."}
            </p>

            {isIosSafari && showIosGuide && (
              <div className="mt-2 rounded-lg bg-emerald-50 p-2 text-xs text-emerald-900 ring-1 ring-emerald-200">
                1. Tap the{" "}
                <span className="inline-flex items-center gap-0.5 font-semibold">
                  <Share className="h-3.5 w-3.5" /> Share
                </span>{" "}
                button in Safari.
                <br />
                2. Tap{" "}
                <span className="font-semibold">Add to Home Screen</span>.
              </div>
            )}

            <div className="mt-2.5 flex items-center gap-2">
              {canPromptInstall ? (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  Install App
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowIosGuide((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
                >
                  <Share className="h-3.5 w-3.5" />
                  {showIosGuide ? "Hide Steps" : "How to Install"}
                </button>
              )}

              <button
                type="button"
                onClick={handleDismiss}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
              >
                Not now
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install banner"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

