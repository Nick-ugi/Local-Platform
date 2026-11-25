package com.queenstownlocal.backend.common.mail;

import java.util.List;
import java.util.Map;

import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;

/**
 * Sends through Brevo's transactional email API (POST /v3/smtp/email). It is HTTPS, not SMTP, so it
 * works on hosts that block the SMTP ports, such as Render's free plan. The sender must be an
 * address verified in the Brevo account.
 */
public class BrevoMailer implements Mailer {

	static final String BASE_URL = "https://api.brevo.com/v3";

	private final RestClient client;

	private final MailProperties properties;

	public BrevoMailer(RestClient.Builder builder, MailProperties properties) {
		this.client = builder.baseUrl(BASE_URL).defaultHeader("api-key", properties.brevoApiKey()).build();
		this.properties = properties;
	}

	@Override
	public void send(MailMessage message) {
		Map<String, Object> body = Map.of("sender", Map.of("email", this.properties.from(), "name", this.properties.fromName()),
				"to", List.of(Map.of("email", message.to())), "subject", message.subject(), "textContent",
				message.text(), "htmlContent", message.html());
		this.client.post().uri("/smtp/email").contentType(MediaType.APPLICATION_JSON).body(body).retrieve().toBodilessEntity();
	}

}
