import type { PropsWithChildren } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  RefreshControl,
} from "react-native";
import { useI18n } from "../lib/i18n";
export const C = {
  paper: "#fbf5e8",
  ink: "#342219",
  clay: "#cc5c37",
  sage: "#6b7f50",
  muted: "#786b60",
  line: "#d5c7af",
  white: "#fffaf2",
};
export const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.paper },
  content: { padding: 20, gap: 16, paddingBottom: 36 },
  card: {
    backgroundColor: C.white,
    borderWidth: 1.5,
    borderColor: C.ink,
    borderRadius: 22,
    padding: 18,
    gap: 10,
  },
  title: { fontSize: 30, fontWeight: "800", color: C.ink },
  h2: { fontSize: 21, fontWeight: "700", color: C.ink },
  text: { fontSize: 16, color: C.ink, lineHeight: 23 },
  muted: { fontSize: 14, color: C.muted, lineHeight: 21 },
  row: { flexDirection: "row", gap: 10, alignItems: "center", flexWrap: "wrap" },
  input: {
    backgroundColor: C.white,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 14,
    padding: 14,
    fontSize: 16,
    color: C.ink,
    minHeight: 50,
  },
  button: {
    minHeight: 46,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: C.clay,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { fontWeight: "700", fontSize: 15, color: "white" },
  small: { fontSize: 12, color: C.muted },
  error: { color: "#9e271d", fontSize: 14 },
  badge: { color: C.sage, fontWeight: "700", fontSize: 13 },
});
export function Page({
  children,
  refreshing,
  onRefresh,
}: PropsWithChildren<{ refreshing?: boolean; onRefresh?: () => void }>) {
  return (
    <KeyboardAvoidingView style={s.page} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.content}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={C.clay} />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
export function Card({ children }: PropsWithChildren) {
  return <View style={s.card}>{children}</View>;
}
export function Btn({
  label,
  onPress,
  disabled,
  secondary = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        secondary && { backgroundColor: "transparent", borderWidth: 1, borderColor: C.ink },
        (disabled || pressed) && { opacity: 0.5 },
      ]}
    >
      <Text style={[s.buttonText, secondary && { color: C.ink }]}>{label}</Text>
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.muted}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={C.muted}
        {...props}
        style={[s.input, props.style]}
      />
    </View>
  );
}
export function Busy() {
  return (
    <View style={{ padding: 30 }}>
      <ActivityIndicator size="large" color={C.clay} />
    </View>
  );
}
export function Failure({ retry }: { retry: () => void }) {
  const { t } = useI18n();
  return (
    <Card>
      <Text style={s.error}>{t("No se pudo cargar. Inténtalo de nuevo.")}</Text>
      <Btn label={t("Reintentar")} onPress={retry} />
    </Card>
  );
}
