"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";

type InstallEvent = Event & { prompt: () => Promise<unknown> };

export function useInstall() {
  const prompt = useRef<InstallEvent>(null);
  const [method, setMethod] = useState<"prompt" | "ios" | "safari" | null>(null);

  useEffect(() => {
    if (!window.isSecureContext) return;
    const standalone = window.matchMedia("(display-mode: standalone)");
    const installed = () => standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    const { userAgent, maxTouchPoints } = navigator;
    const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
    const safari = /Macintosh/.test(userAgent) && /Safari\//.test(userAgent) && !/Chrome|Chromium|Edg|OPR/.test(userAgent);
    const update = () => setMethod(installed() ? null : prompt.current ? "prompt" : ios ? "ios" : safari ? "safari" : null);
    const beforeInstall = (event: Event) => {
      event.preventDefault();
      prompt.current = event as InstallEvent;
      update();
    };
    const afterInstall = () => {
      prompt.current = null;
      setMethod(null);
    };
    update();
    window.addEventListener("beforeinstallprompt", beforeInstall);
    window.addEventListener("appinstalled", afterInstall);
    standalone.addEventListener("change", update);
    return () => {
      window.removeEventListener("beforeinstallprompt", beforeInstall);
      window.removeEventListener("appinstalled", afterInstall);
      standalone.removeEventListener("change", update);
    };
  }, []);

  async function install() {
    if (method === "ios") {
      toast("In Safari, tap Share and choose Add to Home Screen.", { id: "install", duration: 8000 });
    } else if (method === "safari") {
      toast("In Safari, open File and choose Add to Dock.", { id: "install", duration: 8000 });
    } else if (prompt.current) {
      const event = prompt.current;
      prompt.current = null;
      setMethod(null);
      try { await event.prompt(); }
      catch { toast.error("The browser could not open the install prompt.", { id: "install" }); }
    }
  }

  return { canInstall: Boolean(method), install };
}
