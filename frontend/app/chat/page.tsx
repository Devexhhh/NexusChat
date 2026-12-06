import type { Metadata } from "next";
import { Suspense } from "react";
import { ChatApp } from "../components/chat/ChatApp";

export const metadata: Metadata = {
  title: "Nexus — your room",
};

export default function ChatPage() {
  return (
    <Suspense fallback={null}>
      <ChatApp />
    </Suspense>
  );
}
