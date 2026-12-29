import test from "node:test";
import assert from "node:assert/strict";
import { mergeConversationList, mergeLatestHistory } from "../src/utils/chatHistory.js";

const message = messageId => ({ messageId, content: "body " + messageId });
const page = (ids, hasMore = false) => ({ messages: ids.map(message), nextCursor: ids[0], hasMore });
const chat = { conversationId: 7, conversationType: "private" };
const seed = (rows, more) => mergeLatestHistory(chat, page(rows, more), chat);
const ids = chat => chat.chatHistory.map(m => m.messageId);

test("reopening a cached chat recovers every missed message behind the list preview", () => {
  const cached = seed([5, 8, 9], true);
  const summary = { ...chat, conversationId: "7", lastMessage: message(16), unreadCount: 2 };
  const [refreshed] = mergeConversationList([summary], [cached]);
  assert.equal(refreshed.lastMessage.messageId, 16);
  assert.deepEqual(ids(refreshed), [5, 8, 9]);
  const synced = mergeLatestHistory(refreshed, page([9, 12, 16], true), refreshed);
  assert.deepEqual(ids(synced), [5, 8, 9, 12, 16]);
  assert.equal(synced.oldestCursor, 5);
  assert.equal(synced.unreadCount, 2);
});

test("a live message after a long absence cannot hide a gap from scroll-back paging", () => {
  const cached = seed([2, 3]);
  const current = { ...cached, chatHistory: [...cached.chatHistory, message(150)] };
  const synced = mergeLatestHistory(current, page([148, 149, 150], true), current);
  assert.deepEqual(ids(synced), [148, 149, 150]);
  assert.equal(synced.oldestCursor, 148);
  assert.equal(synced.hasMoreHistory, true);
});

test("an older list response cannot erase live rows while the first page is loading", () => {
  const live = { ...chat, chatHistory: [message(8)], lastMessage: message(8), unreadCount: 1 };
  const [merged] = mergeConversationList([{ ...chat, lastMessage: message(5) }], [live]);
  assert.equal(merged.lastMessage.messageId, 8);
  assert.deepEqual(ids(merged), [8]);
  const synced = mergeLatestHistory(merged, page([4, 5]), chat);
  assert.deepEqual(ids(synced), [4, 5, 8]);
});

test("refresh keeps concurrent socket changes, local sends, retries and server recalls without duplicates", () => {
  const cached = seed([1, 2, 3, 4]);
  const current = {
    ...cached, chatHistory: [
      cached.chatHistory[0], { ...message(3), content: "new edit" }, cached.chatHistory[3],
      message(6), message("local-pending"), message("local-failed"),
    ],
  };
  const newest = page([1, 2, 3, 4, 5]);
  newest.messages[0] = { ...message(1), recalled: true, content: "" };
  const synced = mergeLatestHistory(current, newest, cached);
  assert.deepEqual(ids(synced), [1, 3, 4, 5, 6, "local-pending", "local-failed"]);
  assert.ok(synced.chatHistory[0].recalled);
  assert.equal(synced.chatHistory[1].content, "new edit");
  assert.equal(synced.syncedThroughId, 5);
});
