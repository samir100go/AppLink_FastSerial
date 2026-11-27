/*
  The address of the booking page, e.g. /doctors/nusrat-jahan/book?date=2026-11-28.
  Loads the doctor from the database and shows the booking screen
  (a grey placeholder shows for a split second while it loads).
*/
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PagePlaceholder } from "@/components/PagePlaceholder";
import { BookingScreen } from "@/components/booking/BookingScreen";
import { loadDoctor, loadDoctorIds } from "@/lib/doctorData";

type BookingPageProps = PageProps<"/doctors/[doctorId]/book">;

// Tells Next.js which doctors' booking pages to prepare in advance (every doctor in the database)
export async function generateStaticParams() {
  const doctorIds = await loadDoctorIds();
  return doctorIds.map((doctorId) => ({ doctorId }));
}

// The booking page: a placeholder first, then the booking screen
export default function DoctorBookingPage({ params }: BookingPageProps) {
  return (
    <Suspense fallback={<PagePlaceholder />}>
      <DoctorBooking params={params} />
    </Suspense>
  );
}

// Reads the doctor from the address and loads them from the database; shows "Not found" if that doctor doesn't exist
async function DoctorBooking({ params }: { params: BookingPageProps["params"] }) {
  const { doctorId } = await params;
  const doctor = await loadDoctor(doctorId);
  if (!doctor) notFound();
  return <BookingScreen doctor={doctor} />;
}
