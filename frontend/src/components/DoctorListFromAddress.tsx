"use client";

/*
  Reads the doctor list's web address (kind of doctor, reason, filters) and the saved conversation
  with FastSerial AI, then shows the doctor list for that kind of doctor, set up as chosen.
  If the list was set by FastSerial AI, it shows "Best matches for you", the patient's own words
  in the search box at the top, and (if FastSerial AI heard danger signs) the red "Call 999" box.
*/
import { useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { DoctorListScreen } from "@/components/DoctorListScreen";
import type { Doctor } from "@/data/doctorTypes";
import { problemDescription, useConversation } from "@/lib/agentConversation";
import { listAddress, readListAddress } from "@/lib/listAddress";

// Shows the doctor list as the web address describes it
export function DoctorListFromAddress({ doctors }: { doctors: Doctor[] }) {
  const choices = readListAddress(useSearchParams());
  const conversation = useConversation();
  const setBySearch = conversation?.lastAnswer?.doctorType === choices.doctorType;
  const typeDoctors = useMemo(
    () => doctors.filter((doctor) => doctor.doctorType === choices.doctorType),
    [doctors, choices.doctorType],
  );

  return (
    // A new address (e.g. a new search) starts the list afresh with its own choices
    <DoctorListScreen
      key={listAddress(choices)}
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
