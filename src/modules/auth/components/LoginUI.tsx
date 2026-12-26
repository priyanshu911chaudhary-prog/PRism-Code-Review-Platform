"use client";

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
      <h2>Try PRism on your next pull request.</h2>
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive text-center">
          {error}
        </p>
      )}

      <Button
        className={s.primary}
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
          className="mx-auto mt-4 flex"
          onClick={handleDemoLogin}
          disabled={isLoading}
        >
          Sign in with Demo Account
        </Button>
      )}
      <p>GitHub sign-in requests access to your repositories.</p>
    </div>
  );
};

export default LoginUI;
