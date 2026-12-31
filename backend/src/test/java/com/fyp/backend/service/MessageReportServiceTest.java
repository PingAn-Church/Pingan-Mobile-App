package com.fyp.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.inOrder;

import java.sql.Timestamp;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.mockito.InOrder;
import org.springframework.security.access.AccessDeniedException;

import com.fyp.backend.model.CourseRating;
import com.fyp.backend.model.GroupConversation;
import com.fyp.backend.model.Message;
import com.fyp.backend.model.MessageReport;
import com.fyp.backend.model.Thread;
import com.fyp.backend.model.ThreadReply;
import com.fyp.backend.model.User;
import com.fyp.backend.repository.CourseRatingRepository;
import com.fyp.backend.repository.CourseRepository;
import com.fyp.backend.repository.MessageReportRepository;
import com.fyp.backend.repository.MessageRepository;
import com.fyp.backend.repository.ThreadReplyRepository;
import com.fyp.backend.repository.ThreadRepository;
import com.fyp.backend.repository.UserRepository;
import com.fyp.backend.dto.NameParts;
import com.fyp.backend.dto.ReportDto;
import com.fyp.backend.dto.ReportResolutionDto;
import com.fyp.backend.dto.ModerationEvent;
import com.fyp.backend.model.Course;

/**
 * Behaviour tests for content reporting (chat messages, forum threads/replies,
 * course reviews). Pure unit tests — repositories and collaborating services
 * are mocked. The invariants: one report per unchanged content revision, no
 * self-reporting, snapshots survive content deletion, reporting shadow-hides
 * the content, and resolve actions run exactly once per report ("no problem"
 * restores visibility).
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MessageReportServiceTest {

    @Mock private MessageReportRepository messageReportRepository;
    @Mock private MessageRepository messageRepository;
    @Mock private ThreadRepository threadRepository;
    @Mock private ThreadReplyRepository threadReplyRepository;
    @Mock private CourseRatingRepository courseRatingRepository;
    @Mock private UserRepository userRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private UserService userService;
    @Mock private ConversationService conversationService;
    @Mock private ChatService chatService;
    @Mock private ReviewService reviewService;
    @Mock private ModerationEventPublisher moderationEventPublisher;
    @Mock private ThreadContentCleanupService threadContentCleanupService;

    @InjectMocks private MessageReportService service;

    private User user(long id, String first, String last) {
        User u = new User();
        u.setId(id);
        u.setFirstName(first);
        u.setLastName(last);
        u.setEmail(first.toLowerCase() + "@example.com");
        return u;
    }

    private Message message(long id, User sender) {
        Message m = new Message();
        m.setId(id);
        m.setSender(sender);
        m.setType("text");
        m.setContent("offensive text");
        m.setConversationType("group");
        GroupConversation g = new GroupConversation();
        g.setId(42L);
        m.setConversation(g);
        return m;
    }

    private Thread thread(long id, User author) {
        return Thread.builder()
                .id(id)
                .title("Bad title")
                .content("Bad body")
                .createdBy(author)
                .build();
    }

    private ThreadReply reply(long id, User author) {
        return ThreadReply.builder()
                .id(id)
                .content("Bad reply")
                .author(author)
                .build();
    }

    private CourseRating rating(long id, long userId, long courseId) {
        CourseRating r = new CourseRating();
        r.setId(id);
        r.setUserId(userId);
        r.setCourseId(courseId);
        r.setRating(1);
        r.setReview("Bad review");
        return r;
    }

    private void stubReporter() {
        when(userRepository.findById(2L)).thenReturn(Optional.of(user(2, "Good", "Citizen")));
        when(messageReportRepository.save(any(MessageReport.class))).thenAnswer(inv -> inv.getArgument(0));
        when(conversationService.isUserPartOfConversation(any(), any())).thenReturn(true);
        when(courseRepository.findByIdAndIsPublishedTrue(any())).thenReturn(Optional.of(new Course()));
    }

    // ---- creating reports --------------------------------------------------

    @Test
    void createSnapshotsMessageDetailsAndFlagsMessage() {
        User sender = user(1, "Bad", "Actor");
        Message message = message(5L, sender);
        when(messageRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(message));
        stubReporter();

        MessageReport report = service.createReport(5L, 2L);

        assertEquals(MessageReport.TYPE_MESSAGE, report.getContentType());
        assertEquals(5L, report.getContentId());
        assertEquals(42L, report.getConversationId());
        assertEquals("text", report.getMessageType());
        assertEquals("offensive text", report.getMessageContent());
        assertEquals(1L, report.getSenderId());
        assertEquals("Bad Actor", report.getSenderName());
        assertEquals(2L, report.getReporterId());
        assertEquals("Good Citizen", report.getReporterName());
        assertEquals(MessageReport.STATUS_PENDING, report.getStatus());
        assertTrue(report.getContentFingerprint().startsWith("v1:"));
        assertTrue(Boolean.TRUE.equals(message.getReported()));
        verify(messageRepository).save(message);
        verify(moderationEventPublisher).publishAfterCommit(
                org.mockito.ArgumentMatchers.argThat(event ->
                        ModerationEvent.STATE_PENDING.equals(event.getState())
                                && MessageReport.TYPE_MESSAGE.equals(event.getContentType())
                                && Long.valueOf(5L).equals(event.getContentId())));
    }

    @Test
    void createThreadReportSnapshotsAndFlagsThread() {
        Thread thread = thread(7L, user(1, "Bad", "Actor"));
        when(threadRepository.findByIdForUpdate(7L)).thenReturn(Optional.of(thread));
        stubReporter();

        MessageReport report = service.createReport(MessageReport.TYPE_THREAD, 7L, 2L);

        assertEquals(MessageReport.TYPE_THREAD, report.getContentType());
        assertEquals(7L, report.getContentId());
        assertEquals("Bad title\n\nBad body", report.getMessageContent());
        assertEquals("text", report.getMessageType());
        assertEquals(1L, report.getSenderId());
        assertTrue(Boolean.TRUE.equals(thread.getReported()));
        verify(threadRepository).save(thread);
    }

    @Test
    void createReplyReportFlagsReply() {
        ThreadReply reply = reply(8L, user(1, "Bad", "Actor"));
        when(threadReplyRepository.findByIdForUpdate(8L)).thenReturn(Optional.of(reply));
        stubReporter();

        MessageReport report = service.createReport(MessageReport.TYPE_THREAD_REPLY, 8L, 2L);

        assertEquals("Bad reply", report.getMessageContent());
        assertTrue(Boolean.TRUE.equals(reply.getReported()));
        verify(threadReplyRepository).save(reply);
    }

    @Test
    void createReviewReportFlagsReviewAndRecomputesRating() {
        CourseRating rating = rating(9L, 1L, 33L);
        when(courseRatingRepository.findByIdForUpdate(9L)).thenReturn(Optional.of(rating));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user(1, "Bad", "Actor")));
        stubReporter();

        MessageReport report = service.createReport(MessageReport.TYPE_COURSE_REVIEW, 9L, 2L);

        assertEquals("flagged", rating.getReviewStatus());
        assertEquals("1/5 - Bad review", report.getMessageContent());
        verify(courseRatingRepository).save(rating);
        verify(reviewService).recomputeCourseRating(33L);
    }

    @Test
    void createRejectsDuplicateReport() {
        Message message = message(5L, user(1, "Bad", "Actor"));
        when(messageRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(message));
        when(conversationService.isUserPartOfConversation(42L, 2L)).thenReturn(true);
        when(messageReportRepository.existsByContentTypeAndContentIdAndContentFingerprintIn(
                eq(MessageReport.TYPE_MESSAGE), eq(5L), any())).thenReturn(true);

        assertThrows(IllegalStateException.class, () -> service.createReport(5L, 2L));
        verify(messageReportRepository, never()).save(any());
    }

    @Test
    void createRejectsDuplicateLegacyReport() {
        Message message = message(5L, user(1, "Bad", "Actor"));
        when(messageRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(message));
        when(conversationService.isUserPartOfConversation(42L, 2L)).thenReturn(true);
        when(messageReportRepository.existsByContentTypeAndContentIdAndContentFingerprintIn(
                eq(MessageReport.TYPE_MESSAGE), eq(5L), any())).thenReturn(true);

        assertThrows(IllegalStateException.class, () -> service.createReport(5L, 2L));
        verify(messageReportRepository, never()).save(any());
    }

    @Test
    void createRejectsOwnContent() {
        User sender = user(2, "Self", "Reporter");
        when(messageRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(message(5L, sender)));
        when(conversationService.isUserPartOfConversation(42L, 2L)).thenReturn(true);

        assertThrows(IllegalArgumentException.class, () -> service.createReport(5L, 2L));
        verify(messageReportRepository, never()).save(any());
    }

    @Test
    void createRejectsMissingContent() {
        when(messageRepository.findByIdForUpdate(5L)).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class, () -> service.createReport(5L, 2L));
    }

    @Test
    void createRejectsChatReportFromNonParticipant() {
        when(messageRepository.findByIdForUpdate(5L))
                .thenReturn(Optional.of(message(5L, user(1, "Bad", "Actor"))));
        when(conversationService.isUserPartOfConversation(42L, 2L)).thenReturn(false);

        assertThrows(AccessDeniedException.class, () -> service.createReport(5L, 2L));
        verify(messageReportRepository, never()).save(any());
    }

    @Test
    void createAllowsChangedContentAfterEarlierResolution() {
        Message changed = message(5L, user(1, "Bad", "Actor"));
        changed.setContent("changed offensive text");
        when(messageRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(changed));
        stubReporter();

        MessageReport report = service.createReport(5L, 2L);

        assertEquals("changed offensive text", report.getMessageContent());
        assertTrue(report.getContentFingerprint().startsWith("v1:"));
    }

    @Test
    void createRejectsReviewThatIsNotVisible() {
        CourseRating hidden = rating(9L, 1L, 33L);
        hidden.setReviewStatus("hidden");
        when(courseRatingRepository.findByIdForUpdate(9L)).thenReturn(Optional.of(hidden));

        assertThrows(IllegalArgumentException.class,
                () -> service.createReport(MessageReport.TYPE_COURSE_REVIEW, 9L, 2L));
        verify(messageReportRepository, never()).save(any());
    }

    @Test
    void createRejectsUnknownContentType() {
        assertThrows(IllegalArgumentException.class,
                () -> service.createReport("PROFILE", 5L, 2L));
        verify(messageReportRepository, never()).save(any());
    }

    // ---- listing reports ---------------------------------------------------

    @Test
    void listReportsNormalizesStatusAndDelegatesFilters() {
        Timestamp from = Timestamp.valueOf("2026-07-01 00:00:00");
        Timestamp to = Timestamp.valueOf("2026-07-31 23:59:59");
        Pageable pageable = PageRequest.of(0, 20);
        MessageReport report = pendingReport(1L);
        report.setSenderName("小明 王");
        report.setReporterId(2L);
        report.setReporterName("Old Name");
        when(userRepository.findAllById(java.util.Set.of(1L, 2L)))
                .thenReturn(List.of(user(1L, "小明", "王"), user(2L, "New", "Name")));
        Page<MessageReport> expected = new PageImpl<>(List.of(report), pageable, 1);
        when(messageReportRepository.findAll(any(Specification.class), eq(pageable))).thenReturn(expected);

        Page<ReportDto> actual = service.getReports("pending", from, to, pageable);

        ReportDto dto = ReportDto.from(report);
        dto.setSenderNameParts(new NameParts("小明", "王"));
        assertEquals(new PageImpl<>(List.of(dto), pageable, 1), actual);
        verify(messageReportRepository).findAll(any(Specification.class), eq(pageable));
    }

    @Test
    void listReportsRejectsUnknownStatus() {
        Pageable pageable = PageRequest.of(0, 20);

        assertThrows(IllegalArgumentException.class,
                () -> service.getReports("ARCHIVED", null, null, pageable));
        verify(messageReportRepository, never()).findAll(any(Specification.class), any(Pageable.class));
    }

    @Test
    void listReportsRejectsInvertedDateRange() {
        Pageable pageable = PageRequest.of(0, 20);
        Timestamp from = Timestamp.valueOf("2026-08-01 00:00:00");
        Timestamp to = Timestamp.valueOf("2026-07-01 00:00:00");

        assertThrows(IllegalArgumentException.class,
                () -> service.getReports(MessageReport.STATUS_PENDING, from, to, pageable));
        verify(messageReportRepository, never()).findAll(any(Specification.class), any(Pageable.class));
    }

    // ---- resolving reports -------------------------------------------------

    /** contentType left NULL on purpose: legacy rows must resolve as messages. */
    private MessageReport pendingReport(long id) {
        MessageReport r = new MessageReport();
        r.setId(id);
        r.setContentType(null);
        r.setContentId(5L);
        r.setSenderId(1L);
        r.setStatus(MessageReport.STATUS_PENDING);
        r.setReportedAt(new Timestamp(System.currentTimeMillis()));
        return r;
    }

    private MessageReport pendingReport(long id, String contentType, long contentId) {
        MessageReport r = pendingReport(id);
        r.setContentType(contentType);
        r.setContentId(contentId);
        return r;
    }

    @Test
    void resolveDeactivateUserCallsUserService() {
        when(messageReportRepository.findById(9L)).thenReturn(Optional.of(pendingReport(9L)));
        when(userRepository.findById(3L)).thenReturn(Optional.of(user(3, "Ad", "Min")));
        when(messageReportRepository.save(any(MessageReport.class))).thenAnswer(inv -> inv.getArgument(0));

        when(userRepository.findById(1L)).thenReturn(Optional.of(user(1, "Bad", "Actor")));
        when(messageReportRepository.findBySenderIdAndStatus(1L, MessageReport.STATUS_PENDING))
                .thenReturn(List.of(pendingReport(9L)));

        ReportResolutionDto result = service.resolveReport(9L, MessageReport.ACTION_DEACTIVATE_USER, 3L);

        verify(userService).updateUserActiveStatus(1L, false);
        assertEquals(MessageReport.STATUS_RESOLVED, result.getReport().getStatus());
        assertEquals(MessageReport.ACTION_DEACTIVATE_USER, result.getReport().getResolution());
        assertEquals(3L, result.getReport().getResolvedById());
        assertEquals(1L, result.getDeactivatedUserId());
    }

    @Test
    void resolveDeactivateDeletesAllPendingContentBeforeDeactivation() {
        MessageReport messageReport = pendingReport(9L);
        MessageReport replyReport = pendingReport(10L, MessageReport.TYPE_THREAD_REPLY, 8L);
        replyReport.setSenderId(1L);
        when(messageReportRepository.findById(9L)).thenReturn(Optional.of(messageReport));
        when(messageReportRepository.findBySenderIdAndStatus(1L, MessageReport.STATUS_PENDING))
                .thenReturn(List.of(messageReport, replyReport));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user(1, "Bad", "Actor")));
        when(userRepository.findById(3L)).thenReturn(Optional.of(user(3, "Ad", "Min")));
        when(messageRepository.existsById(5L)).thenReturn(true);
        when(messageReportRepository.save(any(MessageReport.class))).thenAnswer(inv -> inv.getArgument(0));

        ReportResolutionDto result = service.resolveReport(
                9L, MessageReport.ACTION_DEACTIVATE_USER, 3L);

        verify(threadContentCleanupService).deleteReplyById(8L);
        InOrder messageOrder = inOrder(chatService, userService);
        messageOrder.verify(chatService).deleteMessageAndBroadcast(5L);
        messageOrder.verify(userService).updateUserActiveStatus(1L, false);
        InOrder replyOrder = inOrder(threadContentCleanupService, userService);
        replyOrder.verify(threadContentCleanupService).deleteReplyById(8L);
        replyOrder.verify(userService).updateUserActiveStatus(1L, false);
        assertEquals(Set.of(9L, 10L), Set.copyOf(result.getAffectedReportIds()));
        assertEquals(MessageReport.ACTION_DEACTIVATE_USER, replyReport.getResolution());
    }

    @Test
    void resolveDeleteThreadClosesPendingReportsForCascadedReplies() {
        MessageReport threadReport = pendingReport(9L, MessageReport.TYPE_THREAD, 7L);
        MessageReport replyReport = pendingReport(10L, MessageReport.TYPE_THREAD_REPLY, 8L);
        replyReport.setSenderId(4L);
        when(messageReportRepository.findById(9L)).thenReturn(Optional.of(threadReport));
        when(messageReportRepository.findById(10L)).thenReturn(Optional.of(replyReport));
        when(threadContentCleanupService.deleteThreadById(7L)).thenReturn(List.of(8L));
        when(messageReportRepository.findByContentTypeAndContentIdInAndStatus(
                MessageReport.TYPE_THREAD_REPLY, List.of(8L), MessageReport.STATUS_PENDING))
                .thenReturn(List.of(replyReport));
        when(userRepository.findById(3L)).thenReturn(Optional.of(user(3, "Ad", "Min")));
        when(messageReportRepository.save(any(MessageReport.class))).thenAnswer(inv -> inv.getArgument(0));

        ReportResolutionDto result = service.resolveReport(
                9L, MessageReport.ACTION_DELETE_MESSAGE, 3L);

        verify(threadContentCleanupService).deleteThreadById(7L);
        verify(moderationEventPublisher).publishAfterCommit(
                org.mockito.ArgumentMatchers.argThat(event ->
                        MessageReport.TYPE_THREAD.equals(event.getContentType())
                                && Long.valueOf(7L).equals(event.getContentId())
                                && ModerationEvent.STATE_DELETED.equals(event.getState())));
        assertEquals(MessageReport.ACTION_DELETE_MESSAGE, replyReport.getResolution());
        assertEquals(Set.of(9L, 10L), Set.copyOf(result.getAffectedReportIds()));
    }

    @Test
    void resolveDeactivateRejectsAdminBeforeDeletingContent() {
        MessageReport report = pendingReport(9L);
        User target = user(1, "Admin", "Target");
        target.setAdmin(true);
        when(messageReportRepository.findById(9L)).thenReturn(Optional.of(report));
        when(userRepository.findById(3L)).thenReturn(Optional.of(user(3, "Ad", "Min")));
        when(userRepository.findById(1L)).thenReturn(Optional.of(target));

        assertThrows(IllegalArgumentException.class,
                () -> service.resolveReport(9L, MessageReport.ACTION_DEACTIVATE_USER, 3L));

        verify(chatService, never()).deleteMessageAndBroadcast(any());
        verify(userService, never()).updateUserActiveStatus(any(), org.mockito.ArgumentMatchers.anyBoolean());
    }

    @Test
    void directDeletionNeedsNeitherReportNorMembershipAndCanRemoveAnOldPlaceholder() {
        User admin = user(3, "App", "Admin");
        admin.setAdmin(true);
        when(userRepository.findById(3L)).thenReturn(Optional.of(admin));
        Message old = message(5L, user(1, "Other", "Member"));
        old.setTimestamp(new Timestamp(0));
        old.setRecalledAt(new Timestamp(1));
        when(messageRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(old));

        service.deleteGroupMessage(42L, 5L, 3L);

        verify(chatService).deleteMessageAndBroadcast(5L);
        verify(messageReportRepository, never()).save(any());
    }

    @Test
    void directDeletionResolvesAPendingReportAsTheActingAdmin() {
        User admin = user(3, "App", "Admin");
        admin.setAdmin(true);
        when(userRepository.findById(3L)).thenReturn(Optional.of(admin));
        Message old = message(5L, admin);
        old.setReported(true);
        when(messageRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(old));
        MessageReport pending = pendingReport(9L);
        when(messageReportRepository.findByContentTypeAndContentIdInAndStatus(
                MessageReport.TYPE_MESSAGE, List.of(5L), MessageReport.STATUS_PENDING)).thenReturn(List.of(pending));

        service.deleteGroupMessage(42L, 5L, 3L);

        verify(chatService).deleteMessageAndBroadcast(5L);
        verify(messageReportRepository).save(pending);
        assertEquals(MessageReport.STATUS_RESOLVED, pending.getStatus());
        assertEquals(MessageReport.ACTION_DELETE_MESSAGE, pending.getResolution());
        assertEquals(3L, pending.getResolvedById());
    }

    @Test
    void directDeletionRejectsGroupOnlyAdminsMismatchedGroupsAndPrivateChats() {
        User actor = user(3, "Group", "Admin");
        when(userRepository.findById(3L)).thenReturn(Optional.of(actor));
        Message target = message(5L, actor);
        ((GroupConversation) target.getConversation()).setAdmins(List.of(actor));
        when(messageRepository.findByIdForUpdate(5L)).thenReturn(Optional.of(target));

        assertThrows(org.springframework.security.access.AccessDeniedException.class,
                () -> service.deleteGroupMessage(42L, 5L, 3L));
        actor.setAdmin(true);
        assertThrows(IllegalArgumentException.class, () -> service.deleteGroupMessage(100L, 5L, 3L));
        target.setConversation(new com.fyp.backend.model.PrivateConversation());
        assertThrows(org.springframework.security.access.AccessDeniedException.class,
                () -> service.deleteGroupMessage(42L, 5L, 3L));
        verify(chatService, never()).deleteMessageAndBroadcast(any());
    }

    @Test
    void resolveDeleteMessageDeletesWhenStillPresent() {
        when(messageReportRepository.findById(9L)).thenReturn(Optional.of(pendingReport(9L)));
        when(messageRepository.existsById(5L)).thenReturn(true);
        when(userRepository.findById(3L)).thenReturn(Optional.of(user(3, "Ad", "Min")));
        when(messageReportRepository.save(any(MessageReport.class))).thenAnswer(inv -> inv.getArgument(0));

        service.resolveReport(9L, MessageReport.ACTION_DELETE_MESSAGE, 3L);

        verify(chatService).deleteMessageAndBroadcast(5L);
    }

    @Test
    void resolveDeleteMessageSkipsWhenAlreadyGone() {
        when(messageReportRepository.findById(9L)).thenReturn(Optional.of(pendingReport(9L)));
        when(messageRepository.existsById(5L)).thenReturn(false);
        when(userRepository.findById(3L)).thenReturn(Optional.of(user(3, "Ad", "Min")));
        when(messageReportRepository.save(any(MessageReport.class))).thenAnswer(inv -> inv.getArgument(0));

        ReportResolutionDto result = service.resolveReport(9L, MessageReport.ACTION_DELETE_MESSAGE, 3L);

        verify(chatService, never()).deleteMessageAndBroadcast(any());
        assertEquals(MessageReport.STATUS_RESOLVED, result.getReport().getStatus());
    }

    @Test
    void resolveDeleteThreadDeletesThread() {
        when(messageReportRepository.findById(9L))
                .thenReturn(Optional.of(pendingReport(9L, MessageReport.TYPE_THREAD, 7L)));
        when(threadContentCleanupService.deleteThreadById(7L)).thenReturn(List.of());
        when(userRepository.findById(3L)).thenReturn(Optional.of(user(3, "Ad", "Min")));
        when(messageReportRepository.save(any(MessageReport.class))).thenAnswer(inv -> inv.getArgument(0));

        service.resolveReport(9L, MessageReport.ACTION_DELETE_MESSAGE, 3L);

        verify(threadContentCleanupService).deleteThreadById(7L);
    }

    @Test
    void resolveDeleteReviewDeletesAndRecomputesRating() {
        when(messageReportRepository.findById(9L))
                .thenReturn(Optional.of(pendingReport(9L, MessageReport.TYPE_COURSE_REVIEW, 11L)));
        CourseRating rating = rating(11L, 1L, 33L);
        when(courseRatingRepository.findById(11L)).thenReturn(Optional.of(rating));
        when(userRepository.findById(3L)).thenReturn(Optional.of(user(3, "Ad", "Min")));
        when(messageReportRepository.save(any(MessageReport.class))).thenAnswer(inv -> inv.getArgument(0));

        service.resolveReport(9L, MessageReport.ACTION_DELETE_MESSAGE, 3L);

        verify(courseRatingRepository).delete(rating);
        verify(reviewService).recomputeCourseRating(33L);
    }

    @Test
    void resolveNoProblemClearsMessageFlag() {
        when(messageReportRepository.findById(9L)).thenReturn(Optional.of(pendingReport(9L)));
        Message message = message(5L, user(1, "Bad", "Actor"));
        message.setReported(true);
        when(messageRepository.findById(5L)).thenReturn(Optional.of(message));
        when(userRepository.findById(3L)).thenReturn(Optional.of(user(3, "Ad", "Min")));
        when(messageReportRepository.save(any(MessageReport.class))).thenAnswer(inv -> inv.getArgument(0));

        ReportResolutionDto result = service.resolveReport(9L, MessageReport.ACTION_NO_PROBLEM, 3L);

        verify(userService, never()).updateUserActiveStatus(any(), org.mockito.ArgumentMatchers.anyBoolean());
        verify(chatService, never()).deleteMessageAndBroadcast(any());
        assertFalse(Boolean.TRUE.equals(message.getReported()));
        verify(messageRepository).save(message);
        assertEquals(MessageReport.ACTION_NO_PROBLEM, result.getReport().getResolution());
    }

    @Test
    void resolveNoProblemRestoresFlaggedReview() {
        when(messageReportRepository.findById(9L))
                .thenReturn(Optional.of(pendingReport(9L, MessageReport.TYPE_COURSE_REVIEW, 11L)));
        CourseRating rating = rating(11L, 1L, 33L);
        rating.setReviewStatus("flagged");
        when(courseRatingRepository.findById(11L)).thenReturn(Optional.of(rating));
        when(userRepository.findById(3L)).thenReturn(Optional.of(user(3, "Ad", "Min")));
        when(messageReportRepository.save(any(MessageReport.class))).thenAnswer(inv -> inv.getArgument(0));

        service.resolveReport(9L, MessageReport.ACTION_NO_PROBLEM, 3L);

        assertEquals("visible", rating.getReviewStatus());
        verify(courseRatingRepository).save(rating);
        verify(reviewService).recomputeCourseRating(33L);
    }

    @Test
    void resolveRejectsAlreadyResolvedReport() {
        MessageReport resolved = pendingReport(9L);
        resolved.setStatus(MessageReport.STATUS_RESOLVED);
        when(messageReportRepository.findById(9L)).thenReturn(Optional.of(resolved));

        assertThrows(IllegalStateException.class,
                () -> service.resolveReport(9L, MessageReport.ACTION_NO_PROBLEM, 3L));
        verify(messageReportRepository, never()).save(any());
    }

    @Test
    void resolveRejectsUnknownAction() {
        when(messageReportRepository.findById(9L)).thenReturn(Optional.of(pendingReport(9L)));

        assertThrows(IllegalArgumentException.class, () -> service.resolveReport(9L, "NUKE_FROM_ORBIT", 3L));
        verify(messageReportRepository, never()).save(any());
    }
}
