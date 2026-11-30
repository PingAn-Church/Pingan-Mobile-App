package com.fyp.backend.service.bible;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import com.fyp.backend.dto.DailyVerseDto;

/** Runs against the real corpora: the point is that the shipped list is sound. */
class DailyVerseServiceTest {

    private static BibleService bibleService;
    private static DailyVerseService service;

    @BeforeAll
    static void load() {
        bibleService = new BibleService();
        service = new DailyVerseService(bibleService);
    }

    @Test
    void everyListedReferenceResolvesInBothTranslationsExactlyAsWritten() {
        List<String> broken = new ArrayList<>();
        for (String reference : DailyVerseService.readReferences()) {
            for (String translation : List.of(BibleService.KJV, BibleService.CUV)) {
                BibleService.Passage passage = bibleService.lookup(reference, translation);
                // A passage that comes back shorter than asked means the range runs
                // past the chapter, or was cut at the fifteen-verse cap.
                if (passage == null || !passage.reference("en").equals(reference)) {
                    broken.add(reference + " [" + translation + "] -> "
                            + (passage == null ? "nothing" : passage.reference("en")));
                }
            }
        }
        assertTrue(broken.isEmpty(), "Unresolvable daily verses: " + broken);
    }

    @Test
    void listHasNoDuplicates() {
        List<String> references = DailyVerseService.readReferences();
        assertEquals(references.size(), new HashSet<>(references).size());
    }

    @Test
    void aDateAlwaysGetsTheSameVerseInEachReadersOwnTranslation() {
        LocalDate date = LocalDate.of(2026, 11, 30);

        DailyVerseDto chinese = service.verseFor(date, "zh");
        DailyVerseDto english = service.verseFor(date, "en");

        assertEquals(chinese, service.verseFor(date, "zh"));
        assertEquals("2026-11-30", chinese.date());
        assertEquals("和合本", chinese.translation());
        assertEquals("KJV", english.translation());
        assertFalse(chinese.text().isBlank());
        assertFalse(english.text().isBlank());
        assertNotEquals(chinese.text(), english.text());
        // Same verse, two languages: the chapter:verse tail of the reference agrees.
        assertEquals(tail(english.reference()), tail(chinese.reference()));
    }

    @Test
    void theRotationVisitsEveryVerseBeforeRepeating() {
        int size = DailyVerseService.readReferences().size();
        Set<String> seen = new HashSet<>();
        LocalDate start = LocalDate.of(2026, 1, 1);
        for (int day = 0; day < size; day++) {
            seen.add(service.verseFor(start.plusDays(day), "en").reference());
        }
        assertEquals(size, seen.size());
        assertEquals(service.verseFor(start, "en").reference(),
                service.verseFor(start.plusDays(size), "en").reference());
    }

    private static String tail(String reference) {
        return reference.substring(reference.lastIndexOf(' ') + 1);
    }
}
