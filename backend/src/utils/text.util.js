/*
 * Shared request-body coercion helpers.
 *
 * These exist because `body.field?.trim()` was used across the older
 * validators as if it were a type check. Optional chaining only guards
 * null and undefined - it does nothing about a value of the WRONG TYPE.
 * A JSON body can carry numbers, booleans, arrays and objects, and
 * `(12345).trim` is undefined, so calling it throws a TypeError that
 * escapes the validator entirely and surfaces as a 500 instead of the
 * 400 the caller deserves.
 *
 * The frontend always sends strings. curl does not have to, and the API
 * has to hold up either way.
 */

/**
 * Coerces a request-body value to a trimmed string, or "" for anything
 * that is not a string.
 *
 * Deliberately NOT String(value): that would turn { "$ne": null } into
 * "[object Object]" and 12345 into a plausible-looking "12345", quietly
 * accepting input the caller should never have sent. Returning "" makes
 * wrong-typed input fail the required-field check that follows, which
 * produces a clean 400.
 *
 * Returning "" for a Mongo operator object also keeps that object away
 * from any query builder, so a crafted body cannot become a selector.
 */
const text = (value) =>
    typeof value === "string" ? value.trim() : "";

/**
 * Returns the value only when it is genuinely a string, otherwise "".
 *
 * Unlike `text` this does not trim, because passwords may legitimately
 * begin or end with a space. Use it wherever a string's LENGTH is about
 * to be measured: `password.length` on a number is undefined, and
 * `undefined < 8` is false, so a numeric password silently skipped the
 * minimum-length rule.
 */
const rawString = (value) =>
    typeof value === "string" ? value : "";

export { text, rawString };
