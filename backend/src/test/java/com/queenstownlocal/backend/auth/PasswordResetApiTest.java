package com.queenstownlocal.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.jayway.jsonpath.JsonPath;
import com.queenstownlocal.backend.TestcontainersConfiguration;
import com.queenstownlocal.backend.common.mail.MailMessage;
import com.queenstownlocal.backend.support.Auth;
import com.queenstownlocal.backend.support.ClockConfiguration;
import com.queenstownlocal.backend.support.MailCapture;
import com.queenstownlocal.backend.support.MutableClock;

/**
 * POST /auth/password-reset and /auth/password-reset/confirm. The emails go out once the request's
 * transaction has committed, so these tests run without a surrounding transaction and clear the
 * accounts themselves.
 */
@SpringBootTest(properties = "app.web-url=https://queenstown.example/")
@AutoConfigureMockMvc
@Import({ TestcontainersConfiguration.class, ClockConfiguration.class, MailCapture.class })
@Transactional(propagation = Propagation.NOT_SUPPORTED)
class PasswordResetApiTest {

	private static final Pattern LINK = Pattern.compile("https://queenstown\\.example/reset-password\\?token=([A-Za-z0-9_-]+)");

	private static final String NEW_PASSWORD = "a brand new password";

	@Autowired
	MockMvc mvc;

	@Autowired
	JdbcClient jdbc;

	@Autowired
	MutableClock clock;

	@Autowired
	MailCapture mail;

	@BeforeEach
	void freshAccounts() {
		this.clock.set(ClockConfiguration.WEDNESDAY_MORNING);
		this.jdbc.sql("delete from app_user").update();
		this.mail.clear();
	}

	/** A request from an address of its own: the limiter's counts last across the tests of this class. */
	private ResultActions postJson(String path, String body) throws Exception {
		return mvc.perform(post(path).with(Auth.fromNewAddress()).contentType(MediaType.APPLICATION_JSON).content(body));
	}

	private ResultActions requestReset(String email) throws Exception {
		return postJson("/api/v1/auth/password-reset", "{\"email\":\"" + email + "\"}");
	}

	private ResultActions confirm(String token, String password) throws Exception {
		return postJson("/api/v1/auth/password-reset/confirm",
				"{\"token\":\"" + token + "\",\"password\":\"" + password + "\"}");
	}

	private ResultActions login(String password) throws Exception {
		return postJson("/api/v1/auth/login", "{\"email\":\"kiri@example.com\",\"password\":\"" + password + "\"}");
	}

	private String tokenFromEmail() {
		assertThat(this.mail.sent()).isNotEmpty();
		Matcher matcher = LINK.matcher(this.mail.sent().getLast().text());
		assertThat(matcher.find()).as("the email has the link").isTrue();
		return matcher.group(1);
	}

	@Test
	void anAccountGetsAnEmailWithALinkAndOnlyItsHashIsKept() throws Exception {
		Auth.signup(mvc, "kiri@example.com");

		requestReset("KIRI@example.com").andExpect(status().isNoContent());


		MailMessage email = this.mail.sent().getFirst();
		assertThat(email.to()).isEqualTo("kiri@example.com");
		assertThat(email.subject()).contains("new password");
		assertThat(email.html()).contains("https://queenstown.example/reset-password?token=");
		String token = tokenFromEmail();
		String stored = jdbc.sql("select token_hash from password_reset_token").query(String.class).single();
		assertThat(stored).hasSize(64).isNotEqualTo(token);
	}

	@Test
	void anEmailWithoutAnAccountGetsTheSameAnswerAndNoEmail() throws Exception {
		requestReset("nobody@example.com").andExpect(status().isNoContent());

		assertThat(this.mail.sent()).isEmpty();
	}

	@Test
	void theLinkSetsANewPasswordAndSignsOutEveryDevice() throws Exception {
		String refreshToken = JsonPath.read(Auth.signup(mvc, "kiri@example.com"), "$.refreshToken");
		requestReset("kiri@example.com").andExpect(status().isNoContent());

		confirm(tokenFromEmail(), NEW_PASSWORD).andExpect(status().isNoContent());

		login(NEW_PASSWORD).andExpect(status().isOk());
		login(Auth.PASSWORD).andExpect(status().isUnauthorized());
		postJson("/api/v1/auth/refresh", "{\"refreshToken\":\"" + refreshToken + "\"}")
			.andExpect(status().isUnauthorized());
	}

	@Test
	void aLinkWorksOnce() throws Exception {
		Auth.signup(mvc, "kiri@example.com");
		requestReset("kiri@example.com").andExpect(status().isNoContent());
		String token = tokenFromEmail();

		confirm(token, NEW_PASSWORD).andExpect(status().isNoContent());

		confirm(token, "yet another password").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.code").value("INVALID_RESET_TOKEN"));
		login(NEW_PASSWORD).andExpect(status().isOk());
	}

	@Test
	void aLinkEndsAfterThirtyMinutes() throws Exception {
		Auth.signup(mvc, "kiri@example.com");
		requestReset("kiri@example.com").andExpect(status().isNoContent());
		String token = tokenFromEmail();

		this.clock.set(ClockConfiguration.WEDNESDAY_MORNING.plus(Duration.ofMinutes(30)));

		confirm(token, NEW_PASSWORD).andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.code").value("INVALID_RESET_TOKEN"));
	}

	@Test
	void aNewerLinkEndsTheOlderOne() throws Exception {
		Auth.signup(mvc, "kiri@example.com");
		requestReset("kiri@example.com").andExpect(status().isNoContent());
		String older = tokenFromEmail();
		requestReset("kiri@example.com").andExpect(status().isNoContent());
		String newer = tokenFromEmail();

		confirm(older, NEW_PASSWORD).andExpect(status().isBadRequest());
		confirm(newer, NEW_PASSWORD).andExpect(status().isNoContent());
	}

	@Test
	void anUnknownTokenAndAShortPasswordAreRefused() throws Exception {
		confirm("made-up", NEW_PASSWORD).andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.code").value("INVALID_RESET_TOKEN"));
		confirm("made-up", "short").andExpect(status().isBadRequest())
			.andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
			.andExpect(jsonPath("$.errors[0].field").value("password"));
	}

	@Test
	void requestsAreLimitedLikeLogIn() throws Exception {
		for (int i = 0; i < AuthRateLimiter.MAX_ATTEMPTS; i++) {
			requestResetFrom("198.51.100.7", "limit@example.com").andExpect(status().isNoContent());
		}

		requestResetFrom("198.51.100.7", "limit@example.com").andExpect(status().isTooManyRequests())
			.andExpect(jsonPath("$.code").value("TOO_MANY_REQUESTS"));
	}

	private ResultActions requestResetFrom(String address, String email) throws Exception {
		return mvc.perform(post("/api/v1/auth/password-reset").with(Auth.fromAddress(address))
			.contentType(MediaType.APPLICATION_JSON)
			.content("{\"email\":\"" + email + "\"}"));
	}

}
