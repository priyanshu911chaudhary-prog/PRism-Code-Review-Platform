"use client";
import { readResult } from "@/lib/action-result";

import { useInfiniteQuery } from "@tanstack/react-query";
import { fetchRepositories } from "../actions";

// Refetches replay every loaded page. Allow a throttled page to resume
// once after the server delay, without restarting from page one.
export const useRepositories = () => {
  return useInfiniteQuery({
    queryKey: ["repositories"],
    queryFn: async ({ pageParam = 1, signal }) => {
      let page = await fetchRepositories(pageParam, 10);
      if (!Array.isArray(page) && "retryAfterSeconds" in page) {
        const delay = page.retryAfterSeconds * 1000 + 250;
        await new Promise<void>((resolve) => setTimeout(resolve, delay));
        signal.throwIfAborted();
        page = await fetchRepositories(pageParam, 10);
      }
      const response = readResult(page);
      if (!Array.isArray(response)) throw new Error(response.message);
      return response;
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage, allPages) => {
      if (lastPage.length < 10) {
        return undefined;
      }
      return allPages.length + 1;
    },
  });
};
