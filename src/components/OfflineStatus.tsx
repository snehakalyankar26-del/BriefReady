"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export function OfflineStatus() {
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === "offline-ready") setReady(true);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);

    void (async () => {
      await navigator.serviceWorker.register("/sw.js");
      const registration = await navigator.serviceWorker.ready;
      await import("@/lib/pdf-export"); // so PDF export also works offline
      const urls = performance
        .getEntriesByType("resource")
        .map((entry) => entry.name)
        .filter((name) => name.startsWith(`${location.origin}/_next/static/`));
      registration.active?.postMessage({ type: "precache", urls: ["/", ...urls] });
    })().catch(() => {
      // Offline caching is an enhancement; the app still works online.
    });

    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);

  return (
    <p role="status" className="text-xs font-medium text-stone-600">
      {!online ? "Offline — on-device rules in use" : ready ? "Ready to work offline" : ""}
    </p>
  );
}
