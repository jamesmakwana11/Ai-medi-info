import React, { useRef, useState } from "react";
import {
  ActivityIndicator, FlatList, KeyboardAvoidingView,
  Platform, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { apiChatAboutMedicine, type ChatMessage } from "@/services/api";

const QUICK_QUESTIONS = [
  "Is it safe during pregnancy?",
  "Can I take it with food?",
  "What if I miss a dose?",
  "Can children take this?",
  "Any alcohol interaction?",
  "How long until it works?",
];

export default function ChatScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { medicine } = useLocalSearchParams<{ medicine?: string }>();
  const medName = medicine ? decodeURIComponent(medicine) : "";

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [currentMed, setCurrentMed] = useState(medName);
  const listRef = useRef<FlatList>(null);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const sendMessage = async (question: string) => {
    if (!question.trim() || loading) return;
    const userMsg: ChatMessage = { role: "user", text: question.trim() };
    const historySnapshot = messages.slice(-20);
    const updated = [...messages, userMsg];
    setMessages(updated);
    setInput("");
    setLoading(true);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      const response = await apiChatAboutMedicine(currentMed.trim(), question.trim(), historySnapshot);
      const answer = typeof response?.answer === "string" ? response.answer.trim() : "";
      if (!answer) throw new Error("Crocodile AI returned an empty answer. Please try again.");
      setMessages([...updated, { role: "ai", text: answer }]);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) {
      setMessages([...updated, { role: "ai", text: e instanceof Error ? e.message : "Sorry, I could not answer that right now. Please try again." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={0}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 8, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>AI Medicine Chat</Text>
          {currentMed ? (
            <Text style={[styles.subtitle, { color: colors.primary, fontFamily: "Inter_500Medium" }]}>{currentMed}</Text>
          ) : null}
        </View>
        <View style={[styles.aiTag, { backgroundColor: colors.primary + "15" }]}>
          <Text style={[styles.aiTagText, { color: colors.primary, fontFamily: "Inter_600SemiBold" }]}>Crocodile AI</Text>
        </View>
      </View>

      {/* Messages */}
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(_, i) => String(i)}
        contentContainerStyle={styles.messages}
        ListEmptyComponent={
          <View style={styles.empty}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.primary + "15" }]}>
              <Feather name="message-circle" size={32} color={colors.primary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
              {currentMed ? `Ask anything about ${currentMed}` : "Ask Crocodile Health AI anything"}
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              Powered by Crocodile Health AI
            </Text>
            <View style={styles.quickGrid}>
                {QUICK_QUESTIONS.map((q, i) => (
                  <TouchableOpacity key={i} onPress={() => void sendMessage(q)}
                    style={[styles.quickChip, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                    <Text style={[styles.quickChipText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>{q}</Text>
                  </TouchableOpacity>
                ))}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={[
            styles.bubble,
            item.role === "user"
              ? [styles.userBubble, { backgroundColor: colors.primary }]
              : [styles.aiBubble, { backgroundColor: colors.card, borderColor: colors.border }],
          ]}>
            {item.role === "ai" && (
              <View style={[styles.aiAvatar, { backgroundColor: colors.primary + "20" }]}>
                <Feather name="cpu" size={12} color={colors.primary} />
              </View>
            )}
            <Text style={[
              styles.bubbleText,
              { color: item.role === "user" ? "#fff" : colors.foreground, fontFamily: "Inter_400Regular" },
            ]}>
              {item.text}
            </Text>
          </View>
        )}
      />

      {loading && (
        <View style={[styles.typingIndicator, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.typingText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
            Crocodile AI is thinking…
          </Text>
        </View>
      )}

      {/* Input */}
      <View style={[styles.inputRow, { backgroundColor: colors.background, borderTopColor: colors.border, paddingBottom: insets.bottom + 8 }]}>
        <TextInput
          style={[styles.textInput, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border, fontFamily: "Inter_400Regular" }]}
          placeholder={currentMed ? `Ask about ${currentMed}…` : "Ask anything…"}
          placeholderTextColor={colors.mutedForeground}
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => void sendMessage(input)}
          returnKeyType="send"
          editable={!loading}
          multiline
        />
        <TouchableOpacity
          onPress={() => void sendMessage(input)}
          disabled={!input.trim() || loading}
          style={[styles.sendBtn, { backgroundColor: input.trim() ? colors.primary : colors.muted }]}
        >
          <Feather name="send" size={18} color="#fff" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 0.5, gap: 12 },
  backBtn: { padding: 6 },
  title: { fontSize: 18 },
  subtitle: { fontSize: 13, marginTop: 1 },
  aiTag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  aiTagText: { fontSize: 12 },
  medSelector: { flexDirection: "row", gap: 10, padding: 14, borderBottomWidth: 0.5 },
  medInput: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 10, fontSize: 14 },
  setMedBtn: { paddingHorizontal: 16, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  messages: { padding: 16, gap: 12, flexGrow: 1 },
  empty: { alignItems: "center", paddingTop: 32, gap: 12 },
  emptyIcon: { width: 64, height: 64, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontSize: 16, textAlign: "center" },
  emptyDesc: { fontSize: 13 },
  quickGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8, justifyContent: "center" },
  quickChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  quickChipText: { fontSize: 13 },
  bubble: { maxWidth: "80%", borderRadius: 18, padding: 14, flexDirection: "row", gap: 8, alignItems: "flex-start" },
  userBubble: { alignSelf: "flex-end", borderBottomRightRadius: 4 },
  aiBubble: { alignSelf: "flex-start", borderBottomLeftRadius: 4, borderWidth: 1 },
  aiAvatar: { width: 20, height: 20, borderRadius: 6, alignItems: "center", justifyContent: "center", marginTop: 1 },
  bubbleText: { fontSize: 14, lineHeight: 21, flex: 1 },
  typingIndicator: { flexDirection: "row", alignItems: "center", gap: 8, marginHorizontal: 16, marginBottom: 8, padding: 12, borderRadius: 14, borderWidth: 1 },
  typingText: { fontSize: 13 },
  inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 10, paddingHorizontal: 16, paddingTop: 10, borderTopWidth: 0.5 },
  textInput: { flex: 1, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, maxHeight: 100 },
  sendBtn: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
});
