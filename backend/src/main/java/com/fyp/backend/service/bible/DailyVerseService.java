package com.fyp.backend.service.bible;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import com.fyp.backend.dto.DailyVerseDto;

/**
 * The verse of the day shown on the home page.
 *
 * Which verse belongs to a date is decided by the date alone, so everyone sees
 * the same one and it is the same verse in either language. The wording always
 * comes from {@link BibleService}; this class only chooses the reference.
 */
@Service
public class DailyVerseService {

    static final String REFERENCES_PATH = "bible/daily-verses.txt";

    /**
     * Fixed, so the order survives restarts and is identical on every instance.
     * java.util.Random's sequence for a given seed is part of its specification.
     */
    private static final long SHUFFLE_SEED = 20261130L;

    private final BibleService bibleService;
    private final List<String> references;

    public DailyVerseService(BibleService bibleService) {
        this.bibleService = bibleService;
        List<String> loaded = new ArrayList<>(readReferences());
        if (loaded.isEmpty()) {
            throw new IllegalStateException(REFERENCES_PATH + " lists no references");
        }
        // The file is in canonical order for editing; unshuffled, two months of
        // consecutive days would all be Psalms.
        Collections.shuffle(loaded, new Random(SHUFFLE_SEED));
        this.references = List.copyOf(loaded);
    }

    static List<String> readReferences() {
        List<String> lines = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                new ClassPathResource(REFERENCES_PATH).getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                String trimmed = line.trim();
                if (!trimmed.isEmpty() && !trimmed.startsWith("#")) {
                    lines.add(trimmed);
                }
            }
        } catch (Exception e) {
            throw new IllegalStateException("Could not load " + REFERENCES_PATH, e);
        }
        return lines;
    }

    /**
     * The verse for {@code date}, worded for a reader of {@code language}.
     *
     * A reference the reader's translation cannot supply is skipped in favour of
     * the next one in the rotation rather than shown blank. The test suite keeps
     * the list free of such entries, so this only guards a later edit.
     */
    public DailyVerseDto verseFor(LocalDate date, String language) {
        String translation = bibleService.translationFor(language);
        int start = Math.floorMod(date.toEpochDay(), references.size());
        for (int offset = 0; offset < references.size(); offset++) {
            String reference = references.get((start + offset) % references.size());
            BibleService.Passage passage = bibleService.lookup(reference, translation);
            if (passage != null) {
                return new DailyVerseDto(date.toString(), passage.reference(language), passage.text(),
                        BibleService.translationLabel(passage.translation(), language));
            }
        }
        throw new IllegalStateException("No daily verse resolves in " + translation);
    }
}
