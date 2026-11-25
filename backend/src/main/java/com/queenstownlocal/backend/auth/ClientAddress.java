package com.queenstownlocal.backend.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import jakarta.servlet.http.HttpServletRequest;

/**
 * The address the limits on tries count a request by (AuthRateLimiter).
 *
 * It is the client address Tomcat gives, which behind a trusted proxy is the forwarded visitor's
 * (application-prod.yml). On Render the web app calls the API's public address, Render's proxy adds
 * the web server's own address after the visitor's, and every web visitor would be counted as that one
 * server. So the web app also sends the visitor's address in {@value #VISITOR_HEADER} with a secret it
 * shares with the API ({@code app.web-proxy-secret}, WEB_PROXY_SECRET) in {@value #SECRET_HEADER}.
 * Only with the right secret is that address used; anyone else's header is ignored.
 */
@Component
public class ClientAddress {

	static final String VISITOR_HEADER = "X-Visitor-Address";

	static final String SECRET_HEADER = "X-Web-Proxy-Secret";

	/** An IPv4 or IPv6 address, loosely: it is a key for counting, never looked up. */
	private static final Pattern ADDRESS = Pattern.compile("[0-9A-Fa-f.:]{2,45}");

	private final byte[] secret;

	public ClientAddress(@Value("${app.web-proxy-secret:}") String secret) {
		this.secret = secret.isBlank() ? null : secret.getBytes(StandardCharsets.UTF_8);
	}

	public String of(HttpServletRequest request) {
		String visitor = request.getHeader(VISITOR_HEADER);
		if (visitor != null && fromWebApp(request.getHeader(SECRET_HEADER))) {
			String address = visitor.strip();
			if (ADDRESS.matcher(address).matches() && (address.contains(".") || address.contains(":"))) {
				return address;
			}
		}
		return request.getRemoteAddr();
	}

	private boolean fromWebApp(String sent) {
		return this.secret != null && sent != null
				&& MessageDigest.isEqual(this.secret, sent.getBytes(StandardCharsets.UTF_8));
	}

}
