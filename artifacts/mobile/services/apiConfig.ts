/** Shared API endpoint configuration for every mobile API feature. */
export function getApiBaseUrl(): string {
  const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  const configuredDomain = process.env.EXPO_PUBLIC_DOMAIN?.trim();
  const raw = configuredUrl || (configuredDomain
    ? (configuredDomain.startsWith("http") ? configuredDomain : `https://${configuredDomain}`)
    : "");

  if (!raw) {
    throw new Error(
      "API server URL is missing. Set EXPO_PUBLIC_API_URL in artifacts/mobile/.env and restart Expo."
    );
  }

  return raw.replace(/\/+$/, "").replace(/\/api$/i, "");
}
