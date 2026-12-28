"use client";

import { ACCOUNT_REVIEWS, TIER_LIMITS } from "@/modules/payment/lib/limits";
import { authClient } from "@/lib/authClient";
import { useRouter } from "next/navigation";
import s from "./showcase/showcase.module.css";
import { Button } from "@/components/ui/button";
import { GithubDark } from "@/components/ui/svgs/githubDark";

const LoginUI = ({
  demo,
  checkout,
  onGithubLogin,
  isLoading,
  setIsLoading,
  error,
  setError,
}: {
  demo: boolean;
  checkout: boolean;
  onGithubLogin: () => Promise<void>;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  error: string | null;
  setError: (message: string | null) => void;
}) => {
  const router = useRouter();
  const { signIn } = authClient;
  const handleDemoLogin = async () => {
    setError(null);
    setIsLoading(true);
    try {
      const res = await signIn.email({
        email: "demo@prism.local",
        password: "Demo@123",
      });
      if (res.error) {
        console.log("Error in Demo Login:", res.error);
        setError("Failed to sign in with Demo Account. Please try again.");
        setIsLoading(false);
      } else {
        router.push(checkout ? "/success" : "/dashboard");
      }
    } catch (error) {
      console.log("Error in Demo Login:", error);
      setError("Failed to sign in with Demo Account. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <div>
      <h2 id="signin-title">
        Start reviewing <span>for free.</span>
      </h2>
      <p className={s.offer}>
        {ACCOUNT_REVIEWS.FREE} lifetime reviews · Up to{" "}
        {TIER_LIMITS.FREE.repositories} connected repositories ·{" "}
        {TIER_LIMITS.FREE.reviewsPerRepo} reviews per repository
      </p>

      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive text-center">
          {error}
        </p>
      )}

      <Button
        className={s.primary}
        aria-busy={isLoading}
        onClick={onGithubLogin}
        disabled={isLoading}
      >
        {isLoading ? (
          <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        ) : (
          <GithubDark className="size-5" aria-hidden />
        )}
        Sign in with GitHub
      </Button>

      {demo && (
        <Button
          variant="secondary"
          className={s.demoLogin}
          onClick={handleDemoLogin}
          disabled={isLoading}
        >
          Sign in with Demo Account
        </Button>
      )}
      <p>
        GitHub will ask for repository access. You choose which repositories to
        connect in PRism.
      </p>
    </div>
  );
};

export default LoginUI;
