"use server";

/**
 * Saves the Google rating and review count the site shows. Typed in by hand
 * from the Google listing; see `lib/seo/review-settings.ts`.
 *
 * Same rules as every other admin action: the permission is re-checked here,
 * the input is validated, and the change is written to `AuditLog`.
 */
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";

import { IDLE, type ActionState } from "@/lib/admin/action-state";
import { actingAdmin, currentAdmin } from "@/lib/admin/auth";
import { prisma } from "@/lib/db";
import {
  loadReviewSettings,
  REVIEW_SETTINGS_TAG,
  saveReviewSettings,
} from "@/lib/seo/review-settings";

const schema = z.object({
  /* "4,9" is how it is written in Indonesian; accept it. */
  rating: z
    .string()
    .transform((value) => Number(value.trim().replace(",", ".")))
    .pipe(
      z
        .number({ message: "Enter a number, e.g. 5.0" })
        .min(1, "Google ratings run from 1.0 to 5.0.")
        .max(5, "Google ratings run from 1.0 to 5.0.")
        .refine((n) => Math.round(n * 10) === n * 10, "One decimal place, as Google shows it."),
    ),
  /* "1.234" or "1,234" as typed from the listing. */
  reviewCount: z
    .string()
    .transform((value) => value.trim().replace(/[.,\s]/g, ""))
    .pipe(
      z
        .string()
        .regex(/^\d+$/, "Enter the number of reviews, e.g. 214")
        .transform(Number)
        .pipe(z.number().int().min(1, "Enter the number of reviews, e.g. 214").max(1_000_000)),
    ),
});

export async function updateReviewSettingsAction(
  _previous: ActionState,
  form: FormData,
): Promise<ActionState> {
  const admin = await actingAdmin("settings.manage");
  if (!admin) {
    return {
      ...IDLE,
      message: (await currentAdmin())
        ? "Your account does not include this. Ask a super admin for access."
        : "Your session has expired. Sign in again to make this change.",
    };
  }

  const parsed = schema.safeParse({
    rating: String(form.get("rating") ?? ""),
    reviewCount: String(form.get("reviewCount") ?? ""),
  });
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "");
      fields[key] ??= issue.message;
    }
    return { ok: false, message: "Check the fields below.", fields };
  }

  const before = await loadReviewSettings();
  await saveReviewSettings({
    rating: parsed.data.rating,
    reviewCount: parsed.data.reviewCount,
    updatedById: admin.id,
  });

  await prisma.auditLog.create({
    data: {
      actor: admin.email,
      action: "reviewSettings.update",
      entity: "ReviewSettings",
      entityId: "singleton",
      meta: {
        rating: parsed.data.rating,
        reviewCount: parsed.data.reviewCount,
        previousRating: before.rating,
        previousReviewCount: before.count,
      },
    },
  });

  /* Expires the cached figure on every public page that shows it. */
  updateTag(REVIEW_SETTINGS_TAG);
  revalidatePath("/admin/settings");

  return {
    ok: true,
    message: `Saved. The site now shows ${parsed.data.rating.toFixed(1)} from ${parsed.data.reviewCount} Google reviews.`,
  };
}
