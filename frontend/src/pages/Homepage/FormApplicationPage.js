import React, { useState, useContext, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  TextInput,
  StyleSheet,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  ActivityIndicator,
} from "react-native";
import { Picker } from "@react-native-picker/picker";
import { useNavigation, useRoute } from "@react-navigation/native";
import { createApplication } from "../../service/ApplicationService";
import i18n from "../../../i18n";
import { LanguageContext } from "../../context/LanguageContext";
import { showAlert } from "../../utils/showAlert";
import { APPLICATION_TYPES } from "../../utils/applications";

export default function FormApplicationPage() {
  const navigation = useNavigation();

  const [contact, setContact] = useState("");
  // The type's server name, not its label: the label changes with the language,
  // and the old "Venue Use" default matched no picker item at all in Chinese.
  // A screen that sends someone here for a particular purpose (the gift results
  // offering a serving sign-up) may pre-select the type and draft the remarks;
  // both stay editable. An unknown type falls back to the first option.
  const route = useRoute();
  const presetType = APPLICATION_TYPES.some((type) => type.value === route.params?.applicationType)
    ? route.params.applicationType
    : APPLICATION_TYPES[0].value;
  const [applicationType, setApplicationType] = useState(presetType);
  const [remarks, setRemarks] = useState(
    typeof route.params?.remarks === "string" ? route.params.remarks.slice(0, 255) : ""
  );
  const [submitting, setSubmitting] = useState(false);
  const { language } = useContext(LanguageContext);

  useEffect(() => {
    navigation.setOptions({
      headerBackTitle: i18n.t("back"),
    });
  }, [language]);

  const handleSubmit = async () => {
    if (submitting) return; // ignore repeat taps while submitting
    if (!contact || !applicationType || !remarks) {
      showAlert(i18n.t("error"), i18n.t("allFieldsRequired"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    if (remarks.length > 255) {
      showAlert(i18n.t("error"), i18n.t("remarksLessThan255"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^[0-9]{8,15}$/; // Modify range if needed

    if (!emailRegex.test(contact) && !phoneRegex.test(contact)) {
      showAlert(i18n.t("error"), i18n.t("validEmailOrNumber"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    const newApplication = {
      contact,
      applicationType,
      remarks,
    };

    setSubmitting(true);
    try {
      const response = await createApplication(newApplication);

      if (response) {
        showAlert(i18n.t("success"), i18n.t("applicationSuccess"), [
          { text: i18n.t("ok") },
        ]);
        // Land on the list, where the new application shows as pending, instead
        // of back on the home page with nothing to confirm it was received.
        navigation.replace("MyApplications");
      } else {
        showAlert(i18n.t("error"), i18n.t("applicationFailed"), [
          { text: i18n.t("ok") },
        ]);
      }
    } catch (error) {
      showAlert(i18n.t("error"), i18n.t("applicationFailed"), [
        { text: i18n.t("ok") },
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"} // iOS uses padding, Android uses height
      style={styles.container}
    >
        <ScrollView contentContainerStyle={styles.scrollContainer}>
          <View style={styles.headerRow}>
            <Text style={styles.header}>{i18n.t("formApplication")}</Text>
            <TouchableOpacity
              style={styles.historyLink}
              onPress={() => navigation.navigate("MyApplications")}
            >
              <Text style={styles.historyLinkText}>{`${i18n.t("myApplications")} →`}</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>{i18n.t("contact")}</Text>
          <TextInput
            placeholder={i18n.t("enterPhoneOrEmail")}
            value={contact}
            onChangeText={setContact}
            style={styles.input}
            keyboardType="email-address"
          />

          <Text style={styles.label}>{i18n.t("applicationType")}</Text>
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={applicationType}
              onValueChange={(itemValue) => setApplicationType(itemValue)}
              style={styles.picker}
              mode="dropdown"
            >
              {APPLICATION_TYPES.map((type) => (
                <Picker.Item key={type.value} label={i18n.t(type.labelKey)} value={type.value} />
              ))}
            </Picker>
          </View>

          <Text style={styles.label}>{i18n.t("remarks")}</Text>
          <TextInput
            placeholder={i18n.t("enterRemarks")}
            value={remarks}
            onChangeText={setRemarks}
            style={styles.remarksInput}
            multiline={true}
            numberOfLines={4}
            textAlignVertical="top"
          />
          <Text style={styles.label}>{remarks.length}/255</Text>

          <TouchableOpacity
            onPress={handleSubmit}
            style={[styles.button, submitting && { opacity: 0.6 }]}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>{i18n.t("submitApplication")}</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  scrollContainer: {
    padding: 20,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  header: {
    fontSize: 22,
    fontWeight: "bold",
  },
  // Padded so the tap target is finger-sized without pushing the heading around.
  historyLink: {
    paddingVertical: 8,
    paddingLeft: 12,
  },
  historyLinkText: {
    color: "#007bff",
    fontSize: 15,
    fontWeight: "600",
  },
  label: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 5,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 5,
    padding: 10,
    marginBottom: 15,
    backgroundColor: "#fff",
    fontSize: 16,
  },
  remarksInput: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 5,
    backgroundColor: "#fff",
    padding: 10,
    fontSize: 16,
    height: 120,
    textAlignVertical: "top",
    lineHeight: 24,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 5,
    backgroundColor: "#fff",
    marginBottom: 15,
    overflow: "hidden",
  },
  button: {
    backgroundColor: "#007bff",
    padding: 15,
    borderRadius: 5,
    alignItems: "center",
    marginTop: 20,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
});
