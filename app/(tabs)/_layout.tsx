import React from "react";
import { Tabs } from "expo-router";
import { StyleSheet } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { colors } from "../../theme";

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

/** A tab icon that is filled when its tab is selected and outlined otherwise. */
const tabIcon = (selected: IconName, idle: IconName) =>
  function TabIcon({ color, focused }: { color: unknown; focused: boolean }) {
    return <MaterialCommunityIcons name={focused ? selected : idle} size={26} color={color as string} />;
  };

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        // Each tab draws its own title, so the system header is off.
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Shifts", tabBarIcon: tabIcon('calendar-check', 'calendar-check-outline') }}
      />
      <Tabs.Screen
        name="timesheets"
        options={{ title: "Timesheets", tabBarIcon: tabIcon('clock', 'clock-outline') }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: "Profile", tabBarIcon: tabIcon('account-circle', 'account-circle-outline') }}
      />
    </Tabs>
  );
}
