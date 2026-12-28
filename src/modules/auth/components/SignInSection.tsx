import type { ReactNode } from "react";
import { LogoSymbol } from "@/components/Logo";
import s from "./showcase/showcase.module.css";

export default function SignInSection({ children }: { children: ReactNode }) {
  return (
    <section id="sign-in" className={s.cta} aria-labelledby="signin-title">
      <LogoSymbol width={52} height={52} aria-hidden />
      {children}
    </section>
  );
}
