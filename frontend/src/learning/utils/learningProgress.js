export function nextLesson(modules) {
  for (const section of modules) {
    const next = section.lessons.find((lesson) => {
      if (lesson.type === "quiz") return !lesson.quizAttempted;
      const url = lesson.type === "video" ? lesson.videoUrl : lesson.resourceUrl;
      return !lesson.isCompleted && !!url?.trim();
    });
    if (next) return next;
  }
  return null;
}

export function unansweredQuestions(questions, answers) {
  return questions.filter((question) => {
    const answer = answers[question.id];
    if (question.questionType === "matching") {
      return !answer?.length || answer.length < (question.matchingLeft?.length ?? 0);
    }
    return Array.isArray(answer) ? !answer.length : !String(answer ?? "").trim();
  });
}
