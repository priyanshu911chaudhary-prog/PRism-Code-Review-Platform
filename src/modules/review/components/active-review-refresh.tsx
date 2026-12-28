"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function ActiveReviewRefresh({ delay }: { delay?: number }) {
  const router = useRouter();
  useEffect(() => {
    const resumeAt = Date.now() + (delay ?? 0);
    const refresh = () => {
      if (Date.now() >= resumeAt && document.visibilityState === "visible")
        router.refresh();
    };
    const timer = window.setInterval(refresh, delay ?? 5000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router, delay]);
  return null;
}
