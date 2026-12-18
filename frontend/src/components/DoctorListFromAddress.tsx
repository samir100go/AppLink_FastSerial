"use client";

/*
  Reads the doctor list's web address (kind of doctor, reason, filters) and the saved conversation
  with FastSerial AI, then shows the doctor list for that kind of doctor, set up as chosen.
  If the list was set by FastSerial AI, it shows "Best matches for you", the patient's own words
  in the search box at the top, and (if FastSerial AI heard danger signs) the red "Call 999" box.
  When Home sends the patient to the chat, this list opens first and puts the chat on top of itself
  (on big screens the chat is already a column next to the list, so nothing opens).
*/
import { useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DoctorListScreen } from "@/components/DoctorListScreen";
import type { Doctor } from "@/data/doctorTypes";
import { problemDescription, useConversation } from "@/lib/agentConversation";
import { takeChatOverList } from "@/lib/appHistory";
import { chatAddress, listAddress, readListAddress } from "@/lib/listAddress";
import { isBigScreen, useWideScreen } from "@/lib/screenSize";

// Shows the doctor list as the web address describes it
export function DoctorListFromAddress({ doctors }: { doctors: Doctor[] }) {
  const router = useRouter();
  const choices = readListAddress(useSearchParams());
  const conversation = useConversation();
  const wide = useWideScreen();
  const setBySearch = conversation?.lastAnswer?.doctorType === choices.doctorType;
  const typeDoctors = useMemo(
    () => doctors.filter((doctor) => doctor.doctorType === choices.doctorType),
    [doctors, choices.doctorType],
  );

  // Opened by Home because FastSerial AI needs more information: open the chat on top straight away
  // (only once; coming back from the chat shows this list normally). Big screens: the chat column shows the question.
  useEffect(() => {
    if (takeChatOverList() && !isBigScreen()) router.push(chatAddress(null));
  }, [router]);

  return (
    // A new address (e.g. a new search) starts the list afresh with its own choices. Phones: a whole new screen.
    // Tablets and computers: the same screen with new choices, so the map and the chat don't reload.
    <DoctorListScreen
      key={wide ? "wide-screen" : listAddress(choices)}
      doctors={typeDoctors}
      doctorType={choices.doctorType}
      initialCareId={choices.careId}
      initialFilters={choices.filters}
      bestMatches={setBySearch}
      searchText={setBySearch ? problemDescription(conversation) : null}
      emergencyMessage={setBySearch ? (conversation?.lastAnswer?.emergency?.message ?? null) : null}
    />
  );
}
