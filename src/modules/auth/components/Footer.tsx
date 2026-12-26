import { LogoSymbol } from "@/components/Logo";
import { ArrowUpRight } from "lucide-react";
import s from "./showcase/showcase.module.css";
export default function Footer() {
  return (
    <footer className={s.footer}>
      <a href="#top" className={s.brand}>
        <LogoSymbol className="size-7" aria-hidden />
        PRism
      </a>
      <a
        className="inline-flex gap-1 items-center"
        href="https://github.com/priyanshu911chaudhary-prog/PRism-Code-Review-Platform"
        target="_blank"
        rel="noopener noreferrer"
      >
        Source on GitHub <ArrowUpRight size={15} />
      </a>
    </footer>
  );
}
