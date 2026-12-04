package com.queenstownlocal.backend.common.cache;

import java.io.IOException;
import java.time.Duration;

import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpHeaders;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.filter.ShallowEtagHeaderFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * How long browsers and the web server may keep the public API's answers
 * (docs/06-api-specification.md, section 1; docs/plans/2026-12-04-week24-public-cache.md).
 *
 * A successful GET of a public list or page may be kept for {@link #PUBLIC_MAX_AGE}, the sitemap
 * for {@link #SITEMAP_MAX_AGE}. Every such answer carries an ETag, and a request that sends it back
 * gets 304 without the body. Errors are never kept, so a place just made public is not hidden by
 * a 404 from a minute ago. Accounts and the admin are not covered here and stay no-store.
 */
@Configuration(proxyBeanMethods = false)
public class PublicCacheConfiguration {

	/** The longest an edit, an urgent notice included, takes to show. */
	static final Duration PUBLIC_MAX_AGE = Duration.ofMinutes(1);

	static final Duration SITEMAP_MAX_AGE = Duration.ofHours(1);

	private static final String[] PUBLIC_PATHS = { "/api/v1/places", "/api/v1/places/*", "/api/v1/events",
			"/api/v1/events/*", "/api/v1/notices", "/api/v1/notices/*", "/api/v1/map/*", "/api/v1/sitemap" };

	/**
	 * Outside: the ETag, worked out from the body once the answer is complete. It is left out when
	 * the answer says no-store.
	 */
	@Bean
	FilterRegistrationBean<ShallowEtagHeaderFilter> publicEtagFilter() {
		FilterRegistrationBean<ShallowEtagHeaderFilter> registration = new FilterRegistrationBean<>(
				new ShallowEtagHeaderFilter());
		registration.addUrlPatterns(PUBLIC_PATHS);
		registration.setOrder(0);
		return registration;
	}

	/** Inside the ETag filter, so its header is set before the buffered body goes out. */
	@Bean
	FilterRegistrationBean<PublicCacheFilter> publicCacheFilter() {
		FilterRegistrationBean<PublicCacheFilter> registration = new FilterRegistrationBean<>(new PublicCacheFilter());
		registration.addUrlPatterns(PUBLIC_PATHS);
		registration.setOrder(1);
		return registration;
	}

	/** Sets Cache-Control on a public GET once its status is known. */
	static class PublicCacheFilter extends OncePerRequestFilter {

		@Override
		protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
				throws ServletException, IOException {
			chain.doFilter(request, response);
			if (!"GET".equals(request.getMethod()) || response.isCommitted()) {
				return;
			}
			if (response.getStatus() == HttpServletResponse.SC_OK) {
				Duration maxAge = request.getRequestURI().equals("/api/v1/sitemap") ? SITEMAP_MAX_AGE
						: PUBLIC_MAX_AGE;
				response.setHeader(HttpHeaders.CACHE_CONTROL, "public, max-age=" + maxAge.toSeconds());
			}
			else {
				response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
			}
		}

	}

}
