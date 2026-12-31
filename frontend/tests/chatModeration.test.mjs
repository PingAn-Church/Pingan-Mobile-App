import test from "node:test";
import assert from "node:assert/strict";
import { applyMessageRemoval, applyRemovalToRows, removalActions } from "../src/utils/chatModeration.js";

const photo = { messageId: "8", type: "image", content: "photo.jpg", localPreviewUri: "file://photo", senderId: 2 };
const reply = { messageId: 10, type: "text", content: "hello", replyToMessageId: 8, replyTo: photo };
const chat = { conversationId: 42, chatHistory: [photo, reply], lastMessage: reply, notice: { messageId: 8 } };
const removed = { conversationId: "42", messageId: 8, deleted: true };
const recalled = { conversationId: 42, messageId: 8, type: "text", recalled: true, recalledByAdmin: true, senderId: 2 };
const admin = { id: 1, admin: true };
const sender = { id: "2", admin: false };

test("app admins can recall or remove group messages of any age, including flagged content", () => {
  for (const row of [photo, { ...photo, reported: true }, { ...photo, senderId: 1 }]) {
    assert.deepEqual(removalActions(row, admin, "group", Infinity), ["recallMessage", "deleteForEveryone"]);
  }
  assert.deepEqual(removalActions(recalled, admin, "group", 0), ["deleteForEveryone"]);
  assert.deepEqual(removalActions(recalled, sender, "group", 0), []);
  assert.deepEqual(removalActions(removed, admin, "group", 0), []);
});

test("ordinary senders, group admins and private chats keep the sender and two-minute rules", () => {
  assert.deepEqual(removalActions(photo, sender, "group", 120000), ["recallMessage"]);
  assert.deepEqual(removalActions(photo, sender, "group", 120001), []);
  assert.deepEqual(removalActions(photo, { id: 1, groupAdmin: true }, "group", 10), []);
  assert.deepEqual(removalActions(photo, admin, "private", 10), []);
  assert.deepEqual(removalActions(photo, { ...admin, id: 2 }, "private", 120001), []);
  assert.deepEqual(removalActions(photo, { ...admin, id: 2 }, "private", 10), ["recallMessage"]);
});

test("pending and failed uploads are never offered server moderation actions", () => {
  const local = { ...photo, messageId: "local-1", senderId: 1 };
  assert.deepEqual(removalActions({ ...local, failed: true }, admin, "group", 0), ["delete"]);
  assert.deepEqual(removalActions({ ...local, pending: true }, admin, "group", 0), []);
  assert.deepEqual(removalActions({ ...photo, pending: true }, admin, "group", 0), []);
  assert.deepEqual(removalActions(null, admin, "group", 0), []);
});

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

test("removing a pinned message clears the copied text in a notice preview without hiding other replies", () => {
  const notice = { ...reply, type: "notice", content: "📌 original" };
  for (const change of [removed, recalled]) {
    const result = applyMessageRemoval({ ...chat, lastMessage: notice }, change);
    assert.equal(result.lastMessage.content.includes("original"), false);
    assert.equal(result.chatHistory.at(-1).content, reply.content);
  }
});

test("older recalls do not appear at the end of the chat and last-message deletions do not leave previews", () => {
  const tail = { ...chat, chatHistory: [reply] };
  assert.deepEqual(applyMessageRemoval(tail, recalled).chatHistory.map(row => row.messageId), [10]);
  const drop = { ...removed, messageId: "10" };
  assert.equal(applyMessageRemoval(tail, drop).lastMessage, null);
  assert.equal(applyMessageRemoval(chat, drop).lastMessage, photo);
  assert.equal(applyMessageRemoval({ ...chat, chatHistory: [] }, drop).lastMessage, null);
});
