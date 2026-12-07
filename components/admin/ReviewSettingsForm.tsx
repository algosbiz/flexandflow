"use client";

import { useActionState } from "react";

import { FormMessage, SubmitButton } from "@/components/admin/SubmitButton";
import { IDLE, type ActionState } from "@/lib/admin/action-state";
import { updateReviewSettingsAction } from "@/lib/admin/review-actions";

export function ReviewSettingsForm({
  rating,
  count,
}: {
  rating: number;
  count: number;
}) {
  const [state, action] = useActionState<ActionState, FormData>(
    updateReviewSettingsAction,
    IDLE,
  );

  return (
    <form action={action}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="admin-label" htmlFor="rating">
            Rating
          </label>
          <input
            id="rating"
            name="rating"
            inputMode="decimal"
            required
            defaultValue={rating.toFixed(1)}
            className="admin-input"
            aria-describedby={state.fields?.rating ? "rating-error" : undefined}
          />
          {state.fields?.rating ? (
            <p id="rating-error" className="mt-1 text-[12px] text-danger">
              {state.fields.rating}
            </p>
          ) : null}
        </div>
        <div>
          <label className="admin-label" htmlFor="reviewCount">
            Number of reviews
          </label>
          <input
            id="reviewCount"
            name="reviewCount"
            inputMode="numeric"
            required
            defaultValue={String(count)}
            className="admin-input"
            aria-describedby={state.fields?.reviewCount ? "reviewCount-error" : undefined}
          />
          {state.fields?.reviewCount ? (
            <p id="reviewCount-error" className="mt-1 text-[12px] text-danger">
              {state.fields.reviewCount}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-3">
        <SubmitButton pendingLabel="Saving…" variant="quiet">
          Save
        </SubmitButton>
      </div>

      <FormMessage state={state} />
    </form>
  );
}
