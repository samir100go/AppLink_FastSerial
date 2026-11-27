/*
  The patient quote on a doctor card in the list (cut off after 3 lines).
  If the doctor has a review from a patient with the reason picked under
  "What brings you in?", that one is shown. (The pop-up uses MatchingReviews instead.)
*/
import type { CareId, Doctor } from "@/data/doctorTypes";
import { words } from "@/data/words";
import { formatReviewDate, getQuote } from "@/lib/reviews";

type PatientQuoteProps = {
  doctor: Doctor;
  careId: CareId;
};

// Picks the best matching quote for the chosen reason and shows it
export function PatientQuote({ doctor, careId }: PatientQuoteProps) {
  const quote = getQuote(doctor, careId);
  if (!quote) return null;
  const { review, matchesReason } = quote;
  const label = matchesReason ? words.care.quoteLabels[careId] : words.care.recentQuote;

  return (
    <figure className="m-0 flex flex-col gap-1.5 rounded-xl bg-quote px-3.5 py-3">
      <div className={`text-[12px] font-medium ${matchesReason ? "text-brand-ink" : "text-muted"}`}>{label}</div>
      <blockquote className="m-0 line-clamp-3 text-[14px] leading-snug">
        “{review.text}”
      </blockquote>
      <figcaption className="text-[12.5px] text-muted">
        <span className="font-medium text-ink">{review.author}</span> · {formatReviewDate(review.date)}
      </figcaption>
    </figure>
  );
}
