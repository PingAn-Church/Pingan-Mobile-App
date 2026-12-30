// Domain types for the e-learning module (camelCase; services map from the
// snake_case the Spring `/api/fn` endpoints return).

export interface NameParts {
  firstName?: string | null;
  lastName?: string | null;
}

export interface LearningCategory {
  id: string;
  name: string;
  color?: string | null;
  courseCount: number;
}

export interface LearningCourse {
  id: string;
  title: string;
  description: string;
  instructorName: string;
  instructorNameParts?: NameParts | null;
  categoryName: string;
  categoryColor?: string | null;
  durationHours: number;
  rating: number;
  totalRatings: number;
  thumbnailUrl?: string | null;
  tags: string[];
  studentCount: number;
  totalSections: number;
  totalVideos: number;
  isPublished?: boolean;
}

export type LessonType = "video" | "resource" | "quiz";

export interface LearningLesson {
  id: string;
  type: LessonType;
  title: string;
  description?: string;
  durationSeconds?: number;
  videoUrl?: string;
  resourceUrl?: string;
  resourceType?: string;
  isPreview?: boolean;
  orderIndex?: number;
  /** Whether the requesting user has completed this content (video/resource). */
  isCompleted?: boolean;
  // Quiz lessons only: the requesting user's result, so the list can show marks.
  quizAttempted?: boolean;
  quizScore?: number;
  quizPassed?: boolean;
  /** false => an attempt is awaiting the instructor's review (show "Pending review"). */
  gradesReleased?: boolean;
}

export interface LearningModule {
  id: string;
  title: string;
  description?: string;
  lessons: LearningLesson[];
}

export interface LearningCourseDetail extends LearningCourse {
  outcomes: string[];
  modules: LearningModule[];
  /** Whether the requesting user has this course in their wishlist. */
  isInWishlist?: boolean;
}
