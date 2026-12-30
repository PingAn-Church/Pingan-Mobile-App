import { Action, AdminCollection, CollectionBar, Filters, colors, ui, useAdminList } from "./AdminUI";
import React, { useEffect, useContext, useState, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Switch,
  Animated,
  LayoutAnimation,
  Pressable,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import { localDayString, parseLocalDay, timeInputValue } from "../../utils/calendarDate";
import DateTimePicker from "@react-native-community/datetimepicker";
import {
  getAllEvents,
  createEvent,
  updateEvent,
  deleteEvent,
} from "../../service/EventService";
import { chatRequest } from "../../service/chatExtras";
import { confirmAction } from "../../utils/confirmAction";
import i18n from "../../../i18n";
import { LanguageContext } from "../../context/LanguageContext";
import { Platform, ActivityIndicator } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { showAlert } from "../../utils/showAlert";
import { formatRegisteredCount } from "../../utils/eventDisplay";

const formatWebTimeToAMPM = (timeString) => {
  if (!timeString) return "";

  const [hours, minutes] = timeString.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);

  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const convertToDateTime = (dateString, timeString) => {
  const date = dateString ? parseLocalDay(dateString) : new Date();
  const time = timeInputValue(timeString);
  if (!date || !time) return null;
  const [hours, minutes] = time.split(":").map(Number);
  date.setHours(hours, minutes, 0, 0);
  return date;
};

/**
 * A row of mutually exclusive options with a highlight that slides to the
 * chosen one. The highlight's width comes from the measured row, so it adapts
 * to screen width and font scaling.
 */
function SegmentedChoice({ options, value, onChange }) {
  const [width, setWidth] = useState(0);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));
  const position = useRef(new Animated.Value(selectedIndex)).current;

  useEffect(() => {
    Animated.spring(position, {
      toValue: selectedIndex,
      friction: 8,
      tension: 90,
      useNativeDriver: true,
    }).start();
  }, [selectedIndex, position]);

  const segmentWidth = width / options.length;

  return (
    <View style={styles.segmented} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 && (
        <Animated.View
          style={[
            styles.segmentHighlight,
            {
              width: segmentWidth - 4,
              transform: [
                {
                  translateX: position.interpolate({
                    inputRange: [0, Math.max(1, options.length - 1)],
                    outputRange: [2, 2 + segmentWidth * Math.max(1, options.length - 1)],
                  }),
                },
              ],
            },
          ]}
        />
      )}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            style={styles.segment}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
          >
            <Text style={[styles.segmentText, selected && styles.segmentTextSelected]} numberOfLines={2}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function ManageEventsPage() {
  const navigation = useNavigation();
  const { language } = useContext(LanguageContext);
  const [status, setStatus] = useState("upcoming");
  const list = useAdminList(["events", status], (page) =>
    getAllEvents({ status, page, size: 20, sort: status === "past" ? "startAt,desc" : "startAt,asc" }));

  useEffect(() => {
    navigation.setOptions({ title: i18n.t("manageEvents"), headerBackTitle: i18n.t("back") });
  }, [navigation, language]);

  const handleDelete = async (eventId) => {
    const confirmed = await confirmAction({
      title: i18n.t("delete"),
      message: i18n.t("areYouSure"),
      confirmText: i18n.t("delete"),
      cancelText: i18n.t("cancel"),
      destructive: true,
    });

    if (!confirmed) return;

    try {
      await deleteEvent(eventId);
      list.refresh();
    } catch (err) {
      showAlert(i18n.t("error"), i18n.t("somethingWentWrong"));
    }
  };

  return (
    <AdminCollection list={list} empty={i18n.t("noEvents")} toolbar={
      <>
        <CollectionBar label={i18n.t("createEvent")} count={list.total} onRefresh={list.refresh}
          onAdd={() => navigation.navigate("EventForm")} />
        <Filters options={["upcoming", "past"].map((key) => ({ key, label: i18n.t(key) }))}
          value={status} onChange={setStatus} />
      </>
    } renderItem={({ item }) => (
      <View style={ui.card}>
        <View style={ui.row}>
          <Ionicons name="calendar-outline" size={19} color={colors.teal} />
          <Text style={[ui.meta, { color: colors.teal, fontWeight: "700" }]}>{item.date}</Text>
          <Text style={ui.meta}>{item.startTime} – {item.endTime}</Text>
        </View>
        <Text style={ui.title}>{item.title}</Text>
        <View style={ui.row}>
          <Ionicons name="location-outline" size={17} color={colors.muted} />
          <Text style={ui.meta}>{item.location}</Text>
        </View>
        {item.registrationEnabled && <Text style={ui.meta}>{formatRegisteredCount(item)}</Text>}
        <View style={ui.row}>
          <Action style={{ flexGrow: 1, flexBasis: "45%" }} icon="open-outline" tone="primary" label={i18n.t("adminDetails")}
            onPress={() => navigation.navigate("Events Detail", { eventId: item.id })} />
          {status === "upcoming" && <Action style={{ flexGrow: 1, flexBasis: "45%" }} icon="pencil" label={i18n.t("edit")}
            onPress={() => navigation.navigate("EventForm", { event: item })} />}
          <Action style={{ flexGrow: 1, flexBasis: "45%" }} icon="copy-outline" label={i18n.t("duplicateEvent")}
            onPress={() => navigation.navigate("EventForm", { template: item })} />
          {status === "upcoming" && <Action style={{ flexGrow: 1, flexBasis: "45%" }} icon="trash-outline" tone="danger"
            label={i18n.t("delete")} onPress={() => handleDelete(item.id)} />}
        </View>
      </View>
    )} />
  );
}

