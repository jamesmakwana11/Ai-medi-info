import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useColors } from "@/hooks/useColors";

interface SkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: object;
}

export function Skeleton({ width = "100%", height = 16, borderRadius = 8, style }: SkeletonProps) {
  const colors = useColors();
  const opacity = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.3,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: colors.muted,
          opacity,
        },
        style,
      ]}
    />
  );
}

export function MedicineCardSkeleton() {
  const colors = useColors();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.row}>
        <Skeleton width={42} height={42} borderRadius={12} />
        <View style={[styles.content, { marginLeft: 12 }]}>
          <Skeleton width="60%" height={16} borderRadius={8} style={{ marginBottom: 8 }} />
          <Skeleton width="40%" height={13} borderRadius={6} />
        </View>
      </View>
      <View style={{ marginTop: 12, flexDirection: "row", gap: 6 }}>
        <Skeleton width={80} height={24} borderRadius={20} />
        <Skeleton width={80} height={24} borderRadius={20} />
        <Skeleton width={60} height={24} borderRadius={20} />
      </View>
    </View>
  );
}

export function MedicineDetailSkeleton() {
  return (
    <View style={{ padding: 20, gap: 16 }}>
      <Skeleton width="70%" height={28} borderRadius={10} />
      <Skeleton width="50%" height={18} borderRadius={8} />
      <Skeleton width="100%" height={80} borderRadius={12} />
      <Skeleton width="100%" height={120} borderRadius={12} />
      <Skeleton width="100%" height={100} borderRadius={12} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  content: {
    flex: 1,
  },
});
