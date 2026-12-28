import React, { useEffect, useState } from "react";
import {
  Alert, Modal, Platform, ScrollView, StyleSheet,
  Text, TextInput, TouchableOpacity, View,
} from "react-native";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import {
  getCabinet, addCabinetItem, removeCabinetItem,
  type CabinetItem,
} from "@/services/storage";

function expiryStatus(dateStr: string): "ok" | "soon" | "expired" {
  if (!dateStr) return "ok";
  const exp = new Date(dateStr).getTime();
  const now = Date.now();
  const days = (exp - now) / 86400000;
  if (days < 0) return "expired";
  if (days < 30) return "soon";
  return "ok";
}

const STATUS_COLOR = { ok: "#10B981", soon: "#F59E0B", expired: "#EF4444" };
const STATUS_LABEL = { ok: "Good", soon: "Expiring Soon", expired: "Expired" };

export default function CabinetScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<CabinetItem[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState("tablets");
  const [expiry, setExpiry] = useState("");
  const [notes, setNotes] = useState("");
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  useEffect(() => { getCabinet().then(setItems); }, []);

  const addItem = async () => {
    if (!name.trim()) { Alert.alert("Name required"); return; }
    const item: CabinetItem = {
      id: Date.now().toString(),
      name: name.trim(),
      quantity: parseFloat(qty) || 0,
      unit,
      expiryDate: expiry,
      notes: notes.trim(),
      addedAt: Date.now(),
    };
    const updated = await addCabinetItem(item);
    setItems(updated);
    setShowModal(false);
    setName(""); setQty(""); setExpiry(""); setNotes("");
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const deleteItem = (id: string) => {
    Alert.alert("Remove Medicine", "Remove this from your cabinet?", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: async () => {
        const updated = await removeCabinetItem(id);
        setItems(updated);
      }},
    ]);
  };

  const expiredCount = items.filter((i) => expiryStatus(i.expiryDate) === "expired").length;
  const soonCount = items.filter((i) => expiryStatus(i.expiryDate) === "soon").length;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 8, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Medicine Cabinet</Text>
        <TouchableOpacity onPress={() => setShowModal(true)} style={[styles.addBtn, { backgroundColor: colors.primary }]}>
          <Feather name="plus" size={18} color="#fff" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        {(expiredCount > 0 || soonCount > 0) && (
          <View style={[styles.alertCard, { backgroundColor: "#F59E0B15", borderColor: "#F59E0B40" }]}>
            <Feather name="alert-triangle" size={18} color="#F59E0B" />
            <Text style={[styles.alertText, { color: "#F59E0B", fontFamily: "Inter_500Medium" }]}>
              {expiredCount > 0 && `${expiredCount} expired`}
              {expiredCount > 0 && soonCount > 0 && " · "}
              {soonCount > 0 && `${soonCount} expiring soon`}
            </Text>
          </View>
        )}

        {items.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="package" size={48} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>Cabinet is empty</Text>
            <Text style={[styles.emptyDesc, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              Add medicines you have at home to track expiry and stock
            </Text>
            <TouchableOpacity onPress={() => setShowModal(true)} style={[styles.emptyBtn, { backgroundColor: colors.primary }]}>
              <Feather name="plus" size={16} color="#fff" />
              <Text style={[styles.emptyBtnText, { fontFamily: "Inter_600SemiBold" }]}>Add First Medicine</Text>
            </TouchableOpacity>
          </View>
        ) : (
          items.map((item) => {
            const status = expiryStatus(item.expiryDate);
            const statusColor = STATUS_COLOR[status];
            return (
              <View key={item.id} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.cardHeader}>
                  <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                  <Text style={[styles.medName, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <TouchableOpacity onPress={() => deleteItem(item.id)} style={styles.deleteBtn}>
                    <Feather name="trash-2" size={16} color={colors.mutedForeground} />
                  </TouchableOpacity>
                </View>
                <View style={styles.cardRow}>
                  {item.quantity > 0 && (
                    <View style={[styles.tag, { backgroundColor: colors.secondary }]}>
                      <Feather name="box" size={12} color={colors.mutedForeground} />
                      <Text style={[styles.tagText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                        {item.quantity} {item.unit}
                      </Text>
                    </View>
                  )}
                  {item.expiryDate && (
                    <View style={[styles.tag, { backgroundColor: statusColor + "18" }]}>
                      <Feather name="calendar" size={12} color={statusColor} />
                      <Text style={[styles.tagText, { color: statusColor, fontFamily: "Inter_500Medium" }]}>
                        {STATUS_LABEL[status]} · {item.expiryDate}
                      </Text>
                    </View>
                  )}
                </View>
                {item.notes ? (
                  <Text style={[styles.cardNotes, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                    {item.notes}
                  </Text>
                ) : null}
              </View>
            );
          })
        )}
        <View style={{ height: insets.bottom + 32 }} />
      </ScrollView>

      {/* Add Modal */}
      <Modal visible={showModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Add Medicine</Text>
            <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border, fontFamily: "Inter_400Regular" }]}
              placeholder="Medicine name *" placeholderTextColor={colors.mutedForeground}
              value={name} onChangeText={setName} />
            <View style={styles.row}>
              <TextInput style={[styles.input, { flex: 1, color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border, fontFamily: "Inter_400Regular" }]}
                placeholder="Quantity" placeholderTextColor={colors.mutedForeground}
                keyboardType="numeric" value={qty} onChangeText={setQty} />
              <View style={[styles.unitPicker, { borderColor: colors.border }]}>
                {["tablets", "ml", "strips", "capsules"].map((u) => (
                  <TouchableOpacity key={u} onPress={() => setUnit(u)}
                    style={[styles.unitBtn, unit === u && { backgroundColor: colors.primary }]}>
                    <Text style={[styles.unitText, { color: unit === u ? "#fff" : colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
                      {u}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border, fontFamily: "Inter_400Regular" }]}
              placeholder="Expiry date (YYYY-MM-DD)" placeholderTextColor={colors.mutedForeground}
              value={expiry} onChangeText={setExpiry} />
            <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border, fontFamily: "Inter_400Regular" }]}
              placeholder="Notes (optional)" placeholderTextColor={colors.mutedForeground}
              value={notes} onChangeText={setNotes} />
            <View style={styles.modalBtns}>
              <TouchableOpacity onPress={() => setShowModal(false)} style={[styles.cancelBtn, { borderColor: colors.border }]}>
                <Text style={[{ color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={addItem} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
                <Text style={[{ color: "#fff", fontFamily: "Inter_600SemiBold" }]}>Add</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 0.5, gap: 12 },
  backBtn: { padding: 6 },
  title: { flex: 1, fontSize: 20 },
  addBtn: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  body: { padding: 16 },
  alertCard: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 16 },
  alertText: { fontSize: 14 },
  empty: { alignItems: "center", paddingTop: 60, gap: 12 },
  emptyTitle: { fontSize: 18 },
  emptyDesc: { fontSize: 14, textAlign: "center", lineHeight: 20 },
  emptyBtn: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, marginTop: 8 },
  emptyBtnText: { color: "#fff", fontSize: 15 },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, marginBottom: 12 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 10 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  medName: { flex: 1, fontSize: 16 },
  deleteBtn: { padding: 4 },
  cardRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  tagText: { fontSize: 12 },
  cardNotes: { fontSize: 13, marginTop: 8 },
  modalOverlay: { flex: 1, backgroundColor: "#00000066", justifyContent: "flex-end" },
  modalCard: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 12 },
  modalTitle: { fontSize: 20, marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 15 },
  row: { gap: 10 },
  unitPicker: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  unitBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  unitText: { fontSize: 12 },
  modalBtns: { flexDirection: "row", gap: 12, marginTop: 4 },
  cancelBtn: { flex: 1, height: 48, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  saveBtn: { flex: 1, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
