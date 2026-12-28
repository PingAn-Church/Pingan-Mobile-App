package com.fyp.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageImpl;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import com.fyp.backend.config.security.JwtAuthenticationFilter;
import com.fyp.backend.config.security.SpringSecurityConfig;
import com.fyp.backend.dto.FormApplicationDto;
import com.fyp.backend.repository.UserRepository;
import com.fyp.backend.service.FormApplicationService;
import com.fyp.backend.service.UserService;
import com.fyp.backend.util.JwtUtil;

@WebMvcTest(controllers = FormApplicationController.class)
@Import({ SpringSecurityConfig.class, JwtAuthenticationFilter.class })
@TestPropertySource(properties = { "IP_ADDR=127.0.0.1" })
class FormApplicationControllerSecurityTest {

    private static final String STATUS_BODY = "{\"status\":\"COMPLETED\",\"adminNote\":\"Done\"}";

    @Autowired private MockMvc mockMvc;

    @MockBean private FormApplicationService formApplicationService;
    @MockBean private UserService userService;
    @MockBean private JwtUtil jwtUtil;
    @MockBean private UserRepository userRepository;

    @Test
    void guestCanNeitherSubmitNorRead() throws Exception {
        mockMvc.perform(post("/api/applications")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"contact\":\"81234567\",\"applicationType\":\"VENUE_USE\",\"remarks\":\"x\"}"))
                .andExpect(status().is4xxClientError());
        mockMvc.perform(get("/api/applications/mine")).andExpect(status().is4xxClientError());
        mockMvc.perform(get("/api/applications")).andExpect(status().is4xxClientError());
        verifyNoInteractions(formApplicationService);
    }

    @Test
    @WithMockUser
    void memberSeesOnlyTheirOwnListAndCannotActAsAdmin() throws Exception {
        when(userService.getUserIdFromToken(any())).thenReturn(42L);
        when(formApplicationService.findMine(eq(42L), anyInt(), anyInt(), any())).thenReturn(new PageImpl<>(List.of(
                new FormApplicationDto(7L, "81234567", "VENUE_USE", "Hall", null, "PENDING", null, null))));

        mockMvc.perform(get("/api/applications/mine"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].id").value(7))
                .andExpect(jsonPath("$.data[0].status").value("PENDING"))
                .andExpect(jsonPath("$.pagination.hasMore").value(false));

        mockMvc.perform(get("/api/applications/mine").param("focusId", "7"))
                .andExpect(status().isOk());
        verify(formApplicationService).findMine(42L, 0, 20, 7L);

        mockMvc.perform(get("/api/applications")).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/applications/7")).andExpect(status().isForbidden());
        mockMvc.perform(put("/api/applications/7/status")
                        .contentType(MediaType.APPLICATION_JSON).content(STATUS_BODY))
                .andExpect(status().isForbidden());
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void adminCanSetTheStatus() throws Exception {
        when(userService.getUserIdFromToken(any())).thenReturn(9L);
        when(formApplicationService.updateStatus(eq(9L), eq(7L), any())).thenReturn(
                new FormApplicationDto(7L, "81234567", "VENUE_USE", "Hall", null, "COMPLETED", "Done", null));

        mockMvc.perform(put("/api/applications/7/status")
                        .contentType(MediaType.APPLICATION_JSON).content(STATUS_BODY))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"));

        verify(formApplicationService).updateStatus(eq(9L), eq(7L), any());
    }
}
