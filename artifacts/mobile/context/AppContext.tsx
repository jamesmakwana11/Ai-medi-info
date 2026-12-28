import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { MedicineInfo, HistoryItem } from "@/types/medicine";
import * as storage from "@/services/storage";
import type { AppSettings } from "@/services/storage";

interface AppContextValue {
  // Favorites
  favorites: string[];
  toggleFavorite: (name: string) => Promise<void>;
  isFavorited: (name: string) => boolean;

  // History
  history: HistoryItem[];
  addToHistory: (name: string) => Promise<void>;
  clearHistory: () => Promise<void>;

  // Recent medicines (cached full data)
  recentMedicines: MedicineInfo[];
  addRecentMedicine: (medicine: MedicineInfo) => Promise<void>;

  // Current medicine for detail navigation
  currentMedicine: MedicineInfo | null;
  setCurrentMedicine: (medicine: MedicineInfo | null) => void;

  // Settings
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;

  // Loading
  initialized: boolean;

  // Re-reads everything from local storage (used after account login pulls
  // synced data down into AsyncStorage, so in-memory state reflects it).
  refreshFromStorage: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites] = useState<string[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [recentMedicines, setRecentMedicines] = useState<MedicineInfo[]>([]);
  const [currentMedicine, setCurrentMedicine] = useState<MedicineInfo | null>(null);
  const [settings, setSettings] = useState<AppSettings>({
    isDarkMode: false,
    language: "en",
  });
  const [initialized, setInitialized] = useState(false);

  const refreshFromStorage = useCallback(async () => {
    const [favs, hist, recent, appSettings] = await Promise.all([
      storage.getFavorites(),
      storage.getHistory(),
      storage.getRecentMedicines(),
      storage.getSettings(),
    ]);
    setFavorites(favs);
    setHistory(hist);
    setRecentMedicines(recent);
    setSettings(appSettings);
  }, []);

  useEffect(() => {
    async function load() {
      await refreshFromStorage();
      setInitialized(true);
    }
    load();
  }, [refreshFromStorage]);

  const toggleFavorite = useCallback(async (name: string) => {
    const isFav = await storage.isFavorite(name);
    if (isFav) {
      const updated = await storage.removeFavorite(name);
      setFavorites(updated);
    } else {
      const updated = await storage.addFavorite(name);
      setFavorites(updated);
    }
  }, []);

  const isFavorited = useCallback(
    (name: string) => favorites.includes(name),
    [favorites]
  );

  const addToHistory = useCallback(async (name: string) => {
    const updated = await storage.addToHistory(name);
    setHistory(updated);
  }, []);

  const clearHistory = useCallback(async () => {
    await storage.clearHistory();
    setHistory([]);
  }, []);

  const addRecentMedicine = useCallback(async (medicine: MedicineInfo) => {
    await storage.addRecentMedicine(medicine);
    setRecentMedicines((prev) => {
      const filtered = prev.filter((m) => m.name !== medicine.name);
      return [medicine, ...filtered].slice(0, 10);
    });
  }, []);

  const updateSettings = useCallback(
    async (partial: Partial<AppSettings>) => {
      const updated = { ...settings, ...partial };
      setSettings(updated);
      await storage.saveSettings(updated);
    },
    [settings]
  );

  return (
    <AppContext.Provider
      value={{
        favorites,
        toggleFavorite,
        isFavorited,
        history,
        addToHistory,
        clearHistory,
        recentMedicines,
        addRecentMedicine,
        currentMedicine,
        setCurrentMedicine,
        settings,
        updateSettings,
        initialized,
        refreshFromStorage,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
