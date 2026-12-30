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

    // Pin within the caller's own results, including when the target was on a later page.
    @Query("select a from FormApplication a where a.userId = :userId "
            + "order by case when a.id = :focusId then 0 else 1 end, a.submittedAt desc, a.id desc")
    Page<FormApplication> findMine(@Param("userId") Long userId, @Param("focusId") Long focusId, Pageable pageable);

    @Query("select a from FormApplication a where coalesce(a.status, 'PENDING') = :status")
    Page<FormApplication> findByEffectiveStatus(@Param("status") String status, Pageable pageable);

    void deleteByUserId(Long userId);
}
