/*
  The doctor's full information: photo circle, label, name, degrees, rating, distance, fee,
  chamber address and notes. Shown at the top of the doctor pop-up and on top of every booking
  screen, so the patient always sees which doctor they're booking and paying for.
*/
import { DoctorSummary } from "@/components/DoctorSummary";
import type { Doctor } from "@/data/doctorTypes";

// Shows everything a patient needs to recognise the doctor
export function DoctorDetails({ doctor }: { doctor: Doctor }) {
  return (
    <div className="flex flex-col gap-3 px-4">
      <DoctorSummary doctor={doctor} large />
      <div className="text-[13.5px] leading-snug text-body">{doctor.address}</div>
      <div className="text-[13px] text-muted">{doctor.notes}</div>
    </div>
  );
}
