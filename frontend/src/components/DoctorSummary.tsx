/*
  The doctor's name block: photo circle, label (e.g. "Rising doctor"), name,
  degrees, rating, distance and fee. Used on the list card and in the pop-up.
*/
import type { Doctor } from "@/data/doctorTypes";
import { words } from "@/data/words";
import { formatFee } from "@/lib/days";

type DoctorSummaryProps = {
  doctor: Doctor;
  large?: boolean; // a bigger version for the pop-up
};

// Takes "Dr. Nusrat Jahan" and gives "NJ" for the photo circle
function getInitials(name: string): string {
  return name
    .replace(/^Dr\.\s*/, "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");
}

// Shows the doctor's photo circle, label, name and key facts
export function DoctorSummary({ doctor, large = false }: DoctorSummaryProps) {
  const badgeStyle =
    doctor.badge === "rising" ? "bg-rising-soft text-rising-ink" : "bg-brand-soft text-brand-ink";

  return (
    <div className="flex gap-3.5">
      <div
        aria-hidden="true"
        className={`flex flex-none items-center justify-center rounded-full bg-brand-soft font-semibold text-brand-ink ${
          large ? "h-16 w-16 text-lg" : "h-14 w-14 text-base"
        }`}
      >
        {getInitials(doctor.name)}
      </div>

      <div className="flex min-w-0 flex-col gap-1">
        {doctor.badge && (
          <span className={`self-start rounded-md px-2 py-0.5 text-[12px] font-medium ${badgeStyle}`}>
            {words.badges[doctor.badge]}
          </span>
        )}
        <div className={`font-semibold leading-tight tracking-tight ${large ? "text-xl" : "text-[17px]"}`}>
          {doctor.name}
        </div>
        <div className="text-[13px] leading-snug text-muted">
          {doctor.degrees} · {doctor.specialty}
        </div>
        <div className="text-[13.5px]">
          <span className="font-semibold">★ {doctor.rating.toFixed(1)}</span>{" "}
          <span className="text-muted">
            · {doctor.reviewCount} {words.doctor.reviews}
          </span>
        </div>
        <div className="text-[13.5px] text-body">
          {words.doctor.kmAway(doctor.distanceKm)} · {doctor.area}
        </div>
        <div className="text-[13.5px]">
          <span className="text-muted">{words.doctor.fee}</span>{" "}
          <span className="font-semibold">{formatFee(doctor.fee)}</span>
        </div>
      </div>
    </div>
  );
}
