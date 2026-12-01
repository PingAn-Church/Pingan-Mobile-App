package com.fyp.backend.controller.learning;

import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.fyp.backend.dto.ApiResponse;
import com.fyp.backend.exception.ApiException;
import com.fyp.backend.model.User;
import com.fyp.backend.service.CourseService;
import com.fyp.backend.service.UserService;

/**
 * Learner-facing catalog read endpoints. Mirrors the source Supabase edge
 * function names under /api/fn so the ported mobile services work unchanged.
 */
@RestController
@RequestMapping("/api/fn")
public class CourseController {

    @Autowired
    private CourseService courseService;

    @Autowired
    private UserService userService;

    @GetMapping("/getAllPublishedCourse")
    public Map<String, Object> getAllPublishedCourse(
            @RequestParam(required = false) String category,
            @RequestParam(defaultValue = "24") int limit,
            @RequestParam(defaultValue = "0") int offset,
            @RequestParam(defaultValue = "updated_at") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder) {
        return courseService.listPublishedCourses(category, limit, offset, sortBy, sortOrder);
    }

    /**
     * Published courses tagged with any of the given tags (comma-separated).
     * Public: the spiritual gifts results screen, which guests can reach, uses it
     * to suggest courses for the reader's leading gifts.
     */
    @GetMapping("/getCoursesByTags")
    public ApiResponse<List<Map<String, Object>>> getCoursesByTags(
            @RequestParam(defaultValue = "") String tags,
            @RequestParam(defaultValue = "6") int limit) {
        return ApiResponse.ok(courseService.listPublishedCoursesByTags(
                java.util.Arrays.asList(tags.split(",")), limit));
    }

    @GetMapping("/categoryHandler")
    public ApiResponse<List<Map<String, Object>>> categoryHandler(
            @RequestHeader(value = "Authorization", required = false) String auth) {
        boolean anonymous = userService.getUserIdFromToken(auth) == null;
        return ApiResponse.ok(courseService.listCategories(anonymous));
    }

    /** Management list (published + drafts) for the authoring portal. */
    @PreAuthorize("hasRole('INSTRUCTOR')")
    @GetMapping("/getAllCourse")
    @SuppressWarnings("unchecked")
    public ApiResponse<List<Map<String, Object>>> getAllCourse(
            @RequestHeader("Authorization") String auth,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false, defaultValue = "") String q,
            @RequestParam(required = false) Boolean published,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(defaultValue = "updated_at") String sortBy,
            @RequestParam(defaultValue = "desc") String sortOrder) {
        User requester = userService.getUserFromToken(auth)
                .orElseThrow(() -> ApiException.unauthorized("Not authenticated"));
        Map<String, Object> result = courseService.listAllCourses(
                requester, page, size, q, published, categoryId, sortBy, sortOrder);
        return ApiResponse.ok((List<Map<String, Object>>) result.get("data"), result.get("pagination"));
    }

    @GetMapping("/getModuleDetail/{courseId}")
    public Map<String, Object> getModuleDetail(
            @RequestHeader(value = "Authorization", required = false) String auth,
            @PathVariable Long courseId) {
        Long userId = userService.getUserIdFromToken(auth);
        return courseService.getModuleDetail(courseId, userId, userId == null);
    }

    @GetMapping("/getVideoDetail/{videoId}")
    public Map<String, Object> getVideoDetail(@PathVariable Long videoId) {
        return courseService.getVideoDetail(videoId);
    }
}
