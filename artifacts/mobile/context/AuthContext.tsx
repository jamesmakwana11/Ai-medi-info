import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiSignup, apiLogin, apiForgotPassword, apiMe } from "@/services/authApi";
import { pullAllSyncData } from "@/services/syncApi";
import { loadStoredAuth, storeAuth, clearAuth } from "@/services/authToken";
import { useApp } from "./AppContext";

interface AuthContextValue {
  isLoggedIn: boolean;
  email: string | null;
  authLoading: boolean; // initial token check on app start
  busy: boolean; // login/signup/logout in progress
  signup: (email: string, password: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  forgotPassword: (email: string) => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Pulls the account's synced data down and writes it into local AsyncStorage
 * (or, on a brand-new account with nothing synced yet, uploads this device's
 * current guest data instead so nothing already on the phone gets lost). */
async function hydrateFromAccount(token: string): Promise<void> {
  const remote = await pullAllSyncData(token);
  const remoteKeys = Object.keys(remote);

  if (remoteKeys.length === 0) {
    const allKeys = await AsyncStorage.getAllKeys();
    const mediKeys = allKeys.filter((k) => k.startsWith("mediapp:"));
    const entries = await AsyncStorage.multiGet(mediKeys);
    await Promise.all(
      entries.map(async ([key, value]) => {
        if (value == null) return;
        try {
          const { pushSyncData } = await import("@/services/syncApi");
          await pushSyncData(key, JSON.parse(value));
        } catch {
          // skip keys that aren't JSON
        }
      }),
    );
    return;
  }

  await Promise.all(
    remoteKeys.map((key) => AsyncStorage.setItem(key, JSON.stringify(remote[key]))),
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const { refreshFromStorage } = useApp();

  useEffect(() => {
    (async () => {
      const { token, email: storedEmail } = await loadStoredAuth();
      if (token) {
        try {
          const me = await apiMe(token);
          setIsLoggedIn(true);
          setEmail(me.email);
        } catch {
          await clearAuth();
        }
      } else if (storedEmail) {
        setEmail(storedEmail);
      }
      setAuthLoading(false);
    })();
  }, []);

  const signup = useCallback(
    async (emailInput: string, password: string) => {
      setBusy(true);
      try {
        const result = await apiSignup(emailInput, password);
        await storeAuth(result.token, result.email);
        await hydrateFromAccount(result.token);
        await refreshFromStorage();
        setIsLoggedIn(true);
        setEmail(result.email);
      } finally {
        setBusy(false);
      }
    },
    [refreshFromStorage],
  );

  const login = useCallback(
    async (emailInput: string, password: string) => {
      setBusy(true);
      try {
        const result = await apiLogin(emailInput, password);
        await storeAuth(result.token, result.email);
        await hydrateFromAccount(result.token);
        await refreshFromStorage();
        setIsLoggedIn(true);
        setEmail(result.email);
      } finally {
        setBusy(false);
      }
    },
    [refreshFromStorage],
  );

  const logout = useCallback(async () => {
    // Local (guest) data is left exactly as-is on this device — logging out
    // never deletes anything, it just stops syncing to the account.
    await clearAuth();
    setIsLoggedIn(false);
  }, []);

  const forgotPassword = useCallback(async (emailInput: string) => {
    const result = await apiForgotPassword(emailInput);
    return result.message;
  }, []);

  return (
    <AuthContext.Provider
      value={{ isLoggedIn, email, authLoading, busy, signup, login, logout, forgotPassword }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
