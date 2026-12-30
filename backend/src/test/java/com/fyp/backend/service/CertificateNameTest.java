package com.fyp.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fyp.backend.dto.NameParts;
import com.fyp.backend.model.Certificate;
import com.fyp.backend.model.User;
import com.fyp.backend.repository.CertificateRepository;
import com.fyp.backend.repository.CourseRepository;
import com.fyp.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class CertificateNameTest {
    @Mock private CertificateRepository certificates;
    @Mock private UserRepository users;
    @Mock private CourseRepository courses;
    @Spy private ObjectMapper mapper = new ObjectMapper();
    @InjectMocks private CertificateService service;

    @Test
    void issuedNamesStayIntactAndOnlyMatchingLegacyNamesAreReordered() {
        User user = new User();
        user.setFirstName("小明");
        user.setLastName("欧阳");
        when(users.findById(1L)).thenReturn(Optional.of(user));
        when(certificates.save(any())).thenAnswer(call -> call.getArgument(0));
        Certificate issued = service.issueForCompletion(1L, 2L);

        user.setLastName("王");
        Certificate legacy = new Certificate();
        legacy.setMetadata("{\"userName\":\"小明 王\"}");
        Certificate changed = new Certificate();
        changed.setMetadata("{\"userName\":\"Original Name\"}");
        when(certificates.findByUserIdOrderByIssuedAtDesc(1L)).thenReturn(List.of(issued, legacy, changed));

        var list = service.getCertificates(1L);
        assertEquals("小明 欧阳", list.get(0).get("user_name"));
        assertEquals(Map.of("firstName", "小明", "lastName", "欧阳"), list.get(0).get("user_name_parts"));
        assertEquals(new NameParts("小明", "王"), list.get(1).get("user_name_parts"));
        assertEquals("Original Name", list.get(2).get("user_name"));
        assertNull(list.get(2).get("user_name_parts"));
    }
}
