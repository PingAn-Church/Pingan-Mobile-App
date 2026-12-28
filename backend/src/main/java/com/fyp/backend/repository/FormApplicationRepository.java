package com.fyp.backend.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.fyp.backend.model.FormApplication;

public interface FormApplicationRepository extends JpaRepository<FormApplication, Long> {
    long countByContactIgnoreCase(String contact);

    void deleteByContactIgnoreCase(String contact);

    Page<FormApplication> findByUserId(Long userId, Pageable pageable);

    @Query("select a from FormApplication a where coalesce(a.status, 'PENDING') = :status")
    Page<FormApplication> findByEffectiveStatus(@Param("status") String status, Pageable pageable);

    void deleteByUserId(Long userId);
}
