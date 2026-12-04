package com.queenstownlocal.backend.common.cache;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

import com.queenstownlocal.backend.TestcontainersConfiguration;
import com.queenstownlocal.backend.support.TestData;

/**
 * The public API's answers may be kept for a minute and come with an ETag; errors, accounts and
 * the admin may not be kept (PublicCacheConfiguration). A real port, because the headers Spring
 * Security adds and the buffered ETag only meet in a real response.
 */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class PublicCacheTest {

	@LocalServerPort
	int port;

	@Autowired
	JdbcClient jdbc;

	private final HttpClient http = HttpClient.newHttpClient();

	@BeforeEach
	void onePlace() {
		jdbc.sql("delete from place").update();
		TestData.insertPlace(jdbc, "harbour-coffee", "cafe", null, -45.0335, 168.659, "public");
	}

	@AfterEach
	void clean() {
		jdbc.sql("delete from place").update();
	}

	private HttpResponse<String> get(String path, String... headers) throws Exception {
		HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path));
		if (headers.length > 0) {
			request.headers(headers);
		}
		return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
	}

	@Test
	void publicAnswersMayBeKeptForAMinuteWithAnEtag() throws Exception {
		for (String path : new String[] { "/api/v1/places", "/api/v1/places/harbour-coffee", "/api/v1/events",
				"/api/v1/notices", "/api/v1/map/markers?west=168.6&south=-45.1&east=168.7&north=-45" }) {
			HttpResponse<String> answer = get(path);

			assertThat(answer.statusCode()).as(path).isEqualTo(200);
			assertThat(answer.headers().firstValue("Cache-Control")).as(path).contains("public, max-age=60");
			assertThat(answer.headers().firstValue("ETag")).as(path).isPresent();
			assertThat(answer.headers().firstValue("Pragma")).as(path).isEmpty();
		}
	}

	@Test
	void theSameEtagGetsNotModifiedWithoutABody() throws Exception {
		String etag = get("/api/v1/places/harbour-coffee").headers().firstValue("ETag").orElseThrow();

		HttpResponse<String> again = get("/api/v1/places/harbour-coffee", "If-None-Match", etag);

		assertThat(again.statusCode()).isEqualTo(304);
		assertThat(again.body()).isEmpty();
		assertThat(again.headers().firstValue("Cache-Control")).contains("public, max-age=60");
	}

	@Test
	void aChangedPlaceHasANewEtag() throws Exception {
		String before = get("/api/v1/places/harbour-coffee").headers().firstValue("ETag").orElseThrow();
		jdbc.sql("update place set name = 'Harbour Coffee Roasters' where slug = 'harbour-coffee'").update();

		HttpResponse<String> after = get("/api/v1/places/harbour-coffee", "If-None-Match", before);

		assertThat(after.statusCode()).isEqualTo(200);
		assertThat(after.body()).contains("Harbour Coffee Roasters");
	}

	@Test
	void theSitemapMayBeKeptForAnHour() throws Exception {
		assertThat(get("/api/v1/sitemap").headers().firstValue("Cache-Control")).contains("public, max-age=3600");
	}

	@Test
	void errorsAreNotKept() throws Exception {
		HttpResponse<String> missing = get("/api/v1/places/nope");
		HttpResponse<String> invalid = get("/api/v1/events?when=year");

		assertThat(missing.statusCode()).isEqualTo(404);
		assertThat(missing.headers().firstValue("Cache-Control").orElseThrow()).contains("no-store");
		assertThat(missing.headers().firstValue("ETag")).isEmpty();
		assertThat(invalid.statusCode()).isEqualTo(400);
		assertThat(invalid.headers().firstValue("Cache-Control").orElseThrow()).contains("no-store");
	}

	@Test
	void accountsAndTheAdminAreNotKept() throws Exception {
		for (String path : new String[] { "/api/v1/me", "/api/v1/admin/places" }) {
			HttpResponse<String> answer = get(path);

			assertThat(answer.headers().firstValue("Cache-Control").orElseThrow()).as(path).contains("no-store");
			assertThat(answer.headers().firstValue("ETag")).as(path).isEmpty();
		}
	}

}
