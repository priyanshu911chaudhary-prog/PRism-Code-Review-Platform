"use client";
import {
  SquishSwitch,
  useLandingTheme,
} from "@/modules/auth/components/showcase/HeaderControls";
export function LoginThemeToggle() {
  const dark = useLandingTheme();
  return <SquishSwitch dark={dark} />;
}
