import { text } from "./text.util.js";

/*
 * Lower-cases and trims an email for storage and lookup.
 *
 * Goes through `text` rather than calling .trim() directly: this is
 * reached from login, signup and both password-reset flows, all of
 * which pass req.body.email straight in. A non-string value used to
 * throw a TypeError here and surface as a 500, and an object like
 * { "$ne": null } would otherwise travel on into a findOne selector.
 * Anything that is not a string now normalises to "", which the
 * required-field checks in the callers reject with a 400.
 */
export const normalizeEmail = (email) => text(email).toLowerCase();
