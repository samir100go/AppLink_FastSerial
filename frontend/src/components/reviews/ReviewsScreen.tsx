"use client";

/*
  The reviews page for one doctor: a top bar with a back arrow, the rating and
  star bars, then the reviews. The reason picked on the doctor list comes in
  through the web address (e.g. "?care=bp").
*/
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RatingSummary } from "@/components/reviews/RatingSummary";
import { ReviewList } from "@/components/reviews/ReviewList";
import type { Doctor } from "@/data/doctorTypes";
import { words } from "@/data/words";
import { cameFromInsideApp } from "@/lib/appHistory";
import { browseAddress } from "@/lib/listAddress";
import { getReviewSummary, toCareId } from "@/lib/reviews";

type ReviewsScreenProps = {
  doctor: Doctor;
};

// Reads the reason from the web address, then shows the review list with it
function ReviewListFromAddress({ doctor }: ReviewsScreenProps) {
  const careId = toCareId(useSearchParams().get("care"));
  return <ReviewList doctor={doctor} summary={getReviewSummary(doctor)} careId={careId} />;
}

// The whole reviews screen
export function ReviewsScreen({ doctor }: ReviewsScreenProps) {
  const router = useRouter();
  const summary = getReviewSummary(doctor);

  // Back arrow: go back to the doctor pop-up, or to the doctor list if this page was opened straight from a link
  function goBack() {
    if (cameFromInsideApp()) router.back();
    else router.push(browseAddress(doctor.doctorType));
  }

  return (
    <main className="min-h-dvh bg-white pb-10">
      <header className="sticky top-0 z-20 flex items-center gap-2 border-b border-line-soft bg-white px-2 py-2.5">
        <button
          type="button"
          onClick={goBack}
          aria-label={words.reviews.back}
          className="flex h-10 w-10 flex-none items-center justify-center rounded-full text-ink active:bg-quote"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <div className="min-w-0">
          <h1 className="m-0 truncate text-[16px] font-semibold leading-tight">{doctor.name}</h1>
          <div className="text-[12.5px] text-muted">{words.reviews.title}</div>
        </div>
      </header>

      {summary && <RatingSummary doctor={doctor} summary={summary} />}

      <Suspense fallback={<ReviewList doctor={doctor} summary={summary} careId={null} />}>
        <ReviewListFromAddress doctor={doctor} />
      </Suspense>
    </main>
  );
}
