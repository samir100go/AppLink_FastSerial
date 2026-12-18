/*
  The FastSerial AI conversation, shared by the chat page (/chat, phones) and the chat column next to
  the doctor list (big screens): the saved messages, the answer box's text, "FastSerial AI is typing…",
  problem messages, and sending a message.
*/
import { useState } from "react";
import { words } from "@/data/words";
import { AgentProblem, askAgent, type AgentAnswer, type CurrentChoices } from "@/lib/agentApi";
import { saveConversation, useConversation, type ChatMessage } from "@/lib/agentConversation";
import type { VoiceLanguage } from "@/lib/useVoiceInput";
import { toDateText } from "@/lib/days";

// The conversation and everything needed to show it and add to it
export function useAgentChat() {
  const conversation = useConversation();
  const messages = conversation?.messages ?? [];
  const [draft, setDraft] = useState("");
  const [waitingFor, setWaitingFor] = useState<string | null>(null); // the patient's message while FastSerial AI answers
  const [problem, setProblem] = useState<string | null>(null);

  // Only FastSerial AI's newest answer gets the "See kidney doctors" button
  const newestAgentIndex = messages.findLastIndex((message) => message.role === "agent");
  // Voice starts in the language the patient has been writing in (Bangla until they write in English)
  const lastPatientText = [...messages].reverse().find((message) => message.role === "patient")?.text ?? "";
  const startLanguage: VoiceLanguage = lastPatientText && !/[ঀ-৿]/.test(lastPatientText) ? "en" : "bn";

  // Sends the patient's message to FastSerial AI, telling it what the list shows (`current`), and saves the answer.
  // Gives back the answer, or null if there was nothing to send or it didn't work (then the message goes back in the box).
  async function send(current: CurrentChoices): Promise<AgentAnswer | null> {
    const said = draft.trim();
    if (!said || waitingFor) return null;
    setProblem(null);
    setWaitingFor(said);
    setDraft("");
    const asked: ChatMessage[] = [...messages, { role: "patient", text: said }];
    try {
      const answer = await askAgent(asked, current, toDateText(new Date()));
      saveConversation({ messages: [...asked, { role: "agent", text: answer.reply, answer }], lastAnswer: answer });
      return answer;
    } catch (error) {
      setProblem(words.agent.errors[error instanceof AgentProblem ? error.code : "unknown"]);
      setDraft(said); // nothing is lost: the message goes back in the box to try again
      return null;
    } finally {
      setWaitingFor(null);
    }
  }

  return { conversation, messages, draft, setDraft, waitingFor, problem, newestAgentIndex, startLanguage, send };
}
