import test from "node:test";
import assert from "node:assert/strict";
import { nextLesson, unansweredQuestions } from "../src/learning/utils/learningProgress.js";

test("resume follows course order and skips missing resources and attempted quizzes", () => {
  const reading = { type: "document", resourceUrl: "notes" };
  const quiz = { type: "quiz", quizAttempted: false };
  const modules = [
    { lessons: [{ type: "video", videoUrl: "video", isCompleted: true }, { type: "video" }] },
    { lessons: [{ type: "quiz", quizAttempted: true, gradesReleased: false }, reading, quiz] },
  ];
  assert.equal(nextLesson(modules), reading);
  reading.isCompleted = true;
  assert.equal(nextLesson(modules), quiz);
  quiz.quizAttempted = true;
  assert.equal(nextLesson(modules), null);
  assert.equal(nextLesson([]), null);
});

test("review identifies blanks and incomplete matching in display order", () => {
  const questions = [
    { id: "a", questionType: "short-answer" },
    { id: "b", questionType: "multiple-correct" },
    { id: "c", questionType: "matching", matchingLeft: ["left", "right"] },
    { id: "d", questionType: "true-false" },
  ];
  assert.deepEqual(unansweredQuestions(questions, { a: "  ", b: [], c: [{}], d: "False" }), questions.slice(0, 3));
  assert.deepEqual(unansweredQuestions(questions, { a: "ok", b: ["B"], c: [{}, {}], d: "True" }), []);
});
