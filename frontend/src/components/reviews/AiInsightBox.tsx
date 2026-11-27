/*
  The "AI Insight" box: a short list of what patients mention most,
  with + for good points and − for downsides.
  (The points are written by hand for now; real AI will write them later.)
*/
import type { ReviewSummary } from "@/data/doctorTypes";
import { words } from "@/data/words";

type AiInsightBoxProps = {
  insights: ReviewSummary["insights"];
  reviewCount: number;
};

// Shows the pros and cons summary
export function AiInsightBox({ insights, reviewCount }: AiInsightBoxProps) {
  return (
    <div className="flex flex-col gap-2.5 rounded-xl bg-quote px-4 py-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <span className="text-[13.5px] font-semibold">{words.reviews.insightTitle}</span>
        <span className="text-[12px] text-muted">{words.reviews.summarisedFrom(reviewCount)}</span>
      </div>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {insights.map((insight) => (
          <li key={insight.text} className="flex gap-2.5 text-[14px] leading-snug">
            <span className={`flex-none font-semibold ${insight.good ? "text-rising-ink" : "text-brand"}`}>
              {insight.good ? "+" : "−"}
            </span>
            <span>{insight.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
