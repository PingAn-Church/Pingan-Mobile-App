// Expo sends identifiers as strings. Keep them intact through navigation.
function id(value) {
  if (typeof value !== "string" && !Number.isSafeInteger(value)) return undefined;
  return /^[1-9]\d*$/.test(String(value)) ? String(value) : undefined;
}

export function notificationRoute(data, user) {
  if (!data || !user) return null;
  if (data.recipientId != null && id(data.recipientId) !== String(user.id)) return null;
  const { conversationType } = data;
  const conversationId = id(data.conversationId);
  switch (conversationType) {
    case "private":
    case "group":
      if (!conversationId || !user.verifiedUser) return null;
      return { name: "Chat", params: { conversationId, conversationType, messageId: id(data.messageId) } };
    case "thread": {
      const threadId = id(data.threadId);
      if (!threadId || !user.verifiedUser) return null;
      return { name: "ThreadDetail", params: { thread: { id: threadId }, replyId: id(data.replyId) } };
    }
    case "event-reminder": {
      const eventId = id(data.eventId);
      return user.verifiedUser && eventId ? { name: "Events Detail", params: { eventId } } : null;
    }
    case "new-member": {
      if (!user.admin) return null;
      const memberId = id(data.memberId);
      // A different administrator may already have handled this member.
      return { name: "ManageUsers", params: { memberId, pendingOnly: !memberId } };
    }
    case "application-update":
      return { name: "MyApplications", params: { applicationId: id(data.applicationId) } };
    case "quiz-graded":
      // Older senders put the quiz id in conversationId.
      if (!conversationId) return null;
      return {
        name: "QuizResults",
        params: { quizId: conversationId, attemptId: id(data.attemptId) },
      };
    case "learning": {
      const target = id(data.targetId);
      switch (data.learningEvent) {
        case "enrolled":
          if (target) return { name: "LearningCourseDetail", params: { courseId: target } };
          break;
        case "courseCompleted":
          return { name: "Certificates", params: { courseId: target } };
        case "quizPassed":
          if (target) return { name: "QuizResults", params: { quizId: target } };
          break;
        case "achievement":
          return { name: "Achievements", params: { achievementId: target } };
        case "goalReached":
          return { name: "LearningGoal", params: { goalId: target } };
        case "answersToReview":
          return user.instructor || user.admin ? { name: "QuizGrading", params: { attemptId: target } } : null;
      }
      return { name: "MyCourses" };
    }
    default:
      return null;
  }
}

// The login and welcome screens reset the stack. Wait until that transition
// has actually finished so it can't discard a notification opened at launch.
export function notificationDestination(data, { user, loading, isGuest }, route) {
  if (loading || !route || (route === "Welcome" && isGuest)) return undefined;
  if (!user) return { name: "Login" };
  if (route === "Welcome" || route === "Login") return undefined;
  return notificationRoute(data, user);
}
