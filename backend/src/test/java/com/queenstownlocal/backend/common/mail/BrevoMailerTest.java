package com.queenstownlocal.backend.common.mail;

import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/** What Brevo's transactional email API is sent (developers.brevo.com, POST /v3/smtp/email). */
class BrevoMailerTest {

	private final MailProperties properties = new MailProperties("xkeysib-test", "hello@queenstown.example",
			"Queenstown Local");

	@Test
	void sendsTheMessageWithTheKeyAndTheVerifiedSender() {
		RestClient.Builder builder = RestClient.builder();
		MockRestServiceServer brevo = MockRestServiceServer.bindTo(builder).build();
		brevo.expect(requestTo("https://api.brevo.com/v3/smtp/email"))
			.andExpect(method(HttpMethod.POST))
			.andExpect(header("api-key", "xkeysib-test"))
			.andExpect(content().json("""
					{"sender": {"email": "hello@queenstown.example", "name": "Queenstown Local"},
					 "to": [{"email": "kiri@example.com"}],
					 "subject": "Hello", "textContent": "Text", "htmlContent": "<p>Text</p>"}
					"""))
			.andRespond(withSuccess("{\"messageId\":\"<1@smtp-relay>\"}", org.springframework.http.MediaType.APPLICATION_JSON));

		new BrevoMailer(builder, this.properties).send(new MailMessage("kiri@example.com", "Hello", "Text", "<p>Text</p>"));

		brevo.verify();
	}

	@Test
	void aRefusalIsAnError() {
		RestClient.Builder builder = RestClient.builder();
		MockRestServiceServer brevo = MockRestServiceServer.bindTo(builder).build();
		brevo.expect(requestTo("https://api.brevo.com/v3/smtp/email")).andRespond(withStatus(HttpStatus.UNAUTHORIZED));

		assertThatThrownBy(() -> new BrevoMailer(builder, this.properties)
			.send(new MailMessage("kiri@example.com", "Hello", "Text", "<p>Text</p>")))
			.isInstanceOf(RestClientException.class);
	}

}
