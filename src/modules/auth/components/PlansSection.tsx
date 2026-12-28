"use client";

import {
  Check,
  Minus,
  ScanText,
  Network,
  ArrowDown,
  GitPullRequest,
  Library,
  History,
  LockKeyhole,
} from "lucide-react";
import { ACCOUNT_REVIEWS, TIER_LIMITS } from "@/modules/payment/lib/limits";
import PixelCard from "./showcase/PixelCard";
import { useLandingTheme } from "./showcase/HeaderControls";
import s from "./showcase/showcase.module.css";
import c from "./showcase/plans.module.css";

const shared = [
  {
    icon: Library,
    title: "Repository context",
    text: "Index eligible files and review the diff while the index builds.",
  },
  {
    icon: GitPullRequest,
    title: "GitHub reviews",
    text: "Review automatically or on request. Pause reviews or skip drafts.",
  },
  {
    icon: LockKeyhole,
    title: "Private pre-reviews",
    text: "Check your own pull requests privately, including drafts.",
  },
  {
    icon: History,
    title: "History and usage",
    text: "Track activity, compare revisions and keep reviews after disconnecting.",
  },
];

export default function PlansSection() {
  const dark = useLandingTheme();
  return (
    <section className={c.section} id="plans" aria-labelledby="plans-title">
      <span className={s.kicker}>Subscriptions</span>
      <h2 id="plans-title">Choose your review plan.</h2>
      <div className={c.grid}>
        {(["FREE", "PRO"] as const).map((tier) => {
          const pro = tier === "PRO";
          const Icon = pro ? Network : ScanText;
          const limits = TIER_LIMITS[tier];
          const features = [
            ["Legacy single-prompt review", !pro],
            ["Graph review with five specialists", pro],
            ["Inline findings on GitHub", pro],
            ["Review limits reset each billing cycle", pro],
          ] as const;
          return (
            <PixelCard
              key={tier}
              theme={dark ? "dark" : "light"}
              className={pro ? c.pro : c.free}
              colors={
                pro
                  ? ["#82b6ff", "#2563cf", "#195ac4"]
                  : ["#48d7ce", "#00797a", "#52b5ad"]
              }
              glowColor={pro ? "#2563cf" : "#00797a"}
              gap={10}
              pixelSize={4}
              opacity={0.64}
              origin="pointer"
              noFocus
            >
              <article>
                <header>
                  <h3>
                    <Icon size={23} />
                    {pro ? "Pro" : "Free"}
                  </h3>
                  <span>{pro ? "Price shown at checkout" : "$0"}</span>
                </header>
                <div className={c.total}>
                  <strong>{ACCOUNT_REVIEWS[tier]}</strong> reviews{" "}
                  {pro ? "per billing cycle" : "for life"}
                </div>
                <div className={c.limits}>
                  <span>
                    <b>{limits.repositories}</b> active repositories
                  </span>
                  <span>
                    <b>{limits.reviewsPerRepo}</b> reviews per repo{" "}
                    {pro ? "per cycle" : "for life"}
                  </span>
                </div>
                <ul>
                  {features.map(([label, included]) => (
                    <li key={label} data-included={included}>
                      {included ? (
                        <Check aria-hidden size={17} />
                      ) : (
                        <Minus aria-hidden size={17} />
                      )}
                      <span>
                        <span className="sr-only">
                          {included ? "Included" : "Not included"} –{" "}
                        </span>
                        {label}
                      </span>
                    </li>
                  ))}
                </ul>
                <a href="#sign-in">
                  {pro ? "Sign in to upgrade" : "Get started free"}
                  <ArrowDown size={16} />
                </a>
              </article>
            </PixelCard>
          );
        })}
      </div>
      <h3 className={c.both}>Included in both plans</h3>
      <div className={c.shared}>
        {shared.map(({ icon: Icon, title, text }) => (
          <div key={title}>
            <Icon aria-hidden size={21} />
            <h4>{title}</h4>
            <p>{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
