"use client";

import { useEffect } from "react";

export function OfflineRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) {
      return;
    }

    void navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" })
      .catch((error: unknown) => console.warn("Easy Seal offline setup failed.", error));
  }, []);

  return null;
}
