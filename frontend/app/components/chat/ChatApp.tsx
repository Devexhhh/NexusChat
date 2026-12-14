"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useChat } from "../../lib/useChat";
import { normalizeRoomCode } from "../../lib/config";
import { Lobby } from "./Lobby";
import { Room } from "./Room";

export function ChatApp() {
  const params = useSearchParams();
  const chat = useChat();
  // After leaving, the room link no longer applies; the lobby resets to "open a new room".
  const [leftCount, setLeftCount] = useState(0);
  const linkedRoom = leftCount ? "" : normalizeRoomCode(params.get("room") ?? "");

  if (chat.room) {
    return (
      <Room
        roomId={chat.room.id}
        users={chat.room.users}
        me={chat.username}
        messages={chat.messages}
        typing={chat.typing}
        status={chat.status}
        notice={chat.notice}
        onDismissNotice={chat.dismissNotice}
        onSend={chat.sendMessage}
        onReact={chat.react}
        onEdit={chat.editMessage}
        onTyping={chat.sendTyping}
        onLeave={() => {
          chat.leave();
          setLeftCount(n => n + 1);
        }}
      />
    );
  }

  return (
    <Lobby
      key={`${leftCount}-${linkedRoom}`}
      linkedRoom={linkedRoom}
      status={chat.status}
      slowStart={chat.slowStart}
      pending={chat.pending}
      error={chat.error}
      onCreate={chat.createRoom}
      onJoin={chat.joinRoom}
      onCancel={chat.cancel}
    />
  );
}
