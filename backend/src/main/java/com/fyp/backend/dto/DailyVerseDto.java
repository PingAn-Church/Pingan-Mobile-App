package com.fyp.backend.dto;

/**
 * The verse of the day: the date it belongs to (ISO), its printed reference and
 * wording in the reader's language, and the translation's label.
 */
public record DailyVerseDto(String date, String reference, String text, String translation) {
}
