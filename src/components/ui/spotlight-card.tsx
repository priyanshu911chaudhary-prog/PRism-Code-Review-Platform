"use client";

// Lightweight adaptation of React Bits SpotlightCard by David Haz.
// https://reactbits.dev/components/spotlight-card • see react-bits-LICENSE.md
import { Card } from "@/components/ui/card";
import type { ComponentProps } from "react";

export function SpotlightCard({
  className,
  ...props
}: Omit<ComponentProps<typeof Card>, "onPointerMove">) {
  return (
    <Card
      {...props}
      className={`spotlight ${className ?? ""}`}
      onPointerMove={({ currentTarget, clientX, clientY, pointerType }) => {
        if (
          pointerType === "touch" ||
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          return;
        const rect = currentTarget.getBoundingClientRect();
        currentTarget.style.setProperty("--spot-x", clientX - rect.left + "px");
        currentTarget.style.setProperty("--spot-y", clientY - rect.top + "px");
      }}
    />
  );
}
