/*
  The FastSerial AI chat page (/chat, or /chat?type=kidney&… when opened from the doctor list).
  The screen reads the web address, so a grey placeholder shows for the split second before that.
*/
import { Suspense } from "react";
import { ChatScreen } from "@/components/chat/ChatScreen";
import { PagePlaceholder } from "@/components/PagePlaceholder";

// The chat page
export default function ChatPage() {
  return (
    <Suspense fallback={<PagePlaceholder />}>
      <ChatScreen />
    </Suspense>
  );
}
