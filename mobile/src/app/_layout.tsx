import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider } from "../lib/session";
import { LanguageProvider } from "../lib/i18n";
import { C } from "../components/ui";
export default function Root() {
  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <SessionProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.paper } }}
          />
        </SessionProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}
