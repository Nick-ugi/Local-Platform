package com.queenstownlocal.backend.auth;

import java.time.OffsetDateTime;
import java.util.Optional;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface PasswordResetMapper {

	void insert(@Param("userId") long userId, @Param("tokenHash") String tokenHash,
			@Param("expiresAt") OffsetDateTime expiresAt);

	/**
	 * Marks a token that is still good at {@code now} as used and returns its account, or nothing for
	 * a token that is unknown, used or expired. One statement, so a link cannot be used twice.
	 */
	Optional<Long> useIfActive(@Param("tokenHash") String tokenHash, @Param("now") OffsetDateTime now);

	/** Ends every link of the account still open: a newer link, or a new password, replaces them. */
	void useAllOf(@Param("userId") long userId, @Param("now") OffsetDateTime now);

}
