import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { getChatHistory } from "../../service/ChatService";
import { mergeLatestHistory } from "../../utils/chatHistory";

// Only the visible conversation needs a fresh page. A new list revision signals
// that subscriptions have been restored, even if the newest preview is unchanged.
export default function useChatHistorySync({
  conversation, viewer, revision, notificationKey, setConversations, markMessagesAsDelivered,
}) {
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState !== "background");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const active = focused && foreground;
  const conversationId = conversation?.conversationId;
  const conversationType = conversation?.conversationType;
  const key = [viewer, conversationId, conversationType, revision, notificationKey, attempt].join("/");
  const latest = useRef(conversation);
  latest.current = conversation;

  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => setForeground(state === "active"));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    setResult(null);
    if (!active || !viewer || !conversationId || !conversationType) return;
    const atRequest = latest.current;
    const controller = new AbortController();
    const { signal } = controller;

    async function refresh() {
      try {
        const page = await getChatHistory(conversationId, conversationType, null, 30, signal);
        if (signal.aborted) return;
        if (!Array.isArray(page?.messages)) throw new Error("Invalid history response");
        setConversations(previous => previous.map(chat =>
          String(chat.conversationId) === String(conversationId)
            ? mergeLatestHistory(chat, page, atRequest)
            : chat
        ));
        setResult({ key, ok: true });
        markMessagesAsDelivered({ conversationId, conversationType, chatHistory: page.messages });
      } catch (error) {
        if (signal.aborted) return;
        console.warn("Chat history refresh failed", error?.message);
        setResult({ key, ok: false });
      }
    }
    refresh();
    return () => controller.abort();
  }, [active, key, viewer, conversationId, conversationType, setConversations, markMessagesAsDelivered]);

  return {
    active,
    loading: active && !!conversationId && result?.key !== key,
    failed: active && result?.key === key && !result.ok,
    retry: () => setAttempt(value => value + 1),
  };
}
