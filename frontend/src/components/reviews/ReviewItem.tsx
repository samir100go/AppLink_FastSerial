/*
  One patient review in the list: stars, month, the review text,
  and who wrote it (plus the reason they came, if known).
*/
import type { Review } from "@/data/doctorTypes";
import { words } from "@/data/words";
import { formatReviewDate, starsText } from "@/lib/reviews";

// Shows one review
export function ReviewItem({ review }: { review: Review }) {
  return (
    <article className="flex flex-col gap-1.5 border-b border-line-soft py-4">
      <div className="flex items-baseline justify-between gap-3">
        <span role="img" aria-label={words.reviews.starsLabel(review.stars)} className="text-[14px] font-semibold tracking-wide text-brand-ink">
          {starsText(review.stars)}
        </span>
        <span className="text-[12.5px] text-muted">{formatReviewDate(review.date)}</span>
      </div>
      <p className="m-0 text-[14.5px] leading-normal">{review.text}</p>
      <div className="text-[12.5px] text-muted">
        <span className="font-medium text-ink">{review.author}</span>
        {review.reason && <> · {words.care.reasons[review.reason]}</>}
      </div>
    </article>
  );
}
