import { LogoSymbol } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { syncSubscriptionStatus } from "@/modules/payment/action";

export const instant = false;

export default async function SuccessPage() {
  const result = await syncSubscriptionStatus();
  if (result.requiresSignIn)
    return (
      <main
        id="main-content"
        className="flex flex-1 items-center justify-center p-5"
      >
        <section className="max-w-lg w-full text-center border rounded-3xl bg-card p-8 shadow-sm space-y-5">
          <LogoSymbol aria-hidden className="size-14 mx-auto" />
          <h1 className="text-3xl font-semibold tracking-tight">
            Check your subscription
          </h1>
          <p className="text-muted-foreground">
            Sign in to continue to your checkout status.
          </p>
          <Button asChild>
            <Link href="/login?checkout=1">Sign in</Link>
          </Button>
        </section>
      </main>
    );

  return (
    <main
      id="main-content"
      className="flex flex-1 items-center justify-center p-5"
    >
      <section className="max-w-lg w-full text-center border rounded-3xl bg-card p-8 shadow-sm space-y-5">
        <LogoSymbol aria-hidden className="size-14 mx-auto" />
        <h1 className="text-3xl font-semibold tracking-tight">
          Subscription status
        </h1>
        <p className="text-muted-foreground">
          {result.success
            ? result.tier === "PRO"
              ? result.status === "CANCELED"
                ? "Your Pro access continues until the end of this billing period."
                : "Your Pro subscription is ready."
              : "Pro access is pending. Check your subscription again shortly."
            : result.error || result.message}
        </p>
        <Button asChild>
          <Link href="/dashboard/subscription">View subscription</Link>
        </Button>
      </section>
    </main>
  );
}
