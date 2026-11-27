/*
  The first page: the Home page, where the patient describes their problem and taps Search.
  (The doctor list now lives at /doctors, see app/doctors/page.tsx.)
*/
import { HomeScreen } from "@/components/home/HomeScreen";

// The Home page
export default function HomePage() {
  return <HomeScreen />;
}
