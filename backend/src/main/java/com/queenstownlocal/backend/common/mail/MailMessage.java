package com.queenstownlocal.backend.common.mail;

/** An email to one person, as plain text and as HTML. */
public record MailMessage(String to, String subject, String text, String html) {
}
