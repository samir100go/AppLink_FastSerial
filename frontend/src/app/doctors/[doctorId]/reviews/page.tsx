/*
  The address of a doctor's reviews page, e.g. /doctors/nusrat-jahan/reviews.
  Finds the doctor from the address and shows their reviews screen.
  While the address is being read (a split second), a grey placeholder shows,
  so moving to this page always feels instant.
*/
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PagePlaceholder } from "@/components/PagePlaceholder";
import { ReviewsScreen } from "@/components/reviews/ReviewsScreen";
import { loadDoctor, loadDoctorIds } from "@/lib/doctorData";

type ReviewsPageProps = PageProps<"/doctors/[doctorId]/reviews">;

// Tells Next.js which doctors' review pages to prepare in advance (every doctor in the database)
export async function generateStaticParams() {
  const doctorIds = await loadDoctorIds();
  return doctorIds.map((doctorId) => ({ doctorId }));
}

// The reviews page: a placeholder first, then the doctor's reviews
export default function DoctorReviewsPage({ params }: ReviewsPageProps) {
  return (
    <Suspense fallback={<PagePlaceholder />}>
      <DoctorReviews params={params} />
    </Suspense>
  );
}

// Reads the doctor from the address and loads them from the database; shows "Not found" if that doctor doesn't exist
async function DoctorReviews({ params }: { params: ReviewsPageProps["params"] }) {
  const { doctorId } = await params;
  const doctor = await loadDoctor(doctorId);
  if (!doctor) notFound();
  return <ReviewsScreen doctor={doctor} />;
}
