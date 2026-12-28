"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

import {
  ArrowUpRight,
  ChartNoAxesCombined,
  CalendarDays,
  GitCommit,
  GitPullRequest,
  MessageSquare,
  GitBranch,
} from "lucide-react";

import { useQuery } from "@tanstack/react-query";

import { getDashboardStats } from "@/modules/dashboard/actions";
import ContributionGraph from "@/modules/dashboard/components/ContributionGraph";
import { authClient } from "@/lib/authClient";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";

import { useRouter } from "next/navigation";
import WebThreads from "@/modules/auth/components/showcase/WebThreads";
import { useLandingTheme } from "@/modules/auth/components/showcase/HeaderControls";
import { HoldButton } from "@/components/ui/commit-controls";
import Link from "next/link";

import { SpotlightCard } from "@/components/ui/spotlight-card";
import { Button } from "@/components/ui/button";

const StatSkeleton = () => <Skeleton className="h-8 w-16 mt-1" />;

const MainPage = () => {
  const dark = useLandingTheme();
  const router = useRouter();
  const {
    data: result,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: async () => await getDashboardStats(),
    refetchOnWindowFocus: false,
  });

  const { data: session } = authClient.useSession();
  const userName = session?.user?.name || "there";

  if (error || result?.ok === false)
    return (
      <p role="alert">
        {result?.ok === false
          ? result.message
          : "Dashboard activity could not be loaded."}
      </p>
    );
  const stats = result?.data;
  return (
    <div className="flex flex-col gap-6 w-full max-w-7xl mx-auto">
      <section className="relative isolate overflow-hidden rounded-2xl border bg-card p-6 text-card-foreground sm:p-8">
        <div aria-hidden className="workspace-threads">
          <WebThreads
            colors={
              dark
                ? ["#2563cf", "#329cf5", "#48d7ce"]
                : ["#195ac4", "#1657b8", "#00797a"]
            }
            coreColor="#82b6ff"
            lightMode={!dark}
            ribbon
            position={0.5}
            speed={0.08}
            threadCount={11}
            frequency={3 * Math.PI}
            spread={0.4}
            thickness={dark ? 1.3 : 1.8}
            grain={0}
            brightness={0.85}
            glow={0.006}
            dpr={1}
            intro={false}
            mouseInteraction={false}
            pulseOnClick={false}
          />
        </div>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight break-words">
          Hello, <span className="text-primary-text">{userName}</span>
        </h1>
        <p className="mt-2 text-sm sm:text-base text-muted-foreground">
          Your GitHub activity and AI code reviews.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <HoldButton
            label="connect repository"
            onConfirm={() => router.push("/dashboard/repository")}
          />
          <Button asChild variant="outline">
            <Link href="/dashboard/reviews">
              View reviews
              <ArrowUpRight />
            </Link>
          </Button>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]">
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-2">
          {[
            {
              title: "Repositories",
              value: stats?.totalRepos,
              icon: GitBranch,
              tone: "bg-primary text-white",
              note: "Currently connected",
            },
            {
              title: "AI Reviews",
              value: stats?.totalReviews,
              icon: MessageSquare,
              tone: "bg-teal-accent/15 text-teal-accent",
              note: "Completed all time, including disconnected repos",
            },
            {
              title: "Contributions",
              value: stats?.totalContributions,
              icon: GitCommit,
              tone: "bg-secondary text-primary-text",
              note: "Past 12 months",
            },
            {
              title: "Pull requests",
              value: stats?.totalPRs,
              icon: GitPullRequest,
              tone: "bg-teal-accent/15 text-teal-accent",
              note: "Created all time",
            },
          ].map(({ title, value, icon: Icon, tone, note }) => (
            <SpotlightCard
              key={title}
              className="stat-tile gap-0 px-(--card-spacing)"
            >
              <div className="flex flex-wrap items-center gap-2 font-medium">
                <span
                  className={`grid size-8 place-items-center rounded-xl ${tone}`}
                >
                  <Icon className="size-[17px]" />
                </span>
                {title}
              </div>
              <div className="mt-3 break-all text-3xl font-semibold tracking-tight tabular-nums">
                {isLoading ? <StatSkeleton /> : (value?.toLocaleString() ?? 0)}
              </div>
              <p className="text-xs mt-1 text-muted-foreground">{note}</p>
            </SpotlightCard>
          ))}
        </div>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <ChartNoAxesCombined className="text-primary-text size-5" />
              Monthly activity
            </CardTitle>
            <CardDescription>Last six months</CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            {isLoading ? (
              <div className="h-full flex items-center justify-center">
                <Spinner className="size-6 text-muted-foreground" />
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart maxBarSize={18} data={stats?.months || []}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="currentColor"
                    className="opacity-10"
                  />
                  <XAxis
                    dataKey="name"
                    tickLine={false}
                    axisLine={false}
                    className="text-xs text-muted-foreground"
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    className="text-xs text-muted-foreground"
                    width={32}
                    allowDecimals={false}
                  />
                  <Tooltip
                    cursor={{ fill: "currentColor", opacity: 0.1 }}
                    contentStyle={{
                      background: "var(--card)",
                      borderRadius: "12px",
                      border: "1px solid var(--border)",
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: "12px", paddingTop: "10px" }}
                  />
                  <Bar
                    isAnimationActive={false}
                    dataKey="contributions"
                    name="Contributions"
                    fill="var(--chart-1)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    isAnimationActive={false}
                    dataKey="prs"
                    name="Pull Requests"
                    fill="var(--chart-2)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    isAnimationActive={false}
                    dataKey="reviews"
                    name="AI Reviews"
                    fill="var(--chart-3)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CalendarDays className="text-primary-text size-5" />
            Contribution activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ContributionGraph data={stats} isLoading={isLoading} />
        </CardContent>
      </Card>
    </div>
  );
};

export default MainPage;
