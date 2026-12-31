// Server IDs may arrive as strings from a notification or numbers from REST.
const matches = (row, change) => row != null && String(row.messageId) === String(change.messageId);

function applyToRow(row, change) {
  if (!row) return row;
  if (matches(row, change)) {
    // Replace the whole object so local image previews, polls, mentions and
    // other client-only fields cannot survive the original message.
    return change.deleted ? null : change;
  }
  if (String(row.replyToMessageId ?? row.replyTo?.messageId) !== String(change.messageId)) return row;
  return {
    ...row,
    replyToMessageId: change.deleted ? null : change.messageId,
    replyTo: change.deleted ? null : {
      messageId: change.messageId,
      senderId: change.senderId,
      senderFirstName: change.senderFirstName,
      senderLastName: change.senderLastName,
      type: "text",
      recalled: true,
      recalledByAdmin: !!change.recalledByAdmin,
    },
  };
}

export function applyRemovalToRows(rows, change) {
  // A socket update for an older page must never append it to the live tail.
  return rows.map(row => applyToRow(row, change)).filter(Boolean);
}

export function applyMessageRemoval(chat, change) {
  if (String(chat.conversationId) !== String(change.conversationId) || change.messageId == null) return chat;
  const chatHistory = applyRemovalToRows(chat.chatHistory || [], change);
  const lastMessage = change.deleted && matches(chat.lastMessage, change)
    ? chatHistory[chatHistory.length - 1] || null
    : applyToRow(chat.lastMessage, change);
  const notice = matches(chat.notice, change) || String(chat.notice?.noticeMessageId) === String(change.messageId)
    ? null : chat.notice;
  return { ...chat, chatHistory, lastMessage, notice };
}
