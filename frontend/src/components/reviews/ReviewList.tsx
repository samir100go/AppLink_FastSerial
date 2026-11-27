"use client";

/*
  The lower part of the reviews page: the "All reviews" / reason buttons,
  the "AI Insight" button and box, and the list of most recent reviews.
  The reason button only shows if the doctor has reviews about that reason.
*/
import { useState } from "react";
import { AiInsightBox } from "@/components/reviews/AiInsightBox";
import { ReviewItem } from "@/components/reviews/ReviewItem";
import type { CareId, Doctor } from "@/data/doctorTypes";
import type { ReviewSummary } from "@/data/doctorTypes";
import { words } from "@/data/words";
import { getDoctorReviews, hasReviewsAbout } from "@/lib/reviews";

type ReviewListProps = {
  doctor: Doctor;
  summary: ReviewSummary | null;
  careId: CareId | null; // the reason picked on the doctor list, if any
};

// Gives the look of a round filter button, on (picked) or off
function pillStyle(on: boolean) {
  return `min-h-9 rounded-full border px-3.5 text-[13px] whitespace-nowrap ${
    on ? "border-brand bg-brand-soft font-medium text-brand-ink" : "border-line bg-white"
  }`;
}

// Shows the buttons, the AI Insight box and the reviews
export function ReviewList({ doctor, summary, careId }: ReviewListProps) {
  const [reasonOnly, setReasonOnly] = useState(false);
  const [insightOpen, setInsightOpen] = useState(false);

  const reasonButton = careId && hasReviewsAbout(doctor, careId) ? careId : null;
  const allReviews = getDoctorReviews(doctor);
  const shownReviews = reasonOnly && reasonButton ? allReviews.filter((review) => review.reason === reasonButton) : allReviews;

  return (
    <section className="flex flex-col">
      <div className="flex flex-wrap items-center gap-2 px-4 pb-1">
        <button type="button" aria-pressed={!reasonOnly} onClick={() => setReasonOnly(false)} className={pillStyle(!reasonOnly)}>
          {words.reviews.all}
        </button>
        {reasonButton && (
          <button type="button" aria-pressed={reasonOnly} onClick={() => setReasonOnly(true)} className={pillStyle(reasonOnly)}>
            {words.care.reasons[reasonButton]}
          </button>
        )}
        {summary && (
          <button
            type="button"
            aria-expanded={insightOpen}
            onClick={() => setInsightOpen((open) => !open)}
            className={`ml-auto flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium whitespace-nowrap ${
              insightOpen ? "border-ink bg-ink text-white" : "border-line bg-white"
            }`}
          >
            <span aria-hidden="true">✦</span>
            {words.reviews.aiInsight}
          </button>
        )}
      </div>

      {summary && insightOpen && (
        <div className="px-4 pt-3">
          <AiInsightBox insights={summary.insights} reviewCount={doctor.reviewCount} />
        </div>
      )}

      <div className="px-4 pt-5">
        <h2 className="m-0 text-[13px] font-medium text-muted">{words.reviews.mostRecent}</h2>
        <div className="flex flex-col">
          {shownReviews.map((review) => (
            <ReviewItem key={review.id} review={review} />
          ))}
        </div>
      </div>
    </section>
  );
}
