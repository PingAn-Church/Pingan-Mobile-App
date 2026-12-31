const listeners = new Set();

export const emitModerationEvent = (event) => {
  listeners.forEach((listener) => {
    try {
      listener(event);
    } catch (error) {
      console.error("Failed to handle moderation event:", error);
    }
  });
};

export const subscribeModerationEvents = (listener) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

// Older history windows, search results and open viewers are outside ChatContext's live list.
export const subscribeMessageRemovals = (conversationId, listener) =>
  subscribeModerationEvents(event => {
    if (event.contentType !== "MESSAGE" || String(event.conversationId) !== String(conversationId)) return;
    if (event.state === "DELETED") {
      listener({ conversationId, messageId: event.contentId, deleted: true });
    } else if (event.state === "RECALLED" && event.message) {
      listener(event.message);
    }
  });
