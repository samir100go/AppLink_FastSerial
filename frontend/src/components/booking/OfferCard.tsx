/*
  One offer card on the choice screen (two-offer booking): the offer's name with a "SAVE ৳100" badge,
  "Pre-book now: ৳97", what's included (+) and left out (−), the "Choose …" button, and
  "Pay ৳X at the chamber" under it. Whole taka only; every amount comes from the server.
*/
import { PayButton } from "@/components/booking/PayButton";
import { words } from "@/data/words";
import type { Offer } from "@/lib/bookingApi";
import { formatFee } from "@/lib/days";

// The two offers that get a card (a Plus member's own screen comes in a later step)
export type CardOfferId = "plus" | "prebook";

type OfferCardProps = {
  offer: Offer & { id: CardOfferId };
  busy: boolean;
  onChoose: () => void;
};

// Shows one offer as a full-width card
export function OfferCard({ offer, busy, onChoose }: OfferCardProps) {
  const id = offer.id;
  const price = formatFee(offer.shownPrice);
  const name = words.booking.offerName[id];
  const save = formatFee(offer.discount);

  return (
    <section aria-label={name} className="flex flex-col gap-3 rounded-2xl border border-line bg-white px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="m-0 text-[17px] font-semibold leading-snug">{name}</h3>
        <span className="flex-none rounded-full bg-brand-soft px-2.5 py-1 text-[12px] font-bold tracking-wide text-brand-ink">
          {words.booking.save(save)}
        </span>
      </div>

      <div className="text-[15px] font-semibold">{words.booking.prebookNow(price)}</div>

      <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-[14px] leading-snug">
        {words.booking.offerIncludes[id](save).map((line) => (
          <li key={line} className="flex gap-2">
            <span aria-hidden="true" className="w-3 flex-none font-bold text-brand">
              +
            </span>
            {line}
          </li>
        ))}
        {words.booking.offerLeavesOut[id].map((line) => (
          <li key={line} className="flex gap-2 text-muted">
            <span aria-hidden="true" className="w-3 flex-none font-bold">
              −
            </span>
            {line}
          </li>
        ))}
      </ul>

      <PayButton
        text={words.booking.chooseOffer[id](price)}
        atChamber={words.booking.payAtChamber(formatFee(offer.payAtChamber))}
        busy={busy}
        onClick={onChoose}
      />
    </section>
  );
}
