import React from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import type { MedicineInfo } from "@/types/medicine";

interface MedicineCardProps {
  medicine: MedicineInfo;
  onPress: () => void;
  onFavorite?: () => void;
  isFavorite?: boolean;
  compact?: boolean;
}

export function MedicineCard({
  medicine,
  onPress,
  onFavorite,
  isFavorite = false,
  compact = false,
}: MedicineCardProps) {
  const colors = useColors();

  return (
    <TouchableOpacity
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          shadowColor: colors.foreground,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={styles.row}>
        <View style={[styles.iconBg, { backgroundColor: colors.primary + "20" }]}>
          <Feather name="activity" size={20} color={colors.primary} />
        </View>

        <View style={styles.content}>
          <Text
            style={[styles.name, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}
            numberOfLines={1}
          >
            {medicine.name}
          </Text>
          {medicine.generic_name && medicine.generic_name !== "Information not available" && (
            <Text
              style={[styles.generic, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}
              numberOfLines={1}
            >
              {medicine.generic_name}
            </Text>
          )}
          {!compact && medicine.summary && (
            <Text
              style={[styles.summary, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}
              numberOfLines={2}
            >
              {medicine.summary}
            </Text>
          )}
        </View>

        <View style={styles.actions}>
          {onFavorite && (
            <TouchableOpacity onPress={onFavorite} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Feather
                name={isFavorite ? "heart" : "heart"}
                size={18}
                color={isFavorite ? colors.destructive : colors.mutedForeground}
              />
            </TouchableOpacity>
          )}
          <Feather name="chevron-right" size={18} color={colors.mutedForeground} style={styles.chevron} />
        </View>
      </View>

      {!compact && medicine.uses && medicine.uses.length > 0 && (
        <View style={styles.tags}>
          {medicine.uses.slice(0, 3).map((use, i) => (
            <View key={i} style={[styles.tag, { backgroundColor: colors.primary + "15" }]}>
              <Text style={[styles.tagText, { color: colors.primary, fontFamily: "Inter_400Regular" }]} numberOfLines={1}>
                {use}
              </Text>
            </View>
          ))}
          {medicine.prescription_required && (
            <View style={[styles.tag, { backgroundColor: colors.accent + "20" }]}>
              <Text style={[styles.tagText, { color: colors.accent, fontFamily: "Inter_500Medium" }]}>Rx</Text>
            </View>
          )}
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  iconBg: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  content: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    marginBottom: 2,
  },
  generic: {
    fontSize: 13,
    marginBottom: 4,
  },
  summary: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: 8,
  },
  chevron: {
    marginLeft: 6,
  },
  tags: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 12,
    gap: 6,
  },
  tag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    maxWidth: 140,
  },
  tagText: {
    fontSize: 11,
  },
});
