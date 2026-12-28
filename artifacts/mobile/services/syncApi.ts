import { getApiBaseUrl } from "./apiConfig";
import { getCachedToken } from "./authToken";



/**
 * Push a single key/value pair to the user's account. No-ops silently in
 * guest mode (no token) and swallows network errors — sync is best-effort
 * and must never block or break the local-first read/write flow.
 */
export async function pushSyncData(key: string, value: unknown): Promise<void> {
  const token = getCachedToken();
  if (!token) return;

  try {
    await fetch(`${getApiBaseUrl()}/api/sync/${encodeURIComponent(key)}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ value }),
    });
  } catch {
    // Best-effort — local AsyncStorage already has the data.
  }
}

export async function pullAllSyncData(token: string): Promise<Record<string, unknown>> {
  const response = await fetch(`${getApiBaseUrl()}/api/sync`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return {};
  const { data } = (await response.json()) as { data: Record<string, unknown> };
  return data;
}
