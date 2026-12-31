import test from "node:test";
import assert from "node:assert/strict";
import { applyMessageRemoval, applyRemovalToRows } from "../src/utils/chatModeration.js";

const photo = { messageId: "8", type: "image", content: "photo.jpg", localPreviewUri: "file://photo", senderId: 2 };
const reply = { messageId: 10, type: "text", content: "hello", replyToMessageId: 8, replyTo: photo };
const chat = { conversationId: 42, chatHistory: [photo, reply], lastMessage: reply, notice: { messageId: 8 } };
const removed = { conversationId: "42", messageId: 8, deleted: true };
const recalled = { conversationId: 42, messageId: 8, type: "text", recalled: true, recalledByAdmin: true, senderId: 2 };

test("a direct delete and its socket echo clear only the target, the quote and the pin", () => {
  const result = applyMessageRemoval(chat, removed);
  assert.deepEqual(result.chatHistory, [{ ...reply, replyToMessageId: null, replyTo: null }]);
  assert.equal(result.lastMessage.replyTo, null);
  assert.equal(result.notice, null);
  assert.deepEqual(applyMessageRemoval(result, removed), result);
  assert.equal(applyMessageRemoval(chat, { ...removed, conversationId: 43 }), chat);
});

test("recall replaces local media and redacts quotes even in a detached history page", () => {
  const result = applyMessageRemoval(chat, recalled);
  assert.equal(result.chatHistory[0], recalled);
  assert.equal(result.lastMessage.replyTo.recalledByAdmin, true);
  assert.equal(applyRemovalToRows([reply], recalled)[0].replyTo.content, undefined);
  assert.equal(JSON.stringify(result).includes("photo"), false);
  assert.deepEqual(applyMessageRemoval(result, recalled), result);
});

test("older recalls do not appear at the end of the chat and last-message deletions do not leave previews", () => {
  const tail = { ...chat, chatHistory: [reply] };
  assert.deepEqual(applyMessageRemoval(tail, recalled).chatHistory.map(row => row.messageId), [10]);
  const drop = { ...removed, messageId: "10" };
  assert.equal(applyMessageRemoval(tail, drop).lastMessage, null);
  assert.equal(applyMessageRemoval(chat, drop).lastMessage, photo);
  assert.equal(applyMessageRemoval({ ...chat, chatHistory: [] }, drop).lastMessage, null);
});
