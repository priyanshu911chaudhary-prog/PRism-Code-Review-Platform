// GitHub returns calendar days, not timestamps. Keep the day unchanged in every timezone.
const dayLabel = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function contributionRange(days: { date: string }[]) {
  if (!days.length) return "";
  const format = (date: string) =>
    dayLabel.format(new Date(date + "T00:00:00Z"));
  return format(days[0].date) + " – " + format(days[days.length - 1].date);
}

export function demoContributionDate(now: Date, week: number, day: number) {
  const date = new Date(now);
  date.setUTCDate(date.getUTCDate() - (51 - week) * 7 - (6 - day));
  return date.toISOString().slice(0, 10);
}
