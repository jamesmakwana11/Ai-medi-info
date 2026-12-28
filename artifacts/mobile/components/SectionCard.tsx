import React, { useState } from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ViewStyle,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

interface SectionCardProps {
  title: string;
  icon: keyof typeof Feather.glyphMap;
  iconColor?: string;
  children: React.ReactNode;
  style?: ViewStyle;
  collapsible?: boolean;
  defaultExpanded?: boolean;
}

export function SectionCard({
  title,
  icon,
  iconColor,
  children,
  style,
  collapsible = false,
  defaultExpanded = true,
}: SectionCardProps) {
  const colors = useColors();
  const [expanded, setExpanded] = useState(defaultExpanded);
  const tintColor = iconColor ?? colors.primary;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          shadowColor: colors.foreground,
        },
        style,
      ]}
    >
      <TouchableOpacity
        style={styles.header}
        onPress={collapsible ? () => setExpanded((v) => !v) : undefined}
        activeOpacity={collapsible ? 0.7 : 1}
      >
        <View style={[styles.iconBg, { backgroundColor: tintColor + "15" }]}>
          <Feather name={icon} size={16} color={tintColor} />
        </View>
        <Text
          style={[
            styles.title,
            { color: colors.foreground, fontFamily: "Inter_600SemiBold" },
          ]}
        >
          {title}
        </Text>
        {collapsible && (
          <Feather
            name={expanded ? "chevron-up" : "chevron-down"}
            size={16}
            color={colors.mutedForeground}
            style={styles.chevron}
          />
        )}
      </TouchableOpacity>

      {(!collapsible || expanded) && (
        <View style={styles.body}>{children}</View>
      )}
    </View>
  );
}

interface InfoRowProps {
  label: string;
  value: string;
  valueColor?: string;
}

export function InfoRow({ label, value, valueColor }: InfoRowProps) {
  const colors = useColors();
  if (!value || value === "Information not available") return null;
  return (
    <View style={styles.infoRow}>
      <Text
        style={[
          styles.label,
          { color: colors.mutedForeground, fontFamily: "Inter_500Medium" },
        ]}
      >
        {label}
      </Text>
      <Text
        style={[
          styles.value,
          {
            color: valueColor ?? colors.foreground,
            fontFamily: "Inter_400Regular",
          },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

interface BulletListProps {
  items: string[];
  color?: string;
}

export function BulletList({ items, color }: BulletListProps) {
  const colors = useColors();
  const validItems = items.filter(
    (i) => i && i !== "Information not available"
  );
  if (validItems.length === 0) return null;
  return (
    <View style={styles.bulletList}>
      {validItems.map((item, i) => (
        <View key={i} style={styles.bulletRow}>
          <View
            style={[
              styles.bullet,
              { backgroundColor: color ?? colors.primary },
            ]}
          />
          <Text
            style={[
              styles.bulletText,
              { color: colors.foreground, fontFamily: "Inter_400Regular" },
            ]}
          >
            {item}
          </Text>
        </View>
      ))}
    </View>
  );
}

interface BadgeProps {
  label: string;
  color?: string;
  bgColor?: string;
}

export function Badge({ label, color, bgColor }: BadgeProps) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: bgColor ?? colors.primary + "15" },
      ]}
    >
      <Text
        style={[
          styles.badgeText,
          { color: color ?? colors.primary, fontFamily: "Inter_500Medium" },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
    overflow: "hidden",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  iconBg: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  title: {
    fontSize: 15,
    flex: 1,
  },
  chevron: {
    marginLeft: 8,
  },
  body: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  infoRow: {
    marginBottom: 10,
  },
  label: {
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  value: {
    fontSize: 14,
    lineHeight: 20,
  },
  bulletList: {
    gap: 8,
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 6,
    flexShrink: 0,
  },
  bulletText: {
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    alignSelf: "flex-start",
  },
  badgeText: {
    fontSize: 12,
  },
});
