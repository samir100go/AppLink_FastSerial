/*
  Booking: the offer choice (two-offer booking, 9 Dec), right after the number screen.
  "Choose how to pre-book", then FastSerial Plus and pre-book only as stacked full-width cards.
  A card the server leaves out (e.g. pre-book only switched off) simply doesn't show.
*/
import { BookingMessage } from "@/components/booking/BookingMessage";
import { OfferCard, type CardOfferId } from "@/components/booking/OfferCard";
import { stepTitle } from "@/components/booking/bookingStyles";
import { words } from "@/data/words";
import type { Offer, ProblemCode } from "@/lib/bookingApi";

type OfferChoiceStepProps = {
  offers: Offer[];
  busy: boolean;
  problem: ProblemCode | null;
  onChoose: (offerId: CardOfferId) => void;
  onPickAnotherDay: () => void;
};

// The order of the cards: Plus first, then pre-book only
const CARD_ORDER: CardOfferId[] = ["plus", "prebook"];

// Keeps the offers that get a card, in card order
function cardOffers(offers: Offer[]): (Offer & { id: CardOfferId })[] {
  return CARD_ORDER.flatMap((id) => offers.filter((offer): offer is Offer & { id: CardOfferId } => offer.id === id));
}

// Shows the title, any problem message, and one card per offer
export function OfferChoiceStep({ offers, busy, problem, onChoose, onPickAnotherDay }: OfferChoiceStepProps) {
  return (
    <div className="flex flex-col gap-4">
      <h2 className={stepTitle}>{words.booking.offersTitle}</h2>
      {problem && <BookingMessage problem={problem} onPickAnotherDay={onPickAnotherDay} />}
      {cardOffers(offers).map((offer) => (
        <OfferCard key={offer.id} offer={offer} busy={busy} onChoose={() => onChoose(offer.id)} />
      ))}
    </div>
  );
}
