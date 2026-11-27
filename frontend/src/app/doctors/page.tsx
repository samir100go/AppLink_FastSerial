/*
  The doctor list page, e.g. /doctors?type=kidney&date=tomorrow&time=after5pm
  Loads every doctor from the database on the server (prepared in advance, so it opens instantly).
  Then, on the phone, the screen reads the web address to pick the kind of doctor, the reason and
  the filters. A grey placeholder shows for the split second before that.
*/
import { Suspense } from "react";
import { DoctorListFromAddress } from "@/components/DoctorListFromAddress";
import { PagePlaceholder } from "@/components/PagePlaceholder";
import { loadAllDoctors } from "@/lib/doctorData";

// The doctor list page: all doctors from the database, shown for the kind of doctor in the address
export default async function DoctorListPage() {
  const doctors = await loadAllDoctors();
  return (
    <Suspense fallback={<PagePlaceholder />}>
      <DoctorListFromAddress doctors={doctors} />
    </Suspense>
  );
}
