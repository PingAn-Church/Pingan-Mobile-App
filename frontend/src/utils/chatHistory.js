// The conversation list contains a lightweight preview. Never insert it into
// the timeline: it lacks quote, poll, reaction and other full message fields.
export function mergeConversationList(fetched, previous) {
  const cached = new Map(previous.map(c => [String(c.conversationId), c]));
  return fetched.map(summary => {
    const chat = cached.get(String(summary.conversationId));
    if (!chat) return summary;
    // A socket event can beat both the list response and the very first page.
    const newer = Number(chat.lastMessage?.messageId) > Number(summary.lastMessage?.messageId ?? 0);
    return {
      ...summary,
      ...(newer ? {
        lastMessage: chat.lastMessage, unreadCount: chat.unreadCount, mentioned: chat.mentioned,
      } : {}),
      chatHistory: chat.chatHistory,
      historyLoaded: chat.historyLoaded,
      syncedThroughId: chat.syncedThroughId,
      oldestCursor: chat.oldestCursor,
      hasMoreHistory: chat.hasMoreHistory,
    };
  });
}

const byId = rows => new Map(rows.map(row => [String(row.messageId), row]));

// REST returns an ascending page. Only a previous REST page proves continuity:
// one live socket message after reconnect can sit above a large missing range.
export function mergeLatestHistory(current, page, atRequest) {
  const before = byId(atRequest.chatHistory || []);
  const rows = byId(current.chatHistory || []);
  const first = Number(page.messages[0]?.messageId);
  const overlap = page.hasMore && current.syncedThroughId >= first &&
    page.messages.some(m => Number(m.messageId) <= current.syncedThroughId && rows.has(String(m.messageId)));

  const merged = new Map();
  for (const message of page.messages) {
    const id = String(message.messageId);
    const live = rows.get(id);
    const cached = before.get(id);
    if (!live && cached) continue; // removed during the request
    const row = { ...live, ...message };
    // Keep only fields that changed in flight. Otherwise a cached pre-edit or
    // pre-recall copy would win over the freshly loaded server message.
    if (live && live !== cached) {
      for (const field of Object.keys(live)) {
        if (live[field] !== cached?.[field]) row[field] = live[field];
      }
    }
    merged.set(id, row);
  }

  const local = [];
  for (const [id, row] of rows) {
    if (id.startsWith("local-")) local.push(row);
    else if (!merged.has(id) && (!before.has(id) || (overlap && Number(id) < first))) {
      merged.set(id, row);
    }
  }
  const history = [...merged.values()].sort((a, b) => Number(a.messageId) - Number(b.messageId));
  return {
    ...current,
    historyLoaded: true,
    syncedThroughId: page.messages.at(-1)?.messageId ?? null,
    chatHistory: [...history, ...local],
    lastMessage: local.at(-1) || history.at(-1) || null,
    oldestCursor: overlap ? current.oldestCursor : page.nextCursor ?? null,
    hasMoreHistory: overlap ? current.hasMoreHistory : Boolean(page.hasMore),
  };
}
