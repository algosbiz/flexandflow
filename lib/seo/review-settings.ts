/**
 * The Google rating and review count the site shows, as typed into
 * `/admin/settings/`.
 *
 * Manual on purpose: the owner copies the figure from the Google listing.
 * Saving the form calls `updateTag(REVIEW_SETTINGS_TAG)`, so every page that
 * shows it is regenerated on the next visit — no push, no deploy.
 *
 * Never breaks a page. With no row saved yet, or the database unreachable,
 * it returns the figure in `./reviews.ts`. The failure is caught outside the
 * cache so a database blip is retried on the next render rather than kept.
 */
import "server-only";

import { unstable_cache } from "next/cache";

import { prisma } from "@/lib/db";

import { GOOGLE_REVIEWS } from "./reviews";

export const REVIEW_SETTINGS_TAG = "review-settings";

export type ReviewSummary = {
  rating: number;
  count: number;
  url: string;
  /** When the figure was last saved in the panel; null for the code fallback. */
  updatedAt: Date | null;
};

const SETTINGS_ID = "singleton";

const fallback: ReviewSummary = {
  rating: GOOGLE_REVIEWS.rating,
  count: GOOGLE_REVIEWS.count,
  url: GOOGLE_REVIEWS.url,
  updatedAt: null,
};

/** Uncached, for the admin form: it must show what is stored right now. */
export async function loadReviewSettings(): Promise<ReviewSummary> {
  const row = await prisma.reviewSettings.findUnique({ where: { id: SETTINGS_ID } });
  if (!row) return fallback;
  return { rating: row.rating, count: row.reviewCount, url: GOOGLE_REVIEWS.url, updatedAt: row.updatedAt };
}

const cached = unstable_cache(
  async () => {
    const row = await prisma.reviewSettings.findUnique({ where: { id: SETTINGS_ID } });
    return row ? { rating: row.rating, count: row.reviewCount } : null;
  },
  ["review-settings", "v1"],
  { tags: [REVIEW_SETTINGS_TAG] },
);

/** For the public pages. */
export async function getGoogleReviews(): Promise<ReviewSummary> {
  try {
    const row = await cached();
    return row ? { ...row, url: GOOGLE_REVIEWS.url, updatedAt: null } : fallback;
  } catch (error) {
    console.error(
      `[review-settings] could not read the rating: ${error instanceof Error ? error.message : String(error)}`,
    );
    return fallback;
  }
}

export async function saveReviewSettings(input: {
  rating: number;
  reviewCount: number;
  updatedById: string;
}): Promise<void> {
  await prisma.reviewSettings.upsert({
    where: { id: SETTINGS_ID },
    update: input,
    create: { id: SETTINGS_ID, ...input },
  });
}
