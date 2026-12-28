import { getApiBaseUrl } from "./apiConfig";


async function request<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}/api${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error ?? "Something went wrong. Please try again.");
  }
  return data;
}

export interface AuthResult {
  token: string;
  email: string;
}

export async function apiSignup(email: string, password: string): Promise<AuthResult> {
  return request<AuthResult>("/auth/signup", { email, password });
}

export async function apiLogin(email: string, password: string): Promise<AuthResult> {
  return request<AuthResult>("/auth/login", { email, password });
}

export async function apiForgotPassword(email: string): Promise<{ message: string }> {
  return request<{ message: string }>("/auth/forgot-password", { email });
}

export async function apiMe(token: string): Promise<{ email: string }> {
  const response = await fetch(`${getApiBaseUrl()}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error("Session expired");
  return (await response.json()) as { email: string };
}
