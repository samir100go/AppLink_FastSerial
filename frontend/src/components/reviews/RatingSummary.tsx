/*
  The top of the reviews page: the big rating number, the total number of
  reviews, and one bar per star level (5 stars down to 1 star).
*/
import type { Doctor } from "@/data/doctorTypes";
import type { ReviewSummary } from "@/data/doctorTypes";
import { words } from "@/data/words";

type RatingSummaryProps = {
  doctor: Doctor;
  summary: ReviewSummary;
};

// Shows the rating and the five star bars
export function RatingSummary({ doctor, summary }: RatingSummaryProps) {
  const total = summary.starCounts.reduce((sum, count) => sum + count, 0);

  return (
    <section className="flex items-center gap-6 px-4 py-5">
      <div className="flex flex-none flex-col gap-1">
        <div className="text-[40px] font-semibold leading-none tracking-tight">{doctor.rating.toFixed(1)}</div>
        <div className="text-[13px] text-muted">{words.reviews.total(doctor.reviewCount)}</div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {summary.starCounts.map((count, index) => {
          const stars = 5 - index;
          const percent = total > 0 ? (count / total) * 100 : 0;
          return (
            <div key={stars} aria-label={words.reviews.barLabel(stars, count)} className="flex items-center gap-2.5 text-[12.5px] text-body">
              <span aria-hidden="true" className="w-6 flex-none">{stars}★</span>
              <div aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-quote">
                <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
              </div>
              <span aria-hidden="true" className="w-8 flex-none text-right text-muted">{count}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
