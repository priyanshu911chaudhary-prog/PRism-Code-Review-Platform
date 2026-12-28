"use client";

import { useState } from "react";
import { authClient } from "@/lib/authClient";
import { githubLogin } from "./github-login";
import StickyHeader from "./StickyHeader";
import HeroSection from "./HeroSection";
import ProblemSection from "./ProblemSection";
import TechnologyStrip from "./TechnologyStrip";
import ReviewComparison from "./ReviewComparison";
import PipelineSection from "./PipelineSection";
import DashboardShowcase from "./DashboardShowcase";
import PlansSection from "./PlansSection";
import SecuritySection from "./SecuritySection";
import TrustSection from "./TrustSection";
import SignInSection from "./SignInSection";
import LoginUI from "./LoginUI";
import s from "./showcase/showcase.module.css";
import Footer from "./Footer";

export default function LoginPage({
  demo,
  checkout,
}: {
  demo: boolean;
  checkout: boolean;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGithubLogin = () =>
    githubLogin(
      () =>
        authClient.signIn.social({
          provider: "github",
          ...(checkout && { callbackURL: "/success" }),
        }),
      setIsLoading,
      (message) => {
        setError(message);
        if (message) {
          document.getElementById("sign-in")?.scrollIntoView();
        }
      },
    );

  return (
    <div className={s.page} id="top">
      <StickyHeader
        onGithubLogin={handleGithubLogin}
        isLoading={isLoading}
        error={error}
      />
      <div className="flex-1">
        <HeroSection
          error={!!error}
          onGithubLogin={handleGithubLogin}
          isLoading={isLoading}
        />
        <ProblemSection />
        <TechnologyStrip />
        <PipelineSection />
        <DashboardShowcase />
        <ReviewComparison />
        <SecuritySection />
        <PlansSection />
        <TrustSection />
        <SignInSection>
          <LoginUI
            demo={demo}
            checkout={checkout}
            onGithubLogin={handleGithubLogin}
            isLoading={isLoading}
            setIsLoading={setIsLoading}
            error={error}
            setError={setError}
          />
        </SignInSection>
      </div>
      <Footer />
    </div>
  );
}
