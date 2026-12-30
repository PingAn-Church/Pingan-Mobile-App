package com.fyp.backend.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;

class ChatEventDraftControllerTest {
    @Test void keepsOnlyAllowedFieldsAndValidLocalTimes() throws Exception {
        String reply = """
                ```json
                {"title":"家长日", "date":"2027-02-29", "startTime":"09:30",
                 "endTime":"25:10", "publish":true, "admin":true}
                ```
                """;
        assertEquals(Map.of("title","家长日", "startTime","09:30"),
                ChatEventDraftController.parse(new ObjectMapper(), reply));
    }
}
