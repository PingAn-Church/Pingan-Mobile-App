package com.fyp.backend.controller;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.fyp.backend.dto.DailyVerseDto;
import com.fyp.backend.service.bible.DailyVerseService;

@RestController
@RequestMapping("/api/bible")
public class BibleController {

    /** The church's own day, used when a client sends no usable date. */
    private static final ZoneId CHURCH_ZONE = ZoneId.of("Asia/Singapore");

    private final DailyVerseService dailyVerseService;

    public BibleController(DailyVerseService dailyVerseService) {
        this.dailyVerseService = dailyVerseService;
    }

    /**
     * Verse of the day — public, since the home page shows it to guests too.
     *
     * The client sends its own calendar date, because "today" is the reader's day,
     * not the server's (which runs in UTC). Only a date within a day of the
     * church's is honoured: every real timezone falls inside that, and anything
     * further out is a wrong clock or a probe, which gets the church's day.
     */
    @GetMapping("/daily-verse")
    public ResponseEntity<DailyVerseDto> dailyVerse(
            @RequestParam(required = false) String date,
            @RequestParam(defaultValue = "zh") String lang) {
        return ResponseEntity.ok(dailyVerseService.verseFor(resolveDate(date), lang));
    }

    private static LocalDate resolveDate(String requested) {
        LocalDate today = LocalDate.now(CHURCH_ZONE);
        if (requested == null || requested.isBlank()) {
            return today;
        }
        try {
            LocalDate parsed = LocalDate.parse(requested.trim());
            return Math.abs(ChronoUnit.DAYS.between(today, parsed)) <= 1 ? parsed : today;
        } catch (DateTimeParseException e) {
            return today;
        }
    }
}
