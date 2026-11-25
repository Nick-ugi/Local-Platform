package com.queenstownlocal.backend.common.mail;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Where mail goes out from (app.mail in application.yml). {@code brevoApiKey} empty means no mail
 * service: messages are only logged.
 */
@ConfigurationProperties("app.mail")
public record MailProperties(String brevoApiKey, String from, String fromName) {

	public boolean configured() {
		return this.brevoApiKey != null && !this.brevoApiKey.isBlank();
	}

}
