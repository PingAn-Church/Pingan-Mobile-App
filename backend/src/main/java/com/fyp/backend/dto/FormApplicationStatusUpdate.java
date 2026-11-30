package com.fyp.backend.dto;

/** An admin's update: a {@code FormApplicationStatus} name and an optional reply. */
public record FormApplicationStatusUpdate(String status, String adminNote) {
}
