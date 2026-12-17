interface ErrorWithResponse {
  message?: unknown;
  response?: {
    data?: {
      message?: unknown;
    };
  };
}

export const getErrorMessage = (error: unknown, fallback: string) => {
  if (!error || typeof error !== "object") return fallback;
  const candidate = error as ErrorWithResponse;
  if (typeof candidate.response?.data?.message === "string") {
    return candidate.response.data.message;
  }
  if (typeof candidate.message === "string") return candidate.message;
  return fallback;
};
