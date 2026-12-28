import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

export function DisclaimerBanner({ text }: { text?: string }) {
  const colors = useColors();
  return (
    <View style={[styles.container, { backgroundColor: colors.warning + "18", borderColor: colors.warning + "40" }]}>
      <Feather name="alert-triangle" size={14} color={colors.warning} style={styles.icon} />
      <Text style={[styles.text, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
        {text ?? "For educational purposes only. Always consult a qualified healthcare professional before taking any medication."}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 20,
    gap: 8,
  },
  icon: {
    marginTop: 1,
    flexShrink: 0,
  },
  text: {
    fontSize: 12,
    lineHeight: 17,
    flex: 1,
  },
});
