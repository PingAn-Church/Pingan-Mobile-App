package com.fyp.backend.dto;

/** The three things an applicant fills in; everything else is set by the server. */
public record FormApplicationRequest(String contact, String applicationType, String remarks) {
}
