"use client";

import { authClient } from "@/lib/authClient";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  getSubscriptionData,
  syncSubscriptionStatus,
  cancelSubscription,
} from "@/modules/payment/action";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  CheckCircle2,
  XCircle,
  Sparkles,
  CreditCard,
  RefreshCw,
  Zap,
} from "lucide-react";
import { SpotlightCard } from "@/components/ui/spotlight-card";
import { PageHeader } from "@/components/PageHeader";
import { ErrorState } from "@/components/ErrorState";

const PLAN_FEATURES = {
  free: [
    { name: "5 active repositories", included: true },
    { name: "5 reviews per repository, 25 total for life", included: true },
    { name: "Legacy single-prompt reviews", included: true },
  ],
  pro: [
    { name: "10 active repositories", included: true },
    {
      name: "25 reviews per repository, 250 total per billing cycle",
      included: true,
    },
    { name: "Graph specialist reviews with inline findings", included: true },
  ],
};

export default function SubscriptionPage() {
  const { checkout, customer } = authClient;
  const router = useRouter();

  const [visible, setVisible] = useState(5);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);
  const [syncLoading, setSyncLoading] = useState(false);
  const [downgradeLoading, setDowngradeLoading] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["subscription-data"],
    queryFn: getSubscriptionData,
    refetchOnWindowFocus: true,
  });

  const handleSync = async () => {
    try {
      setSyncLoading(true);
      const result = await syncSubscriptionStatus();
      if (result.success) {
        toast.success("Subscription Synced successfully!");
        refetch();
      } else if (result.pending) {
        toast.info(result.message);
      } else {
        toast.error(result.error || "Failed to sync subscription");
      }
    } catch {
      toast.error("Failed to sync subscription");
    } finally {
      setSyncLoading(false);
    }
  };

  const handleUpgrade = async () => {
    setCheckoutLoading(true);
    try {
      await checkout({
        slug: "PRism",
      });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to start checkout",
      );
    } finally {
      setCheckoutLoading(false);
    }
  };

  const handleManage = async () => {
    setPortalLoading(true);
    try {
      await customer.portal();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to open portal");
    } finally {
      setPortalLoading(false);
    }
  };

  const handleDowngrade = async () => {
    setDowngradeLoading(true);
    try {
      const result = await cancelSubscription();
      if (result.success) {
        toast.success(result.message || "Successfully downgraded to Free plan");
        refetch();
      } else {
        toast.error(result.error || "Failed to downgrade subscription");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to downgrade subscription",
      );
    } finally {
      setDowngradeLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6 w-full max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-full max-w-96" />
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-32" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-24 w-full" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <Skeleton className="h-6 w-32" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-24 w-full" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <ErrorState
          title="Something went wrong"
          message="We couldn't load your subscription data. Please try again later."
        >
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="mr-2 size-4" />
            Try Again
          </Button>
        </ErrorState>
      </div>
    );
  }

  if (!data?.user) {
    return (
      <div className="container mx-auto p-6 max-w-5xl flex items-center justify-center min-h-[60vh]">
        <Card className="max-w-md text-center">
          <CardHeader>
            <CardTitle>Not Logged In</CardTitle>
            <CardDescription>
              You must be logged in to view your subscription details.
            </CardDescription>
          </CardHeader>
          <CardFooter className="justify-center">
            <Button onClick={() => router.push("/login")}>Go to Login</Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  const currentTier = data.user.subscriptionTier;
  const isPro = currentTier === "PRO";
  const isActive = data.user.subscriptionStatus === "ACTIVE";

  const repositoriesCount = data.limits?.repositories?.current || 0;
  const repositoriesLimit = data.limits?.repositories?.limit || 5;
  const repositoriesPercentage = Math.min(
    (repositoriesCount / repositoriesLimit) * 100,
    100,
  );

  return (
    <div className="flex flex-col gap-6 w-full max-w-7xl mx-auto">
      {/* Header Area */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <PageHeader
          title="Subscription"
          description="Manage your billing plan, usage, and preferences."
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSync}
            disabled={syncLoading || isLoading}
          >
            <RefreshCw
              className={`mr-2 size-4 ${syncLoading ? "animate-spin" : ""}`}
            />
            {syncLoading ? "Syncing..." : "Sync Status"}
          </Button>
          {isActive && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleManage}
              disabled={portalLoading}
            >
              <CreditCard className="mr-2 size-4" />
              {portalLoading ? "Loading..." : "Manage Billing"}
            </Button>
          )}
        </div>
      </div>

      {/* Current Usage Overview */}
      <div className="grid md:grid-cols-2 gap-6">
        <SpotlightCard className="bg-gradient-to-br from-secondary to-card">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              Current Plan
              <Badge
                variant={isPro ? "default" : "secondary"}
                className="ml-auto"
              >
                {currentTier}
              </Badge>
            </CardTitle>
            <CardDescription>
              {isPro
                ? "Your Pro plan includes higher usage limits."
                : "You are currently on the free tier."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mt-4 flex items-center justify-between text-sm font-medium">
              <span>Active connections</span>
              <span>{`${repositoriesCount} / ${repositoriesLimit}`}</span>
            </div>
            <Progress value={repositoriesPercentage} className="h-2 mt-2" />
          </CardContent>
        </SpotlightCard>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              Account Details
            </CardTitle>
            <CardDescription>
              Your basic account information and status.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-3 text-sm">
              <span className="text-muted-foreground">Email:</span>
              <span className="font-medium truncate">{data.user.email}</span>
              <span className="text-muted-foreground">Status:</span>
              <span className="font-medium flex items-center gap-1">
                {isActive ? (
                  <>
                    <div className="size-2 rounded-full bg-success" /> Active
                  </>
                ) : (
                  <>
                    <div className="size-2 rounded-full bg-warning" /> Inactive
                  </>
                )}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {data.limits && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Review usage</CardTitle>
            <CardDescription>
              {isPro
                ? "Pro usage resets each billing cycle."
                : "Free usage lasts for the lifetime of your account."}{" "}
              Disconnecting frees a connection slot and preserves review usage.
              {data.limits.periodEnd && (
                <>
                  {" "}
                  Current period ends{" "}
                  {new Date(data.limits.periodEnd).toLocaleDateString()}.
                </>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2 justify-between text-sm font-medium">
              <span>
                Account reviews · {data.limits.account.pending} pending
              </span>
              <span>
                {data.limits.account.current} / {data.limits.account.limit}
              </span>
            </div>
            <Progress
              value={Math.min(
                100,
                (100 * data.limits.account.current) / data.limits.account.limit,
              )}
              className="h-2"
            />
            {data.limits.account.current >= data.limits.account.limit && (
              <p className="text-sm">Account review limit reached.</p>
            )}
            <ul className="divide-y">
              {data.limits.reviews.slice(0, visible).map((repo) => (
                <li
                  key={repo.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="break-all font-medium">{repo.fullName}</p>
                    <p className="text-muted-foreground">
                      {repo.disconnectedAt ? "Disconnected" : "Connected"} ·{" "}
                      {repo.pending} pending · {repo.remaining} remaining
                    </p>
                  </div>
                  <span className="tabular-nums">
                    {repo.current} / {repo.limit}
                  </span>
                </li>
              ))}
            </ul>
            {visible < data.limits.reviews.length && (
              <Button
                variant="outline"
                onClick={() => setVisible((n) => n + 10)}
              >
                Show more repositories
              </Button>
            )}
          </CardContent>
        </Card>
      )}
      <div className="py-4">
        <h2 className="text-2xl font-bold tracking-tight mb-6">
          Available Plans
        </h2>
        <div className="grid lg:grid-cols-2 gap-5">
          {/* Free Plan */}
          <Card
            className={`relative flex flex-col ${!isPro ? "border-primary/50 shadow-md ring-1 ring-primary/20" : ""}`}
          >
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-3">
                Free {!isPro && <Badge>Current plan</Badge>}
              </CardTitle>
              <CardDescription>
                Perfect for personal projects and trying things out.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 space-y-6">
              <div className="text-3xl font-bold">
                $0
                <span className="text-base font-normal text-muted-foreground">
                  /mo
                </span>
              </div>
              <ul className="space-y-3">
                {PLAN_FEATURES.free.map((feature, i) => (
                  <li key={i} className="flex items-center gap-3 text-sm">
                    {feature.included ? (
                      <CheckCircle2 className="size-4 text-primary" />
                    ) : (
                      <XCircle className="size-4 text-muted-foreground opacity-50" />
                    )}
                    <span
                      className={
                        feature.included
                          ? "text-foreground"
                          : "text-muted-foreground"
                      }
                    >
                      {feature.name}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
            <CardFooter>
              {!isPro ? (
                <Button className="w-full" variant="secondary" disabled={true}>
                  Current Plan
                </Button>
              ) : (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      className="w-full"
                      variant="destructive"
                      disabled={downgradeLoading}
                    >
                      {downgradeLoading ? "Cancelling..." : "Downgrade to Free"}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        Downgrade to Free plan?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to downgrade to the Free plan?
                        Your Pro features will remain active until the end of
                        your current billing period.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleDowngrade}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Confirm Downgrade
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </CardFooter>
          </Card>

          {/* Pro Plan */}
          <Card
            className={`relative flex flex-col ${isPro ? "border-primary shadow-md ring-1 ring-primary/50" : "bg-gradient-to-br from-card to-primary/5"}`}
          >
            {!isPro && (
              <div className="absolute top-5 right-4">
                <Badge className="bg-gradient-to-r from-[#5942d6] to-[#7035c9] text-white border-0 shadow-lg px-3 py-1">
                  <Sparkles className="size-3 mr-1" />
                  Recommended
                </Badge>
              </div>
            )}
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                Pro {isPro && <Badge>Current plan</Badge>}
              </CardTitle>
              <CardDescription>
                Higher limits for repositories and reviews, with fair-use caps.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 space-y-6">
              <div className="text-2xl font-semibold">
                See price at checkout
              </div>
              <ul className="space-y-3">
                {PLAN_FEATURES.pro.map((feature, i) => (
                  <li key={i} className="flex items-center gap-3 text-sm">
                    {feature.included ? (
                      <CheckCircle2 className="size-4 text-primary" />
                    ) : (
                      <XCircle className="size-4 text-muted-foreground opacity-50" />
                    )}
                    <span
                      className={
                        feature.included
                          ? "text-foreground"
                          : "text-muted-foreground"
                      }
                    >
                      {feature.name}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
            <CardFooter>
              {isPro ? (
                <Button
                  className="w-full bg-gradient-to-r from-[#5942d6] to-[#7035c9] hover:opacity-90 text-white"
                  onClick={handleManage}
                  disabled={portalLoading}
                >
                  Manage Subscription
                </Button>
              ) : (
                <Button
                  className="w-full bg-gradient-to-r from-[#5942d6] to-[#7035c9] hover:opacity-90 text-white"
                  onClick={handleUpgrade}
                  disabled={checkoutLoading}
                >
                  {checkoutLoading ? "Preparing Checkout..." : "Upgrade to Pro"}
                  {!checkoutLoading && <Zap className="size-4 ml-2" />}
                </Button>
              )}
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
