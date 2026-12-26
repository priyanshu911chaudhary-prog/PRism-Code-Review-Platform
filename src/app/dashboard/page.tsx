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
  Plus,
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

import Link from "next/link";

import { SpotlightCard } from "@/components/ui/spotlight-card";
import { Button } from "@/components/ui/button";

const StatSkeleton = () => <Skeleton className="h-8 w-16 mt-1" />;

const MainPage = () => {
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
    return <p role="alert">Dashboard activity could not be loaded.</p>;
  const stats = result?.data;
  return (
    <div className="flex flex-col gap-6 w-full max-w-7xl mx-auto">
      <section className="relative isolate overflow-hidden rounded-2xl bg-[#211c53] p-6 text-white sm:p-8">
        <svg
          aria-hidden="true"
          className="absolute inset-y-0 right-0 h-full w-3/4 -z-10 opacity-40 lg:opacity-100"
          viewBox="0 0 800 210"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="ribbon">
              <stop stopColor="#6759ff" stopOpacity="0" />
              <stop offset=".37" stopColor="#56eaff" />
              <stop offset=".65" stopColor="#9c70ff" />
              <stop offset="1" stopColor="#ff92ce" />
            </linearGradient>
          </defs>
          {Array.from({ length: 44 }, (_, i) => (
            <path
              key={i}
              fill="none"
              stroke="url(#ribbon)"
              strokeWidth="1.15"
              d={`M0 200 C 260 230 300 ${-130 + 6 * i} 500 ${60 + 3 * i} S 750 ${210 - 9 * i} 850 ${-30 + 4 * i}`}
            />
          ))}
        </svg>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight break-words">
          Hello, {userName}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-indigo-100">
          Your GitHub activity and AI code reviews.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button
            asChild
            variant="secondary"
            className="bg-white text-[#35257e] hover:bg-indigo-100"
          >
            <Link href="/dashboard/repository">
              <Plus />
              Connect repository
            </Link>
          </Button>
          <Button
            asChild
            variant="ghost"
            className="bg-white/10 text-white hover:bg-white/20 hover:text-white"
          >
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
              tone: "bg-violet-500/10 text-primary",
              note: "Currently connected",
            },
            {
              title: "AI Reviews",
              value: stats?.totalReviews,
              icon: MessageSquare,
              tone: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300",
              note: "Completed all time, including disconnected repos",
            },
            {
              title: "Contributions",
              value: stats?.totalContributions,
              icon: GitCommit,
              tone: "bg-blue-500/10 text-blue-600 dark:text-blue-300",
              note: "Past 12 months",
            },
            {
              title: "Pull requests",
              value: stats?.totalPRs,
              icon: GitPullRequest,
              tone: "bg-orange-500/10 text-orange-700 dark:text-orange-300",
              note: "Created all time",
            },
          ].map(({ title, value, icon: Icon, tone, note }) => (
            <SpotlightCard key={title} className="gap-0 px-(--card-spacing)">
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
              <ChartNoAxesCombined className="text-primary size-5" />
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
            <CalendarDays className="text-primary size-5" />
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
