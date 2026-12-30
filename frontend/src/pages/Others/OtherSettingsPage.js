import React, { useContext, useLayoutEffect } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons } from "@expo/vector-icons";
import { LanguageContext } from "../../context/LanguageContext";
import { UserContext } from "../../context/UserContext";
import { useAppPreferences } from "../../context/AppPreferencesContext";
import i18n from "../../../i18n";

function SettingRow({ icon, color, title, hint, children, divider }) {
  return (
    <View style={styles.row}>
      <View style={[styles.icon, { backgroundColor: color }]}>
        <MaterialIcons name={icon} size={21} color="white" />
      </View>
      <View style={[styles.content, divider && styles.divider]}>
        <View style={styles.labels}>
          <Text style={styles.title}>{i18n.t(title)}</Text>
          <Text style={styles.hint}>{i18n.t(hint)}</Text>
        </View>
        {children}
      </View>
    </View>
  );
}

function PreferenceRow({ name, ...props }) {
  const { preferences, setPreference, saving } = useAppPreferences();
  return (
    <SettingRow {...props}>
      <Switch
        accessibilityLabel={i18n.t(props.title)}
        accessibilityHint={i18n.t(props.hint)}
        disabled={!preferences || saving}
        value={!!preferences?.[name]}
        onValueChange={(enabled) => setPreference(name, enabled)}
        trackColor={{ true: "#187852", false: "#cbd4df" }}
      />
    </SettingRow>
  );
}

export default function OtherSettingsPage({ navigation }) {
  const { language } = useContext(LanguageContext);
  const { user } = useContext(UserContext);
  const insets = useSafeAreaInsets();
  useLayoutEffect(() => {
    navigation.setOptions({ title: i18n.t("otherSettings"), headerBackTitle: i18n.t("back") });
  }, [navigation, language]);

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 28 }]}>
      <Text style={styles.heading}>{i18n.t("Home")}</Text>
      <View style={styles.group}>
        <PreferenceRow name="showDailyVerse" title="verseOfTheDay" hint="dailyVerseHint"
          icon="menu-book" color="#a2732b" />
        <PreferenceRow name="autoPlayAnnouncements" title="autoPlayAnnouncements" hint="announcementPlaybackHint"
          icon="view-carousel" color="#3973bc" divider />
        {!!user && (
          <PreferenceRow name="showContinueLearning" title="continueLearning" hint="continueLearningHint"
            icon="school" color="#147963" divider />
        )}
      </View>
      {user?.verifiedUser && (
        <>
          <Text style={styles.heading}>{i18n.t("Chats")}</Text>
          <View style={styles.group}>
            <PreferenceRow name="autoPlayVoice" title="autoPlayVoice" hint="autoPlayVoiceHint"
              icon="graphic-eq" color="#7555ad" />
          </View>
        </>
      )}
      <Text style={styles.heading}>{i18n.t("thisDevice")}</Text>
      <Pressable
        onPress={() => navigation.navigate("StorageSettings")}
        accessibilityRole="button"
        accessibilityLabel={i18n.t("storage")}
        style={({ pressed }) => [styles.group, pressed && styles.pressed]}
      >
        <SettingRow title="storage" hint="manageStorage" icon="storage" color="#56677f">
          <MaterialIcons name="chevron-right" size={26} color="#718096" />
        </SettingRow>
      </Pressable>
      <Text style={styles.note}>{i18n.t(user ? "localAccountPreferences" : "localGuestPreferences")}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#f3f5f8" },
  container: { width: "100%", maxWidth: 680, alignSelf: "center", paddingHorizontal: 16 },
  heading: { color: "#49596e", fontWeight: "600", fontSize: 15, marginLeft: 6, marginTop: 24, marginBottom: 8 },
  group: { backgroundColor: "white", borderRadius: 16, paddingHorizontal: 15 },
  pressed: { backgroundColor: "#e7edf4" },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  icon: { width: 35, height: 35, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  content: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 16 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#dbe2ea" },
  labels: { flex: 1, gap: 4 },
  title: { color: "#182739", fontSize: 17, fontWeight: "600" },
  hint: { color: "#56677f", fontSize: 14, lineHeight: 20 },
  note: { color: "#56677f", fontSize: 13, lineHeight: 19, marginTop: 12, marginHorizontal: 6 },
});
