import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "mediapp:auth_token";
const EMAIL_KEY = "mediapp:auth_email";

let cachedToken: string | null | undefined; // undefined = not loaded yet

export async function loadStoredAuth(): Promise<{ token: string | null; email: string | null }> {
  const [token, email] = await Promise.all([
    SecureStore.getItemAsync(TOKEN_KEY),
    SecureStore.getItemAsync(EMAIL_KEY),
  ]);
  cachedToken = token;
  return { token, email };
}

export async function storeAuth(token: string, email: string): Promise<void> {
  cachedToken = token;
  await Promise.all([
    SecureStore.setItemAsync(TOKEN_KEY, token),
    SecureStore.setItemAsync(EMAIL_KEY, email),
  ]);
}

export async function clearAuth(): Promise<void> {
  cachedToken = null;
  await Promise.all([
    SecureStore.deleteItemAsync(TOKEN_KEY),
    SecureStore.deleteItemAsync(EMAIL_KEY),
  ]);
}

/** Best-effort synchronous read of the last-loaded token (null until loadStoredAuth resolves once). */
export function getCachedToken(): string | null {
  return cachedToken ?? null;
}
