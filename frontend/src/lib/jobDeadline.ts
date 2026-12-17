export const getApplicationDeadlineInfo = (
  deadline: string | Date | null | undefined,
  now: number = Date.now(),
) => {
  if (!deadline) return null;

  const date = deadline instanceof Date ? deadline : new Date(deadline);
  if (Number.isNaN(date.getTime())) return null;

  return {
    expired: date.getTime() <= now,
    formatted: new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date),
  };
};
