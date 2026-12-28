"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { updateReviewControl } from "../actions";

export function ReviewControls(props: {
  repositoryId: string;
  generation: number;
  reviewsPaused: boolean;
  skipDraftReviews: boolean;
}) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: updateReviewControl,
    onSuccess: async (result) => {
      if (!result.success) {
        toast.error(result.message);
        return;
      }
      await queryClient.invalidateQueries({
        queryKey: ["repository-review-readiness"],
      });
      toast.success("Review settings saved");
    },
    onError: () => toast.error("Review settings could not be saved."),
  });
  return (
    <fieldset
      className="mt-4 border-t pt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm"
      disabled={mutation.isPending}
    >
      <legend className="pt-4 text-xs text-muted-foreground">
        Automatic reviews
      </legend>
      {(
        [
          ["reviewsPaused", "Pause reviews"],
          ["skipDraftReviews", "Skip drafts until ready"],
        ] as const
      ).map(([control, label]) => (
        <label
          key={control}
          className="inline-flex items-center gap-2 cursor-pointer"
        >
          <input
            type="checkbox"
            className="accent-primary"
            checked={props[control]}
            onChange={(event) =>
              mutation.mutate({
                id: props.repositoryId,
                generation: props.generation,
                control,
                enabled: event.currentTarget.checked,
              })
            }
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}
