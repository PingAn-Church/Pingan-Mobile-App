export const isLocalOnlyMessage = message =>
  typeof message?.messageId === "string" && message.messageId.startsWith("local-");

export const canModerateGroup = (user, conversationType) =>
  conversationType === "group" && user?.admin === true && user.id != null;

// Keep the regular sender's menu in sync with chat.recall-window. The server
// always decides, including when the menu stays open past the deadline.
export function removalActions(message, user, conversationType, ageMs) {
  if (!message?.messageId || message.deleted || message.pending || user?.id == null) return [];
  const own = String(message.senderId) === String(user.id);
  if (isLocalOnlyMessage(message)) return own && message.failed ? ["delete"] : [];
  if (message.failed) return [];
  const moderator = canModerateGroup(user, conversationType);
  const actions = [];
  if (!message.recalled && (moderator || (own && ageMs <= 120000))) actions.push("recallMessage");
  if (moderator) actions.push("deleteForEveryone");
  return actions;
}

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
    ...(row.type === "notice" ? { content: "[原消息已移除 / Original message removed]" } : {}),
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
