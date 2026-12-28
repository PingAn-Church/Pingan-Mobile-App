import test from "node:test";
import assert from "node:assert/strict";
import { notificationDestination, notificationRoute } from "../src/utils/notificationRoute.js";

const user = { id: 7, verifiedUser: true, admin: true, instructor: true };
const route = (conversationType, data = {}, account = user) =>
  notificationRoute({ conversationType, recipientId: "7", ...data }, account);

test("chat, mention and topic taps preserve the exact message or reply", () => {
  for (const conversationType of ["private", "group"]) {
    assert.deepEqual(route(conversationType, { conversationId: 14, messageId: "234" }), {
      name: "Chat", params: { conversationType, conversationId: "14", messageId: "234" },
    });
  }
  assert.deepEqual(route("thread", { threadId: "12", replyId: 34 }), {
    name: "ThreadDetail", params: { thread: { id: "12" }, replyId: "34" },
  });
});

test("events, member approval and application replies open the matching record", () => {
  assert.deepEqual(route("event-reminder", { eventId: "9" }), { name: "Events Detail", params: { eventId: "9" } });
  assert.deepEqual(route("new-member", { memberId: "31" }), {
    name: "ManageUsers", params: { memberId: "31", pendingOnly: false },
  });
  assert.deepEqual(route("application-update", { applicationId: "17" }), {
    name: "MyApplications", params: { applicationId: "17" },
  });
});

test("learning taps select the corresponding learner or instructor view", () => {
  for (const [learningEvent, name, key] of [
    ["enrolled", "LearningCourseDetail", "courseId"],
    ["courseCompleted", "Certificates", "courseId"],
    ["quizPassed", "QuizResults", "quizId"],
    ["achievement", "Achievements", "achievementId"],
    ["goalReached", "LearningGoal", "goalId"],
    ["answersToReview", "QuizGrading", "attemptId"],
  ]) {
    assert.deepEqual(route("learning", { learningEvent, targetId: 9 }), { name, params: { [key]: "9" } });
  }
});

test("a later retake does not change which result a grading tap opens", () => {
  assert.deepEqual(route("quiz-graded", { conversationId: 8, attemptId: "15" }),
    { name: "QuizResults", params: { quizId: "8", attemptId: "15" } });
});

test("old payloads retain their original destinations", () => {
  assert.deepEqual(notificationRoute({ conversationType: "quiz-graded", conversationId: 8 }, user),
    { name: "QuizResults", params: { quizId: "8", attemptId: undefined } });
  assert.equal(route("learning").name, "MyCourses");
  assert.equal(route("new-member").params.pendingOnly, true);
  assert.equal(route("application-update").name, "MyApplications");
  assert.equal(route("group", { conversationId: 2 }).name, "Chat");
});

test("unknown, malformed, cross-account and unauthorized routes are ignored", () => {
  assert.equal(route("unknown", { conversationId: 4 }), null);
  for (const conversationId of ["", -1, "null", "2/3", 0, undefined]) {
    assert.equal(route("group", { conversationId }), null);
  }
  assert.equal(route("thread", { threadId: "32" }, { id: 7 }), null);
  assert.equal(route("new-member", {}, { id: 7 }), null);
  assert.equal(route("learning", { learningEvent: "answersToReview" }, { id: 7 }), null);
  assert.equal(route("application-update", { recipientId: "8" }), null);
});

test("cold start waits through session restoration, login and navigation reset", () => {
  const data = { conversationType: "thread", threadId: "3" };
  assert.equal(notificationDestination(data, { loading: true }, "Welcome"), undefined);
  assert.equal(notificationDestination(data, { user }, undefined), undefined);
  assert.equal(notificationDestination(data, { user }, "Welcome"), undefined);
  assert.equal(notificationDestination(data, {}, "Welcome").name, "Login");
  assert.equal(notificationDestination(data, { user }, "Login"), undefined);
  assert.equal(notificationDestination(data, { user }, "Home").name, "ThreadDetail");
});
