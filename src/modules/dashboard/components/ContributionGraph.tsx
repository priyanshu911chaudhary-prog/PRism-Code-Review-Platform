"use client";

import { contributionRange } from "../lib/contribution-dates";
import dynamic from "next/dynamic";
const ActivityCalendar = dynamic(
  () => import("react-activity-calendar").then((mod) => mod.ActivityCalendar),
  { ssr: false },
);
import { useTheme } from "next-themes";

import { Spinner } from "@/components/ui/spinner";
import { Empty, EmptyTitle, EmptyDescription } from "@/components/ui/empty";

const calendarTheme = {
  light: ["#edf1f5", "#b8d7ff", "#78a9ec", "#397cd9", "#1657b8"],
  dark: ["#28313b", "#20477c", "#2563cf", "#478dee", "#82b6ff"],
};

const ContributionGraph = ({
  data,
  isLoading,
}: {
  data?: {
    totalContributions: number;
    contributions: { date: string; count: number; level: number }[];
  };
  isLoading: boolean;
}) => {
  const { resolvedTheme } = useTheme();
  if (isLoading) {
    return (
      <div className="flex w-full items-center justify-center p-8">
        <Spinner className="size-6 text-muted-foreground" />
      </div>
    );
  }

  if (!data || !data.contributions.length) {
    return (
      <Empty className="my-4">
        <EmptyTitle>No Contributions Found</EmptyTitle>
        <EmptyDescription>
          We couldn&apos;t find any recent GitHub contributions.
        </EmptyDescription>
      </Empty>
    );
  }

  return (
    <div className="w-full">
      <p className="mb-4 text-sm text-muted-foreground">
        {contributionRange(data.contributions)}
      </p>
      <div className="w-full overflow-x-auto">
        <div className="flex justify-center min-w-max">
          <ActivityCalendar
            data={data.contributions}
            colorScheme={resolvedTheme === "dark" ? "dark" : "light"}
            labels={{ totalCount: "{{count}} contributions" }}
            blockSize={13}
            blockMargin={4}
            fontSize={13}
            showWeekdayLabels
            showMonthLabels
            theme={calendarTheme}
          />
        </div>
      </div>
    </div>
  );
};

export default ContributionGraph;
