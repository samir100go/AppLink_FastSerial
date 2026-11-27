/*
  The reviews section of the doctor pop-up: every review from patients who came
  with the reason picked under "What brings you in?" (newest first, up to 5),
  each with its stars. If none match, it shows the doctor's newest review instead.
*/
import type { CareId, Doctor } from "@/data/doctorTypes";
import { words } from "@/data/words";
import { formatReviewDate, getPopupReviews, starsText } from "@/lib/reviews";

// The most matching reviews shown in the pop-up; the rest are on the reviews page
const MAX_REVIEWS = 5;

type MatchingReviewsProps = {
  doctor: Doctor;
  careId: CareId;
};

// Shows the heading and one grey box per review
export function MatchingReviews({ doctor, careId }: MatchingReviewsProps) {
  const { reviews, matchesReason } = getPopupReviews(doctor, careId, MAX_REVIEWS);
  if (reviews.length === 0) return null;

  let heading: string = words.care.recentQuote;
  if (matchesReason) heading = reviews.length > 1 ? words.care.quoteLabelsMany[careId] : words.care.quoteLabels[careId];

  return (
    <section className="flex flex-col gap-2">
      <h2 className={`m-0 text-[13.5px] font-semibold ${matchesReason ? "text-brand-ink" : "text-muted"}`}>{heading}</h2>
      {reviews.map((review) => (
        <figure key={review.id} className="m-0 flex flex-col gap-1.5 rounded-xl bg-quote px-3.5 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <span role="img" aria-label={words.reviews.starsLabel(review.stars)} className="text-[13px] font-semibold tracking-wide text-brand-ink">
              {starsText(review.stars)}
            </span>
            <span className="text-[12.5px] text-muted">{formatReviewDate(review.date)}</span>
          </div>
          <blockquote className="m-0 text-[14px] leading-snug">“{review.text}”</blockquote>
          <figcaption className="text-[12.5px] font-medium text-ink">{review.author}</figcaption>
        </figure>
      ))}
    </section>
  );
}
