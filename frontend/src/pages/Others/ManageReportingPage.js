import { Action, AdminCollection, Filters, ui, useAdminList } from "./AdminUI";
import React, { useContext, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { getReports, resolveReport } from "../../service/ReportService";
import { getConversationDownloadUrl } from "../../service/OSSService";
import VoicePlayer from "../../components/Chat/VoicePlayer";
import { confirmAction } from "../../utils/confirmAction";
import { showAlert } from "../../utils/showAlert";
import { formatUserName } from "../../utils/formatName";
import { LanguageContext } from "../../context/LanguageContext";
import i18n from "../../../i18n";
import { parseServerDate } from "../../utils/serverDate";
import RichText from "../../components/RichText";

const REPORT_PAGE_SIZE = 20;
const STATUS_PENDING = "PENDING";
const STATUS_RESOLVED = "RESOLVED";
const DEFAULT_REPORT_FILTER = "week";
const REPORT_FILTER_PRESETS = ["day", "week", "month", "all"];

const buildReportFilters = (preset = DEFAULT_REPORT_FILTER) => {
  const normalizedPreset = REPORT_FILTER_PRESETS.includes(preset) ? preset : DEFAULT_REPORT_FILTER;
  if (normalizedPreset === "all") {
    return { preset: normalizedPreset, from: "", to: "" };
  }

  const to = new Date();
  const from = new Date(to);
  if (normalizedPreset === "day") {
    from.setDate(to.getDate() - 1);
  } else if (normalizedPreset === "month") {
    from.setMonth(to.getMonth() - 1);
  } else {
    from.setDate(to.getDate() - 7);
  }

  return {
    preset: normalizedPreset,
    from: from.toISOString(),
    to: to.toISOString(),
  };
};

const reportFilterLabel = (preset) => {
  switch (preset) {
    case "day":
      return i18n.t("reportDateLastDay");
    case "month":
      return i18n.t("reportDateLastMonth");
    case "all":
      return i18n.t("reportDateAll");
    case "week":
    default:
      return i18n.t("reportDateLastWeek");
  }
};

// Voice messages store their payload as "objectUrl|durationSeconds".
const parseVoiceContent = (content) => {
  if (!content) return { audioUrl: "", duration: 0 };
  const [audioUrl, durationPart] = String(content).split("|");
  return {
    audioUrl: audioUrl || "",
    duration: Number.parseInt(durationPart, 10) || 0,
  };
};

// Backend timestamps arrive as epoch millis or an ISO-ish string; the shared
// parser handles every shape (and applies server-UTC to zone-less ones).
const formatDateTime = (value) => {
  if (!value) return "";
  const date = parseServerDate(value);
  return date ? date.toLocaleString() : String(value);
};

const typeIcon = (messageType) => {
  switch (String(messageType || "").toLowerCase()) {
    case "image":
      return "image-outline";
    case "voice":
      return "mic-outline";
    default:
      return "chatbubble-ellipses-outline";
  }
};

// Reports cover more than chat now; legacy rows have no contentType (= message).
const contentTypeIcon = (report) => {
  switch (String(report.contentType || "MESSAGE").toUpperCase()) {
    case "THREAD":
      return "reader-outline";
    case "THREAD_REPLY":
      return "return-down-forward-outline";
    case "COURSE_REVIEW":
      return "star-outline";
    default:
      return typeIcon(report.messageType);
  }
};

const contentTypeLabel = (report) => {
  switch (String(report.contentType || "MESSAGE").toUpperCase()) {
    case "THREAD":
      return i18n.t("reportTypeThread");
    case "THREAD_REPLY":
      return i18n.t("reportTypeReply");
    case "COURSE_REVIEW":
      return i18n.t("reportTypeReview");
    default:
      return i18n.t("reportTypeMessage");
  }
};

const resolutionLabel = (resolution) => {
  switch (resolution) {
    case "DEACTIVATE_USER":
      return i18n.t("resolutionDeactivated");
    case "DELETE_MESSAGE":
      return i18n.t("resolutionDeleted");
    case "NO_PROBLEM":
      return i18n.t("resolutionNoProblem");
    default:
      return resolution || "";
  }
};

/** Renders the reported message's content by type (text / image / voice). */
function ReportedContent({ report }) {
  const type = String(report.messageType || "").toLowerCase();
  const [imageUrl, setImageUrl] = useState(null);
  const [imageLoading, setImageLoading] = useState(type === "image");

  useEffect(() => {
    let cancelled = false;
    const resolveImage = async () => {
      if (type !== "image" || !report.messageContent) return;
      try {
        const fileName = String(report.messageContent).split("?")[0].split("/").pop();
        const url = await getConversationDownloadUrl(fileName, report.conversationId);
        if (!cancelled) setImageUrl(url);
      } finally {
        if (!cancelled) setImageLoading(false);
      }
    };
    resolveImage();
    return () => {
      cancelled = true;
    };
  }, [type, report.messageContent, report.conversationId]);

  if (type === "image") {
    if (imageLoading) return <ActivityIndicator style={styles.contentSpinner} />;
    if (!imageUrl) return <Text style={styles.contentUnavailable}>-</Text>;
    return <Image source={{ uri: imageUrl }} style={styles.contentImage} resizeMode="cover" />;
  }

  if (type === "voice") {
    const { audioUrl, duration } = parseVoiceContent(report.messageContent);
    return (
      <View style={styles.voiceWrap}>
        <VoicePlayer
          audioUrl={audioUrl}
          duration={duration}
          conversationId={report.conversationId}
        />
      </View>
    );
  }

  return <RichText style={styles.contentText}>{report.messageContent}</RichText>;
}

export default function ManageReportingPage() {
  const navigation = useNavigation();
  const { language } = useContext(LanguageContext);
  const [status, setStatus] = useState(STATUS_PENDING);
  const [preset, setPreset] = useState(DEFAULT_REPORT_FILTER);
  const [resolvingId, setResolvingId] = useState(null);
  const list = useAdminList(["reports", status, preset], (page) => {
    const { from, to } = buildReportFilters(preset);
    return getReports({ status, page, size: REPORT_PAGE_SIZE, from: from || undefined, to: to || undefined });
  });

  useEffect(() => {
    navigation.setOptions({
      headerTitle: i18n.t("manageReporting"),
      headerBackTitle: i18n.t("back"),
    });
  }, [language, navigation]);

  const handleResolve = async (report, action) => {
    if (resolvingId) return; // one action at a time

    if (action !== "NO_PROBLEM") {
      const confirmed = await confirmAction({
        title: action === "DEACTIVATE_USER" ? i18n.t("deactivateUser") : i18n.t("deleteMessage"),
        message:
          action === "DEACTIVATE_USER"
            ? i18n.t("confirmDeactivateUser")
            : i18n.t("confirmDeleteMessage"),
        confirmText: i18n.t("ok"),
        cancelText: i18n.t("cancel"),
        destructive: true,
      });
      if (!confirmed) return;
    }

    setResolvingId(report.id);
    try {
      await resolveReport(report.id, action);
      await list.refresh();
    } catch (error) {
      const serverMessage =
        typeof error?.response?.data === "string" ? error.response.data : null;
      showAlert(i18n.t("error"), serverMessage || i18n.t("reportActionFailed"), [
        { text: i18n.t("ok") },
      ]);
    } finally {
      setResolvingId(null);
    }
  };

  const renderReportCard = (item) => {
    const pending = item.status === STATUS_PENDING;
    const busy = resolvingId === item.id;

    return (
      <View style={[ui.card, pending ? styles.cardPending : styles.cardResolved]}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <Ionicons name={contentTypeIcon(item)} size={20} color="#4B5563" />
            <Text style={styles.senderName}>
              {i18n.t("messageSender")}: {formatUserName(item.senderNameParts, language) || item.senderName || "-"}
            </Text>
          </View>
          <Text style={[styles.statusChip, pending ? styles.statusPending : styles.statusResolved]}>
            {pending ? i18n.t("pendingReports") : i18n.t("resolvedReports")}
          </Text>
        </View>

        <Text style={styles.contentTypeText}>{contentTypeLabel(item)}</Text>

        <View style={styles.contentBox}>
          <ReportedContent report={item} />
        </View>

        <Text style={styles.metaText}>
          {i18n.t("reportedBy")}: {formatUserName(item.reporterNameParts, language) || item.reporterName || "-"} - {formatDateTime(item.reportedAt)}
        </Text>

        {pending ? (
          <View style={ui.row}>
            <Action tone="primary" icon="checkmark-circle-outline" label={i18n.t("noProblem")}
              onPress={() => handleResolve(item, "NO_PROBLEM")} disabled={!!resolvingId} />
            <Action tone="danger" icon="trash-outline" label={i18n.t("deleteMessage")}
              onPress={() => handleResolve(item, "DELETE_MESSAGE")} disabled={!!resolvingId} />
            <Action tone="danger" icon="person-remove-outline" label={i18n.t("deactivateUser")}
              onPress={() => handleResolve(item, "DEACTIVATE_USER")} disabled={!!resolvingId} />
          </View>
        ) : (
          <Text style={styles.resolutionText}>
            {resolutionLabel(item.resolution)} - {i18n.t("resolvedBy")}: {formatUserName(item.resolvedByNameParts, language) || item.resolvedByName || "-"} -{" "}
            {formatDateTime(item.resolvedAt)}
          </Text>
        )}

        {busy && <ActivityIndicator style={styles.busySpinner} />}
      </View>
    );
  };

  return (
    <AdminCollection list={list} empty={i18n.t("noReports")} renderItem={({ item }) => renderReportCard(item)}
      toolbar={
        <>
          <Filters value={status} onChange={setStatus}
            options={[STATUS_PENDING, STATUS_RESOLVED].map((key) => ({
              key, label: i18n.t(key === STATUS_PENDING ? "pendingReports" : "resolvedReports"),
              count: status === key ? list.total : null,
            }))} />
          <Text style={ui.meta}>{i18n.t("reportDateFilter")}</Text>
          <Filters value={preset} onChange={setPreset}
            options={REPORT_FILTER_PRESETS.map((key) => ({ key, label: reportFilterLabel(key) }))} />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  cardPending: { borderLeftWidth: 4, borderLeftColor: "#D97706" },
  cardResolved: { borderLeftWidth: 4, borderLeftColor: "#9CA3AF" },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  cardHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  senderName: { fontSize: 15, fontWeight: "600", color: "#111827", flexShrink: 1 },
  contentTypeText: { fontSize: 12, fontWeight: "700", color: "#6B7280", marginBottom: 6 },
  statusChip: {
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    overflow: "hidden",
  },
  statusPending: { backgroundColor: "#FEF3C7", color: "#92400E" },
  statusResolved: { backgroundColor: "#E5E7EB", color: "#374151" },
  contentBox: {
    backgroundColor: "#F9FAFB",
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  contentText: { fontSize: 15, color: "#111827", lineHeight: 21 },
  contentUnavailable: { fontSize: 15, color: "#9CA3AF" },
  contentImage: { width: "100%", height: 180, borderRadius: 8, backgroundColor: "#E5E7EB" },
  contentSpinner: { marginVertical: 20 },
  voiceWrap: { alignSelf: "stretch" },
  metaText: { fontSize: 13, color: "#6B7280", marginBottom: 10 },
  resolutionText: { fontSize: 13, color: "#374151", fontWeight: "500" },
  busySpinner: { marginTop: 8 },
});
