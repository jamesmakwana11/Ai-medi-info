import React from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import type { AppSettings } from "@/services/storage";

interface SettingRowProps {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  iconColor?: string;
}

function SettingRow({ icon, label, subtitle, right, onPress, iconColor }: SettingRowProps) {
  const colors = useColors();
  const Inner = (
    <View style={[styles.settingRow, { borderBottomColor: colors.border }]}>
      <View style={[styles.settingIcon, { backgroundColor: (iconColor ?? colors.primary) + "18" }]}>
        <Feather name={icon} size={16} color={iconColor ?? colors.primary} />
      </View>
      <View style={styles.settingContent}>
        <Text style={[styles.settingLabel, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>
          {label}
        </Text>
        {subtitle && (
          <Text style={[styles.settingSubtitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
            {subtitle}
          </Text>
        )}
      </View>
      {right}
    </View>
  );
  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
        {Inner}
      </TouchableOpacity>
    );
  }
  return Inner;
}

function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }) {
  const colors = useColors();
  return (
    <View style={styles.group}>
      <Text style={[styles.groupTitle, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
        {title}
      </Text>
      <View style={[styles.groupCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {children}
      </View>
    </View>
  );
}

type Lang = AppSettings["language"];

const LANG_CYCLE: Lang[] = ["en", "hi", "gu"];
const LANG_LABEL: Record<Lang, string> = { en: "English", hi: "हिंदी", gu: "ગુજરાતી" };
const LANG_CODE: Record<Lang, string> = { en: "EN", hi: "HI", gu: "GU" };

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { settings, updateSettings, favorites, history, clearHistory } = useApp();
  const { isLoggedIn, email, logout } = useAuth();

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const handleLogout = () => {
    Alert.alert("Log Out", "You can log back in anytime to sync your data again.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log Out",
        style: "destructive",
        onPress: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          logout();
        },
      },
    ]);
  };

  const handleClearHistory = () => {
    Alert.alert(
      "Clear History",
      "This will delete all your search history. This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear",
          style: "destructive",
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            clearHistory();
          },
        },
      ]
    );
  };

  const cycleLanguage = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const idx = LANG_CYCLE.indexOf(settings.language);
    const next = LANG_CYCLE[(idx + 1) % LANG_CYCLE.length];
    updateSettings({ language: next });
  };

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={{ height: topPad + 16 }} />

      {/* Header */}
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: colors.primary + "20" }]}>
          <Feather name="user" size={36} color={colors.primary} />
        </View>
        <Text style={[styles.userName, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
          {isLoggedIn && email ? email : "Guest User"}
        </Text>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={[styles.statNum, { color: colors.primary, fontFamily: "Inter_700Bold" }]}>
              {favorites.length}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              Saved
            </Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.stat}>
            <Text style={[styles.statNum, { color: colors.primary, fontFamily: "Inter_700Bold" }]}>
              {history.length}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              Searched
            </Text>
          </View>
        </View>
      </View>

      {/* Appearance */}
      <View style={styles.section}>
        <SettingsGroup title="ACCOUNT">
          {isLoggedIn ? (
            <>
              <SettingRow icon="mail" label={email ?? ""} subtitle="Logged in — your data syncs automatically" />
              <SettingRow
                icon="log-out"
                label="Log Out"
                iconColor={colors.destructive}
                onPress={handleLogout}
                right={<Feather name="chevron-right" size={16} color={colors.mutedForeground} />}
              />
            </>
          ) : (
            <>
              <SettingRow
                icon="log-in"
                label="Log In"
                subtitle="Sync your data across devices"
                onPress={() => router.push("/login")}
                right={<Feather name="chevron-right" size={16} color={colors.mutedForeground} />}
              />
              <SettingRow
                icon="user-plus"
                label="Create Account"
                subtitle="Currently using guest mode"
                onPress={() => router.push("/signup")}
                right={<Feather name="chevron-right" size={16} color={colors.mutedForeground} />}
              />
            </>
          )}
        </SettingsGroup>

        <SettingsGroup title="APPEARANCE">
          <SettingRow
            icon="moon"
            label="Dark Mode"
            subtitle="Switch to dark theme"
            right={
              <Switch
                value={settings.isDarkMode}
                onValueChange={(v) => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  updateSettings({ isDarkMode: v });
                }}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#fff"
              />
            }
          />
          <SettingRow
            icon="globe"
            label="Language"
            subtitle={LANG_LABEL[settings.language]}
            onPress={cycleLanguage}
            right={
              <View style={[styles.languageChip, { backgroundColor: colors.primary + "15" }]}>
                <Text style={[styles.languageChipText, { color: colors.primary, fontFamily: "Inter_600SemiBold" }]}>
                  {LANG_CODE[settings.language]}
                </Text>
              </View>
            }
          />
        </SettingsGroup>

        <SettingsGroup title="DATA">
          <SettingRow
            icon="clock"
            label="Search History"
            subtitle={`${history.length} searches`}
          />
          <SettingRow
            icon="trash-2"
            label="Clear History"
            subtitle="Remove all search history"
            iconColor={colors.destructive}
            onPress={handleClearHistory}
            right={<Feather name="chevron-right" size={16} color={colors.mutedForeground} />}
          />
        </SettingsGroup>

        <SettingsGroup title="ABOUT">
          <SettingRow
            icon="info"
            label="App Version"
            subtitle="1.0.0"
          />
          <SettingRow
            icon="shield"
            label="Medical Disclaimer"
            subtitle="This app provides educational information only"
          />
          <SettingRow
            icon="zap"
            label="Crocodile Health AI"
            subtitle="Advanced AI for health information"
            iconColor="#4F46E5"
          />
        </SettingsGroup>
      </View>

      <View style={[styles.disclaimer, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Feather name="alert-triangle" size={14} color="#F59E0B" />
        <Text style={[styles.disclaimerText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
          This app is for educational purposes only. Always consult a licensed healthcare professional before taking any medication.
        </Text>
      </View>

      <View style={{ height: Platform.OS === "web" ? 34 : insets.bottom + 80 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    alignItems: "center",
    paddingVertical: 20,
    paddingHorizontal: 20,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  userName: { fontSize: 22, marginBottom: 16 },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 24,
  },
  stat: { alignItems: "center" },
  statNum: { fontSize: 22 },
  statLabel: { fontSize: 12, marginTop: 2 },
  statDivider: { width: 1, height: 30 },
  section: { paddingHorizontal: 20 },
  group: { marginBottom: 20 },
  groupTitle: {
    fontSize: 11,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 8,
    marginLeft: 4,
  },
  groupCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderBottomWidth: 0.5,
  },
  settingIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  settingContent: { flex: 1 },
  settingLabel: { fontSize: 15 },
  settingSubtitle: { fontSize: 12, marginTop: 1 },
  languageChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  languageChipText: { fontSize: 13 },
  disclaimer: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginHorizontal: 20,
    marginTop: 8,
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
});
