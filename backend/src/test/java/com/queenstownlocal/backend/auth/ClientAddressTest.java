package com.queenstownlocal.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;

/** The web app's visitor address counts only with the secret it shares with the API. */
class ClientAddressTest {

	private static final String SECRET = "a-secret-the-web-app-and-the-api-share";

	private static MockHttpServletRequest fromWebServer(String visitor, String secret) {
		MockHttpServletRequest request = new MockHttpServletRequest();
		request.setRemoteAddr("198.51.100.9");
		if (visitor != null) {
			request.addHeader(ClientAddress.VISITOR_HEADER, visitor);
		}
		if (secret != null) {
			request.addHeader(ClientAddress.SECRET_HEADER, secret);
		}
		return request;
	}

	@Test
	void theVisitorWithTheRightSecret() {
		ClientAddress address = new ClientAddress(SECRET);

		assertThat(address.of(fromWebServer("203.0.113.7", SECRET))).isEqualTo("203.0.113.7");
		assertThat(address.of(fromWebServer(" 2001:db8::1 ", SECRET))).isEqualTo("2001:db8::1");
	}

	@Test
	void theConnectionWithAWrongOrMissingSecret() {
		ClientAddress address = new ClientAddress(SECRET);

		assertThat(address.of(fromWebServer("203.0.113.7", "a-guess"))).isEqualTo("198.51.100.9");
		assertThat(address.of(fromWebServer("203.0.113.7", null))).isEqualTo("198.51.100.9");
		assertThat(address.of(fromWebServer(null, SECRET))).isEqualTo("198.51.100.9");
	}

	@Test
	void theConnectionWhenNoSecretIsSet() {
		ClientAddress address = new ClientAddress("");

		assertThat(address.of(fromWebServer("203.0.113.7", ""))).isEqualTo("198.51.100.9");
		assertThat(address.of(fromWebServer("203.0.113.7", "anything"))).isEqualTo("198.51.100.9");
	}

	@Test
	void theConnectionForAnythingButAnAddress() {
		ClientAddress address = new ClientAddress(SECRET);

		assertThat(address.of(fromWebServer("203.0.113.7, 10.0.0.1", SECRET))).isEqualTo("198.51.100.9");
		assertThat(address.of(fromWebServer("nobody@example.com", SECRET))).isEqualTo("198.51.100.9");
		assertThat(address.of(fromWebServer("1234", SECRET))).isEqualTo("198.51.100.9");
		assertThat(address.of(fromWebServer("", SECRET))).isEqualTo("198.51.100.9");
	}

}
