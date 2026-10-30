import { Redirect, Tabs } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSession } from "../../lib/session";
import { useI18n } from "../../lib/i18n";
import { Busy, C } from "../../components/ui";
export default function Layout() {
  const { session, loading } = useSession();
  const { t } = useI18n();
  if (loading) return <Busy />;
  if (!session) return <Redirect href="/auth" />;
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: C.paper },
        headerTintColor: C.ink,
        tabBarActiveTintColor: C.clay,
        tabBarStyle: { backgroundColor: C.white },
        headerTitleStyle: { fontWeight: "800" },
      }}
    >
      <Tabs.Screen
        name="discover"
        options={{
          title: t("Descubrir"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="compass-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="groups"
        options={{
          title: t("Mis grupos"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: t("Mi cuenta"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-circle-outline" color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen name="group/[id]" options={{ href: null, title: "afin3" }} />
      <Tabs.Screen name="create" options={{ href: null, title: t("Crear grupo") }} />
      <Tabs.Screen name="invitation" options={{ href: null, title: t("Invitación") }} />
      <Tabs.Screen name="admin" options={{ href: null, title: t("Administración de afin3") }} />
    </Tabs>
  );
}