export function EventFormPage() {
  const navigation = useNavigation();
  const route = useRoute();
  const editingEvent = route.params?.event || null;
  const source = route.params?.chatSource;
  const seed = editingEvent || route.params?.template || source;
  // The event form has a 255-character description limit. A chat message
  // can be much longer, so retain the full reference above the editable fields.
  const originalDescription = source?.description?.slice(0, 255) || "";
  const [extracting, setExtracting] = useState(false);
  const [extracted, setExtracted] = useState(false);

  const [eventData, setEventData] = useState({
    title: seed?.title || "",
    description: source ? originalDescription : seed?.description || "",
    date: editingEvent?.date || "",
    startTime: seed?.startTime || "",
    endTime: seed?.endTime || "",
    location: seed?.location || "",
  });

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const extractDraft = async () => {
    if (extracting || submitting || !source) return;
    const confirmed = await confirmAction({
      title: i18n.t("chatExtract"),
      message: i18n.t("chatExtractConsent"),
      confirmText: i18n.t("chatExtract"),
      cancelText: i18n.t("cancel"),
      destructive: false,
    });
    if (!confirmed) return;
    setExtracting(true);
    try {
      const { conversationId, conversationType, messageId, offsetMinutes } = source;
      const result = await chatRequest("event-draft", { conversationId, conversationType, messageId, offsetMinutes }, "post");
      setEventData(prev => {
        const next = { ...prev };
        for (const field of ["title", "date", "startTime", "endTime", "location", "description"]) {
          // Keep any edits the organizer made while waiting.
          if (prev[field] && (field !== "description" || prev[field] !== originalDescription)) continue;
          if (result[field]) next[field] = field.endsWith("Time")
            ? formatWebTimeToAMPM(result[field]) : result[field].slice(0, 255);
        }
        return next;
      });
      setExtracted(true);
    } catch {
      showAlert(i18n.t("chatExtract"), i18n.t("chatExtractFailed"));
    } finally {
      setExtracting(false);
    }
  };
  const dateInputRef = useRef(null);

  // Optional sign-up. Prefilled from the list item when editing (the summary
  // carries these three), defaults off for a new event.
  const [registrationEnabled, setRegistrationEnabled] = useState(
    !!seed?.registrationEnabled
  );
  const [registrationCapacity, setRegistrationCapacity] = useState(
    seed?.registrationCapacity ? String(seed.registrationCapacity) : ""
  );
  const [registrantVisibility, setRegistrantVisibility] = useState(
    seed?.registrantVisibility || "ADMINS"
  );

  const toggleRegistration = (value) => {
    LayoutAnimation.configureNext(LayoutAnimation.create(220, "easeInEaseOut", "opacity"));
    setRegistrationEnabled(value);
  };


  const handleDateChange = (event, selectedDate) => {
    if (event?.type === "dismissed" || !selectedDate) {
      setTimeout(() => {
        setShowDatePicker(false);
      }, 100);
      return;
    }

    setEventData((prevData) => ({
      ...prevData,
      date: localDayString(selectedDate),
    }));

    setTimeout(() => {
      setShowDatePicker(false);
    }, 100);
  };

  const handleTimeChange = (field, event, selectedTime) => {
    if (event?.type === "dismissed" || !selectedTime) {
      setTimeout(() => {
        field === "startTime"
          ? setShowStartTimePicker(false)
          : setShowEndTimePicker(false);
      }, 100);
      return;
    }

    const formattedTime = selectedTime.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });

    if (field === "endTime") {
      setValidatedEndTime(formattedTime);
    } else {
      setEventData((prevData) => ({
        ...prevData,
        [field]: formattedTime,
      }));
    }

    setTimeout(() => {
      field === "startTime"
        ? setShowStartTimePicker(false)
        : setShowEndTimePicker(false);
    }, 100);
  };

  const handleInputChange = (field, value) => {
    setEventData({ ...eventData, [field]: value });
  };


  // End time must be after start time. If a user picks an earlier (or equal) end
  // time, warn them and snap the end time to start + 15 minutes.
  const setValidatedEndTime = (formattedEndTime) => {
    const base = eventData.date || localDayString(new Date());
    const startDt = convertToDateTime(base, eventData.startTime);
    const endDt = convertToDateTime(base, formattedEndTime);

    if (startDt && endDt && endDt <= startDt) {
      const corrected = new Date(startDt.getTime() + 15 * 60 * 1000);
      const correctedStr = corrected.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
      showAlert(i18n.t("error"), i18n.t("endTimeBeforeStart"), [{ text: i18n.t("ok") }]);
      setEventData((prev) => ({ ...prev, endTime: correctedStr }));
      return;
    }
    setEventData((prev) => ({ ...prev, endTime: formattedEndTime }));
  };

  const handleSubmit = async () => {
    if (submitting || extracting) return;
    const { title, description, date, startTime, endTime, location } =
      eventData;


    if (!title) {
      showAlert(i18n.t("error"), i18n.t("titleRequired"), [{ text: i18n.t("ok") }]);
      return;
    }

    if (!description) {
      showAlert(i18n.t("error"), i18n.t("descriptionRequired"), [{ text: i18n.t("ok") }]);
      return;
    }

    if (!date) {
      showAlert(i18n.t("error"), i18n.t("dateRequired"), [{ text: i18n.t("ok") }]);
      return;
    }

    if (!startTime) {
      showAlert(i18n.t("error"), i18n.t("startTimeRequired"), [{ text: i18n.t("ok") }]);
      return;
    }

    if (!endTime) {
      showAlert(i18n.t("error"), i18n.t("endTimeRequired"), [{ text: i18n.t("ok") }]);
      return;
    }

    if (!location) {
      showAlert(i18n.t("error"), i18n.t("locationRequired"), [{ text: i18n.t("ok") }]);
      return;
    }

    if (description.length > 255) {
      showAlert(i18n.t("error"), i18n.t("descriptionLessThan255"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    const startDateTime = convertToDateTime(date, startTime);
    const endDateTime = convertToDateTime(date, endTime);

    if (!startDateTime || !endDateTime || endDateTime <= startDateTime) {
      showAlert(i18n.t("error"), i18n.t("endTimeCheck"), [
        { text: i18n.t("ok") },
      ]);
      return;
    }

    // Empty means unlimited, which the server takes as 0.
    const capacity = registrationCapacity ? parseInt(registrationCapacity, 10) : 0;
    if (registrationEnabled && (!Number.isFinite(capacity) || capacity < 0 || capacity > 100000)) {
      showAlert(i18n.t("error"), i18n.t("invalidCapacity"), [{ text: i18n.t("ok") }]);
      return;
    }
    const payload = {
      ...eventData,
      registrationEnabled,
      registrationCapacity: capacity,
      registrantVisibility,
    };

    setSubmitting(true);
    try {
      if (editingEvent) {
        await updateEvent(editingEvent.id, payload);
        showAlert(i18n.t("success"), i18n.t("updateEventSuccess"), [
          { text: i18n.t("ok") },
        ]);
      } else {
        await createEvent(payload);
        showAlert(i18n.t("success"), i18n.t("createEventSuccess"), [
          { text: i18n.t("ok") },
        ]);
      }
      navigation.goBack();
    } catch (error) {
      console.log("error: ", error);
      const messageKey = error?.response ? "saveEventFailed" : "networkError";
      showAlert(i18n.t("error"), i18n.t(messageKey), [{ text: i18n.t("ok") }]);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAwareScrollView
      style={styles.container}
      bottomOffset={20}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.header}>
        {editingEvent ? i18n.t("editEvent") : i18n.t("createEvent")}
      </Text>
      {source && (
        <View style={{ backgroundColor: "#E9F3FF", padding: 14, borderRadius: 14, marginBottom: 18, gap: 8 }}>
          <Text style={{ color: "#184D89", fontWeight: "700" }}>{i18n.t("chatReviewEvent")}</Text>
          <Text selectable style={{ color: "#334761" }}>{source.description}</Text>
          {source.description.length > 255 && !extracted && <Text style={{ color: "#8A410C" }}>{i18n.t("chatDescriptionLimit")}</Text>}
          {!extracted && <TouchableOpacity onPress={extractDraft} disabled={extracting || submitting}
            style={{ paddingVertical: 10, alignItems: "center", backgroundColor: "#155FBD", borderRadius: 12 }}>
            {extracting ? <ActivityIndicator color="white" /> :
              <Text style={{ fontWeight: "700", color: "white" }}>{i18n.t("chatExtract")}</Text>}
          </TouchableOpacity>}
        </View>
      )}

      <TextInput
        style={styles.input}
        placeholder={i18n.t("title")}
        value={eventData.title}
        onChangeText={(text) => handleInputChange("title", text)}
      />

      <TextInput
        style={[styles.input, { minHeight: 80 }]}
        multiline={true}
        numberOfLines={3}
        textAlignVertical="top"
        placeholder={i18n.t("description")}
        maxLength={255}
        value={eventData.description}
        onChangeText={(text) => handleInputChange("description", text)}
      />
      <Text style={{ marginBottom: 10 }}>
        {eventData.description.length}/255
      </Text>

      {/* --- DATE SECTION --- */}
      {Platform.OS === "web" ? (
        <>
          <TouchableOpacity
            style={styles.inputRow}
            onPress={() => dateInputRef.current?.showPicker?.() || dateInputRef.current?.click()}
          >
            <Text style={{ flexShrink: 1 }}>{eventData.date || i18n.t("selectDate")}</Text>
            <Ionicons name="calendar-outline" size={24} color="gray" />
          </TouchableOpacity>

          <input
            ref={dateInputRef}
            type="date"
            value={eventData.date}
            style={{ display: "none" }}
            onChange={(e) =>
              setEventData({ ...eventData, date: e.target.value })
            }
          />
        </>
      ) : (
        <>
          <TouchableOpacity
            style={styles.inputRow}
            onPress={() => setShowDatePicker(true)}
          >
            <Text style={{ flexShrink: 1 }}>{eventData.date || i18n.t("selectDate")}</Text>
            <Ionicons name="calendar-outline" size={24} color="gray" />
          </TouchableOpacity>

          {showDatePicker && (
            <DateTimePicker
              value={parseLocalDay(eventData.date) || new Date()}
              mode="date"
              display="default"
              onChange={handleDateChange}
            />
          )}
        </>
      )}
     
      <Text style={styles.fieldLabel}>{i18n.t("eventStartTime")}</Text>
      {Platform.OS === "web" ? (
        <input
          type="time"
          value={timeInputValue(eventData.startTime)}
          style={{
            padding: 12,
            borderRadius: 8,
            border: "1px solid #ccc",
            marginBottom: 10,
            fontSize: 16
          }}
          onChange={(e) =>
            setEventData({
              ...eventData,
              startTime: formatWebTimeToAMPM(e.target.value),
            })
          }
        />
      ) : (
        <>
          <TouchableOpacity
            style={styles.inputRow}
            onPress={() => setShowStartTimePicker(true)}
          >
            <Text style={{ flexShrink: 1 }}>{eventData.startTime || i18n.t("selectStartTime")}</Text>
            <Ionicons name="time-outline" size={24} color="gray" />
          </TouchableOpacity>

          {showStartTimePicker && (
            <DateTimePicker
              value={
                convertToDateTime(eventData.date, eventData.startTime) || new Date()
              }
              mode="time"
              is24Hour={false}
              display="default"
              onChange={(e, time) => handleTimeChange("startTime", e, time)}
            />
          )}
        </>
      )}
      <Text style={styles.fieldLabel}>{i18n.t("eventEndTime")}</Text>
      {Platform.OS === "web" ? (
        <input
          type="time"
          value={timeInputValue(eventData.endTime)}
          style={{
            padding: 12,
            borderRadius: 8,
            border: "1px solid #ccc",
            marginBottom: 10,
            fontSize: 16
          }}
          onChange={(e) => setValidatedEndTime(formatWebTimeToAMPM(e.target.value))}
        />
      ) : (
        <>
          <TouchableOpacity
            style={styles.inputRow}
            onPress={() => setShowEndTimePicker(true)}
          >
            <Text style={{ flexShrink: 1 }}>{eventData.endTime || i18n.t("selectEndTime")}</Text>
            <Ionicons name="time-outline" size={24} color="gray" />
          </TouchableOpacity>

          {showEndTimePicker && (
            <DateTimePicker
              value={
                convertToDateTime(eventData.date, eventData.endTime) || new Date()
              }
              mode="time"
              is24Hour={false}
              display="default"
              onChange={(e, time) => handleTimeChange("endTime", e, time)}
            />
          )}
        </>
      )}
      <TextInput
        style={styles.input}
        placeholder={i18n.t("location")}
        value={eventData.location}
        onChangeText={(text) => handleInputChange("location", text)}
      />

      {/* --- REGISTRATION --- */}
      <View style={styles.registrationCard}>
        <View style={styles.switchRow}>
          <View style={styles.switchText}>
            <Text style={styles.sectionTitle}>{i18n.t("enableRegistration")}</Text>
            <Text style={styles.sectionHint}>{i18n.t("enableRegistrationHint")}</Text>
          </View>
          <Switch value={registrationEnabled} onValueChange={toggleRegistration} />
        </View>

        {registrationEnabled && (
          <View style={styles.registrationFields}>
            <Text style={styles.fieldLabel}>{i18n.t("registrationCapacity")}</Text>
            <TextInput
              style={styles.input}
              keyboardType="number-pad"
              placeholder={i18n.t("unlimited")}
              value={registrationCapacity}
              onChangeText={(text) => setRegistrationCapacity(text.replace(/[^0-9]/g, ""))}
              maxLength={6}
            />

            <Text style={styles.fieldLabel}>{i18n.t("registrantVisibility")}</Text>
            <SegmentedChoice
              value={registrantVisibility}
              onChange={setRegistrantVisibility}
              options={[
                { value: "ADMINS", label: i18n.t("visibilityAdmins") },
                { value: "REGISTRANTS", label: i18n.t("visibilityRegistrants") },
                { value: "EVERYONE", label: i18n.t("visibilityEveryone") },
              ]}
            />
          </View>
        )}
      </View>

      <TouchableOpacity
        style={[styles.submitButton, submitting && { opacity: 0.6 }]}
        onPress={handleSubmit}
        disabled={submitting || extracting}
      >
        {submitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>
            {editingEvent ? i18n.t("updateEvent") : i18n.t("createEvent")}
          </Text>
        )}
      </TouchableOpacity>
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 15, backgroundColor: "#f5f5f5" },
  header: { fontSize: 22, fontWeight: "bold", marginBottom: 20 },
  input: {
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#ccc",
    padding: 10,
    marginBottom: 10,
    borderRadius: 5,
  },
  fieldLabel: { color: colors.ink, fontWeight: "600", marginBottom: 6 },
  inputRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    marginBottom: 10,
  },
  submitButton: {
    backgroundColor: "#007bff",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 30,
    marginBottom: 30,
  },
  registrationCard: {
    marginTop: 10,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ccc",
    backgroundColor: "#fff",
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  switchText: {
    flex: 1,
    paddingRight: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
  },
  sectionHint: {
    fontSize: 13,
    color: "#888",
    marginTop: 2,
  },
  registrationFields: {
    marginTop: 14,
  },
  fieldLabel: {
    fontSize: 14,
    color: "#555",
    marginBottom: 6,
  },
  segmented: {
    flexDirection: "row",
    backgroundColor: "#EEEEF0",
    borderRadius: 9,
    padding: 2,
    minHeight: 40,
  },
  segmentHighlight: {
    position: "absolute",
    top: 2,
    bottom: 2,
    left: 0,
    borderRadius: 7,
    backgroundColor: "#007bff",
  },
  segment: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  segmentText: {
    fontSize: 14,
    color: "#333",
    textAlign: "center",
  },
  segmentTextSelected: {
    color: "#fff",
    fontWeight: "600",
  },
  buttonText: {
    color: "white",
    fontSize: 18,
    fontWeight: "bold",
  },
});
