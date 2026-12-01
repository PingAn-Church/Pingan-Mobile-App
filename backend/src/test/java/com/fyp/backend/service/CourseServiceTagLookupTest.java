package com.fyp.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import com.fyp.backend.model.Course;
import com.fyp.backend.repository.CategoryRepository;
import com.fyp.backend.repository.CourseQuizRepository;
import com.fyp.backend.repository.CourseRepository;
import com.fyp.backend.repository.CourseSectionRepository;
import com.fyp.backend.repository.CourseVideoRepository;

/**
 * The whole-tag comparison done on the shortlist the query returns. The SQL
 * substring narrowing itself is not exercised here: the repository is mocked.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class CourseServiceTagLookupTest {

    @Mock private CourseRepository courseRepository;
    @Mock private CategoryRepository categoryRepository;
    @Mock private CourseSectionRepository sectionRepository;
    @Mock private CourseVideoRepository videoRepository;
    @Mock private CourseQuizRepository quizRepository;

    @InjectMocks private CourseService courseService;

    private Course course(long id, String tags) {
        Course c = new Course();
        c.setId(id);
        c.setTitle("Course " + id);
        c.setTags(tags);
        c.setPublished(true);
        c.setUpdatedAt(Instant.now());
        return c;
    }

    @SuppressWarnings("unchecked")
    private void shortlist(Course... courses) {
        when(courseRepository.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(courses)));
    }

    private List<String> ids(List<Map<String, Object>> result) {
        return result.stream().map(m -> String.valueOf(m.get("id"))).collect(Collectors.toList());
    }

    @Test
    void matchesWholeTagsOnlyIgnoringCaseAndSpacing() {
        shortlist(
                course(1, "Mercy, care"),
                course(2, "customer service"),
                course(3, "worship,  服事 "),
                course(4, "merciful"));

        List<Map<String, Object>> result =
                courseService.listPublishedCoursesByTags(List.of(" mercy ", "Service", "服事"), 6);

        assertEquals(List.of("1", "3"), ids(result));
    }

    @Test
    void capsTheNumberOfSuggestions() {
        List<Course> many = new ArrayList<>();
        for (int i = 1; i <= 30; i++) many.add(course(i, "mercy"));
        shortlist(many.toArray(new Course[0]));

        assertEquals(2, courseService.listPublishedCoursesByTags(List.of("mercy"), 2).size());
        assertEquals(CourseService.MAX_TAG_RESULTS,
                courseService.listPublishedCoursesByTags(List.of("mercy"), 9999).size());
    }

    @Test
    void noUsableTagsMeansNoQuery() {
        assertTrue(courseService.listPublishedCoursesByTags(List.of("", "  "), 6).isEmpty());
        assertTrue(courseService.listPublishedCoursesByTags(null, 6).isEmpty());
        verifyNoInteractions(courseRepository);
    }
}
