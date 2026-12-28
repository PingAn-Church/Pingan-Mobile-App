import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { chatRequest } from "../../service/chatExtras";
import { markConversationRead } from "../../service/ChatService";

const empty = { first: null, mentions: [], count: 0 };

// Freeze the entry boundary before writing any receipts. Visibility is independent
// of the live history array, which keeps growing even when an older page is open.
export default function useChatReading({ conversation, viewer, paused, setConversations }) {
  const focused = useIsFocused();
  const [foreground, foregroundChanged] = useState(AppState.currentState !== "background");
  const [entry, setEntry] = useState(null);
  const [visible, setVisible] = useState(0);
  const [receipt, setReceipt] = useState(0);
  const [visited, setVisited] = useState([]);
  const [firstVisited, visitFirst] = useState(false);
  const read = useRef(0);
  const conversationId = conversation?.conversationId;
  const conversationType = conversation?.conversationType;
  const ready = conversation?.historyLoaded;
  const history = conversation?.chatHistory || [];
  const tail = history.reduce((max, m) => Math.max(max, Number(m.messageId) || 0), 0);
  const latest = useRef(tail);
  latest.current = tail;
  const active = focused && foreground && !paused;
  const key = [viewer, conversationId, conversationType].join("-");
  const snapshot = entry?.key === key ? entry : null;

  useEffect(() => {
    const sub = AppState.addEventListener("change", state => foregroundChanged(state === "active"));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    setEntry(null);
    setVisited([]);
    visitFirst(false);
    read.current = 0;
    setReceipt(0);
    if (!conversationId || !conversationType || !viewer || !ready) return;
    const controller = new AbortController();
    const start = latest.current;
    chatRequest("unread", { conversationId, conversationType }, "get", undefined, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setEntry({ ...empty, ...data, key, start });
      })
      .catch(error => {
        if (!controller.signal.aborted) setEntry({ ...empty, key, start, legacy: [404, 405].includes(error.response?.status) });
      });
    return () => controller.abort();
  }, [key, ready]);

  const onViewableItemsChanged = useCallback(({ viewableItems }) => {
    const ids = viewableItems.map(({ item }) => Number(item.messageId) || 0);
    setVisible(Math.max(0, ...ids));
  }, []);

  const through = active && snapshot && history.some(m => Number(m.messageId) === visible) ? visible : 0;
  useEffect(() => {
    if (!through || through <= read.current || (snapshot.legacy && through !== tail)) return;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const params = { conversationId, conversationType, through };
        const count = snapshot.legacy
          ? (await markConversationRead(conversationId, conversationType))?.unreadCount
          : await chatRequest("read-through", params, "post");
        if (!current || typeof count !== "number") return;
        read.current = through;
        setReceipt(through);
        setConversations(prev => prev.map(c => {
          if (String(c.conversationId) !== String(conversationId)) return c;
          const incoming = (c.chatHistory || []).filter(m => Number(m.messageId) > through && String(m.senderId) !== String(viewer));
          // A reader can scroll backwards past an existing server watermark.
          // Rows above this viewport may already have been read on another device.
          const remaining = count;
          return { ...c, unreadCount: remaining, mentioned: remaining > 0 && (
            snapshot.mentions.some(id => Number(id) > through) || incoming.some(m => mentions(m, viewer))
          ) };
        }));
      } catch {
        // Never fall back to reading the whole chat after a transient failure.
      }
    }, 450);
    return () => { current = false; clearTimeout(timer); };
  }, [through, snapshot, tail, setConversations]);

  const since = snapshot ? history.filter(m => Number(m.messageId) > snapshot.start && String(m.senderId) !== String(viewer)) : [];
  const waiting = [...new Set([...(snapshot?.mentions || []), ...since.filter(m => mentions(m, viewer)).map(m => m.messageId)].map(String))]
    .filter(id => !visited.includes(id) && !history.some(m => String(m.messageId) === id && (m.reported || m.recalled)));
  return {
    receipt: active ? receipt : 0, first: snapshot?.first, count: firstVisited ? 0 : snapshot?.count,
    newCount: since.filter(m => Number(m.messageId) > Math.max(visible, read.current)).length,
    waiting, visitFirst, nextMention() {
      const id = waiting[0];
      setVisited(prev => [...prev, id]);
      return id;
    },
    onViewableItemsChanged,
  };
}

function mentions(message, viewer) {
  return message.mentionsEveryone || message.mentionedUserIds?.some(id => String(id) === String(viewer));
}
