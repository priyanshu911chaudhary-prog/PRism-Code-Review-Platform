"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { connectRepository } from "../actions";
import { toast } from "sonner";

export const useConnectRepository = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      owner,
      repo,
      githubId,
    }: {
      owner: string;
      repo: string;
      githubId: number;
    }) => {
      const result = await connectRepository(owner, repo, githubId);
      if (!result.success) throw Error(result.message);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries();
      toast.success("Repository connected successfully");
    },
    onError: (error) => {
      toast.error(error.message);
      console.log(error);
    },
  });
};
