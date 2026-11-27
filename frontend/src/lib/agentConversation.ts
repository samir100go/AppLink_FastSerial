/*
  Remembers the conversation with FastSerial AI on the phone, for this browser tab only
  (it's forgotten when the tab is closed). It survives moving between pages and reloading,
  so the doctor list and the agent chat can show it. A new search on the Home page starts a new one.
*/
import { useSyncExternalStore } from "react";
import type { AgentAnswer, AgentMessage } from "@/lib/agentApi";

// One message as the chat shows it: FastSerial AI's messages also keep their full answer
// (choices, warning, emergency), so the chat can show labels and the red "Call 999" box
export type ChatMessage = AgentMessage & { answer?: AgentAnswer };

// The conversation so far, and FastSerial AI's latest answer (what the doctor list was set to)
export type Conversation = {
  messages: ChatMessage[];
  lastAnswer: AgentAnswer | null;
};

const STORAGE_NAME = "fastserial-agent";
const listeners = new Set<() => void>();

// The last text read from the phone's storage and what it means (so screens only redraw when it changes)
let lastText: string | null = null;
let lastConversation: Conversation | null = null;

// Reads the saved conversation from the phone (null if there is none, or it can't be read)
function readConversation(): Conversation | null {
  let text: string | null = null;
  try {
    text = window.sessionStorage.getItem(STORAGE_NAME);
  } catch {
    return lastConversation; // storage switched off (some private browsing modes): use the copy in memory
  }
  if (text !== lastText) {
    lastText = text;
    try {
      const saved = text ? (JSON.parse(text) as Conversation) : null;
      lastConversation = saved && Array.isArray(saved.messages) ? saved : null;
    } catch {
      lastConversation = null;
    }
  }
  return lastConversation;
}

// Lets a screen hear about changes to the conversation (gives back a function that stops listening)
function listen(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Saves the conversation on the phone and tells every screen showing it
export function saveConversation(conversation: Conversation) {
  lastText = JSON.stringify(conversation);
  lastConversation = conversation;
  try {
    window.sessionStorage.setItem(STORAGE_NAME, lastText);
  } catch {
    // Storage switched off: the copy in memory still works, it just won't survive a reload
  }
  listeners.forEach((listener) => listener());
}

// Gives the saved conversation (null while the page is prepared on the server, or if there is none)
export function useConversation(): Conversation | null {
  return useSyncExternalStore(listen, readConversation, () => null);
}

// The patient's own description of their problem, shown in the list's search box and back on the Home page:
// the message FastSerial AI first matched to a kind of doctor (so an opening "hello" isn't shown),
// or the patient's first message if nothing has been matched yet
export function problemDescription(conversation: Conversation | null): string | null {
  if (!conversation) return null;
  const { messages } = conversation;
  const matched = messages.findIndex((message) => message.role === "agent" && message.answer?.doctorType);
  for (let i = matched - 1; i >= 0; i--) {
    if (messages[i].role === "patient") return messages[i].text;
  }
  return messages.find((message) => message.role === "patient")?.text ?? null;
}
