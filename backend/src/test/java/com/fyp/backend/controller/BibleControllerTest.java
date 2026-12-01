package com.fyp.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.time.ZoneId;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import com.fyp.backend.config.security.JwtAuthenticationFilter;
import com.fyp.backend.config.security.SpringSecurityConfig;
import com.fyp.backend.dto.DailyVerseDto;
import com.fyp.backend.repository.UserRepository;
import com.fyp.backend.service.bible.DailyVerseService;
import com.fyp.backend.util.JwtUtil;

@WebMvcTest(controllers = BibleController.class)
@Import({ SpringSecurityConfig.class, JwtAuthenticationFilter.class })
@TestPropertySource(properties = { "IP_ADDR=127.0.0.1" })
class BibleControllerTest {

    @Autowired private MockMvc mockMvc;

    @MockBean private DailyVerseService dailyVerseService;
    @MockBean private JwtUtil jwtUtil;
    @MockBean private UserRepository userRepository;

    private final LocalDate today = LocalDate.now(ZoneId.of("Asia/Singapore"));

    @BeforeEach
    void setUp() {
        when(dailyVerseService.verseFor(any(), any()))
                .thenReturn(new DailyVerseDto("2026-11-30", "John 3:16", "For God so loved the world", "KJV"));
    }

    @Test
    void guestCanReadTheDailyVerse() throws Exception {
        mockMvc.perform(get("/api/bible/daily-verse").param("lang", "en"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reference").value("John 3:16"))
                .andExpect(jsonPath("$.translation").value("KJV"));
        verify(dailyVerseService).verseFor(today, "en");
    }

    @Test
    void theReadersOwnDateIsUsedWhenItIsWithinADayOfTheChurchs() throws Exception {
        LocalDate tomorrow = today.plusDays(1);
        mockMvc.perform(get("/api/bible/daily-verse").param("date", tomorrow.toString()))
                .andExpect(status().isOk());
        verify(dailyVerseService).verseFor(eq(tomorrow), eq("zh"));
    }

    @Test
    void aFarOffOrUnreadableDateFallsBackToTheChurchsDay() throws Exception {
        mockMvc.perform(get("/api/bible/daily-verse").param("date", "1999-01-01").param("lang", "en"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/bible/daily-verse").param("date", "yesterday").param("lang", "zh"))
                .andExpect(status().isOk());
        verify(dailyVerseService).verseFor(today, "en");
        verify(dailyVerseService).verseFor(today, "zh");
    }
}
