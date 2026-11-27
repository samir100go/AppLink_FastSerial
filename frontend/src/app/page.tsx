/*
  The first page (the doctor list). Loads the doctors from the database on the
  server, then hands them to the doctor list screen.
  For now it shows heart doctors only; skin and kidney doctors appear once the
  AI search (backend step 3) picks the right type of doctor.
*/
import { DoctorListScreen } from "@/components/DoctorListScreen";
import { loadDoctors } from "@/lib/doctorData";

// The doctor list page: heart doctors from the database
export default async function DoctorListPage() {
  const doctors = await loadDoctors("heart");
  return <DoctorListScreen doctors={doctors} doctorType="heart" />;
}
