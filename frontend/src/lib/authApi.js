import { safeFetch } from "./networkError";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/auth";

async function request(path, options = {}) {
  const response = await safeFetch(`${API_BASE_URL}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      data?.message || "Something went wrong. Please try again.";
    throw new Error(message);
  }

  return data;
}

export function initiateSignup(payload) {
  return request("/signup/initiate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function resendSignupOtp(email) {
  return request("/signup/resend-otp", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function verifySignupOtp(email, otp) {
  return request("/signup/verify", {
    method: "POST",
    body: JSON.stringify({ email, otp }),
  });
}

export function login(email, password) {
  return request("/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function initiatePasswordReset(email) {
  return request("/forgot-password/initiate", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function resendPasswordResetOtp(email) {
  return request("/forgot-password/resend-otp", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function verifyPasswordResetOtp(email, otp) {
  return request("/forgot-password/verify-otp", {
    method: "POST",
    body: JSON.stringify({ email, otp }),
  });
}

export function resetPassword({
  email,
  otp,
  password,
  confirmPassword,
}) {
  return request("/forgot-password/reset", {
    method: "POST",
    body: JSON.stringify({ email, otp, password, confirmPassword }),
  });
}

export function getMe() {
  return request("/me", {
    method: "GET",
  });
}

export function logout() {
  return request("/logout", {
    method: "POST",
  });
}

const REGISTRATIONS_BASE_URL =
  import.meta.env.VITE_REGISTRATIONS_API_URL ||
  "http://localhost:5000/api/registrations";

async function registrationsRequest(path, options = {}) {
  const response = await safeFetch(`${REGISTRATIONS_BASE_URL}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      data?.message || "Something went wrong. Please try again.";
    throw new Error(message);
  }

  return data;
}

export function registerForEvent(payload) {
  return registrationsRequest("/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/* ============================================================
   MERCHANDISE
   ============================================================ */

const MERCH_BASE_URL =
  import.meta.env.VITE_MERCH_API_URL ||
  "http://localhost:5000/api/merch";

async function merchRequest(path, options = {}) {
  const response = await safeFetch(`${MERCH_BASE_URL}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      data?.message || "Something went wrong. Please try again.";
    throw new Error(message);
  }

  return data;
}

/** Prices come from the server so the UI can never disagree with what
 *  actually gets charged. */
export function getMerchCatalogue() {
  return merchRequest("/catalogue", {
    method: "GET",
  });
}

export function createProofUploadSignature() {
  return merchRequest("/orders/upload-signature", {
    method: "POST",
  });
}

export function placeMerchOrder({
  itemId,
  size,
  quantity,
  paymentReference,
  proofPublicId,
}) {
  return merchRequest("/orders", {
    method: "POST",
    body: JSON.stringify({
      itemId,
      size,
      quantity,
      paymentReference,
      proofPublicId,
    }),
  });
}

/**
 * The signed-in user's own merch orders.
 *
 * NOT called by any component yet - there is no "my orders" view. Kept because
 * GET /api/merch/orders/mine exists and is `protect`-gated server-side
 * (merch.routes.js), so this is the client half of a working endpoint rather
 * than dead speculation. Deleting it would only mean writing it again when the
 * order-history screen lands.
 */
export function getMyMerchOrders() {
  return merchRequest("/orders/mine", {
    method: "GET",
  });
}

/**
 * Uploads the payment proof straight to Cloudinary using a signature
 * minted by our backend.
 *
 * The file deliberately does NOT pass through our server: proxying
 * multipart through the API would mean raising its 1mb JSON body limit
 * and burning bandwidth on a free instance. The signature restricts the
 * upload to a server-chosen path inside the caller's own folder, so
 * nothing here can be re-pointed by the client.
 *
 * Note this is a bare fetch, not merchRequest: it targets Cloudinary
 * rather than our API, must not send our cookies, and must not set
 * Content-Type - the browser has to pick the multipart boundary itself.
 */
export async function uploadPaymentProof(signature, file) {
  const form = new FormData();

  form.append("file", file);
  form.append("api_key", signature.apiKey);
  form.append("timestamp", signature.timestamp);
  form.append("signature", signature.signature);
  form.append("public_id", signature.publicId);
  form.append("type", signature.type);

  const response = await safeFetch(signature.uploadUrl, {
    method: "POST",
    body: form,
  });

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    throw new Error(
      data?.error?.message ||
        "Could not upload the payment screenshot. Please try again."
    );
  }

  return data;
}

/* ============================================================
   FEST PASSES
   ============================================================ */

const PASSES_BASE_URL =
  import.meta.env.VITE_PASSES_API_URL ||
  "http://localhost:5000/api/passes";

async function passRequest(path, options = {}) {
  const response = await safeFetch(`${PASSES_BASE_URL}${path}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  let data = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      data?.message || "Something went wrong. Please try again.";
    throw new Error(message);
  }

  return data;
}

/**
 * Prices AND the allowed group sizes come from the server, so the cards
 * can never advertise a rate the checkout would not charge. Composite
 * passes come back with their bands already expanded into the exact head
 * counts each one permits.
 */
export function getPassCatalogue() {
  return passRequest("/catalogue", {
    method: "GET",
  });
}

export function createPassProofUploadSignature() {
  return passRequest("/orders/upload-signature", {
    method: "POST",
  });
}

/**
 * Books a pass.
 *
 * Sends the head count and the member list, and deliberately sends NO
 * price and NO group-size band: the server derives both from the count.
 * Anything sent here about money would be ignored, so including it would
 * only suggest otherwise to whoever reads this next.
 */
export function placePassOrder({
  passId,
  memberCount,
  members,
  aadhaar,
  paymentReference,
  proofPublicId,
}) {
  return passRequest("/orders", {
    method: "POST",
    body: JSON.stringify({
      passId,
      memberCount,
      members,
      aadhaar,
      paymentReference,
      proofPublicId,
    }),
  });
}

/**
 * The signed-in user's own pass bookings.
 *
 * Same position as getMyMerchOrders above: no screen consumes it yet, but
 * GET /api/passes/orders/mine is live and `protect`-gated (pass.routes.js), so
 * this stays as the client half of a working endpoint.
 */
export function getMyPasses() {
  return passRequest("/orders/mine", {
    method: "GET",
  });
}
