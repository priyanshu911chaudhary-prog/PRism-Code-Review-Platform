import type { ReactNode } from "react";
import s from "./showcase/showcase.module.css";
export default function SignInSection({ children }: { children: ReactNode }) {
  return (
    <section id="sign-in" className={s.cta}>
      {children}
    </section>
  );
}
