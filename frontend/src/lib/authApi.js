const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/auth";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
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
  const response = await fetch(`${REGISTRATIONS_BASE_URL}${path}`, {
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
