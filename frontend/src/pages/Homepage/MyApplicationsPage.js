import React, { useCallback, useContext, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";

import i18n from "../../../i18n";
import ApplicationStatusBadge from "../../components/ApplicationStatusBadge";
import { LanguageContext } from "../../context/LanguageContext";
import { getMyApplications } from "../../service/ApplicationService";
import { applicationTypeLabel } from "../../utils/applications";
import { parseServerDate } from "../../utils/serverDate";

const PAGE_SIZE = 20;

const formatDate = (raw) => parseServerDate(raw)?.toLocaleDateString() ?? "";

/**
 * What the signed-in person has applied for and where each application stands.
 * Reloads on focus, so arriving from the form (or from an "application update"
 * push) always shows the current state.
 */
export default function MyApplicationsPage({ route }) {
  const focusId = route.params?.applicationId;
  const navigation = useNavigation();
  const { language } = useContext(LanguageContext);

  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    navigation.setOptions({
      title: i18n.t("myApplications"),
      headerBackTitle: i18n.t("back"),
    });
  }, [language, navigation]);

  const loadFirstPage = useCallback(async () => {
    try {
      const res = await getMyApplications(0, PAGE_SIZE, focusId);
      setApplications(res?.data || []);
      setPage(0);
      setHasMore(Boolean(res?.pagination?.hasMore));
      setLoadFailed(false);
    } catch (error) {
      console.error("Error fetching my applications:", error);
      setLoadFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [focusId]);

  useFocusEffect(
    useCallback(() => {
      loadFirstPage();
    }, [loadFirstPage])
  );

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const next = page + 1;
      const res = await getMyApplications(next, PAGE_SIZE, focusId);
      const items = res?.data || [];
      setApplications((prev) => [...prev, ...items.filter((item) => !prev.some((p) => p.id === item.id))]);
      setPage(next);
      setHasMore(Boolean(res?.pagination?.hasMore));
    } catch (error) {
      // Keep what is already listed; scrolling to the end again retries.
      console.error("Error fetching more applications:", error);
    } finally {
      setLoadingMore(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007bff" />
      </View>
    );
  }

  // A failed first load must not read as "you have no applications".
  if (loadFailed && applications.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.message}>{i18n.t("applicationsLoadFailed")}</Text>
        <TouchableOpacity
          style={styles.button}
          onPress={() => {
            setLoading(true);
            loadFirstPage();
          }}
        >
          <Text style={styles.buttonText}>{i18n.t("retry")}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={styles.listContent}
      data={applications}
      keyExtractor={(item) => String(item.id)}
      onEndReached={loadMore}
      onEndReachedThreshold={0.3}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            loadFirstPage();
          }}
        />
      }
      ListFooterComponent={
        loadingMore ? <ActivityIndicator style={{ marginVertical: 16 }} color="#888" /> : null
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <Text style={styles.message}>{i18n.t("noMyApplications")}</Text>
          <TouchableOpacity style={styles.button} onPress={() => navigation.navigate("FormApplication")}>
            <Text style={styles.buttonText}>{i18n.t("applyForm")}</Text>
          </TouchableOpacity>
        </View>
      }
      renderItem={({ item }) => (
        <View style={[styles.card, String(item.id) === focusId && styles.selected]}>
          <View style={styles.cardHeader}>
            <Text style={styles.type}>{applicationTypeLabel(item.applicationType)}</Text>
            <ApplicationStatusBadge status={item.status} />
          </View>
          <Text style={styles.meta}>
            {i18n.t("applicationSubmittedOn", { date: formatDate(item.submittedAt) })}
          </Text>
          {!!item.adminNote && (
            <View style={styles.reply}>
              <Text style={styles.replyLabel}>{i18n.t("applicationReply")}</Text>
              <Text style={styles.replyText}>{item.adminNote}</Text>
            </View>
          )}
          {!!item.remarks && <Text style={styles.remarks}>{item.remarks}</Text>}
          {!!item.updatedAt && (
            <Text style={styles.meta}>
              {i18n.t("applicationUpdatedOn", { date: formatDate(item.updatedAt) })}
            </Text>
          )}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, backgroundColor: "#f5f5f5" },
  listContent: { padding: 15, flexGrow: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: "#f5f5f5" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  message: { fontSize: 16, color: "gray", textAlign: "center" },
  button: { marginTop: 18, backgroundColor: "#007bff", paddingVertical: 11, paddingHorizontal: 26, borderRadius: 5 },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "bold" },
  selected: { borderColor: "#08756D", borderWidth: 2, backgroundColor: "#F2FCFA" },
  card: {
    padding: 15,
    backgroundColor: "#fff",
    borderRadius: 8,
    marginBottom: 10,
    borderColor: "#ddd",
    borderWidth: 1,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  type: { flex: 1, fontSize: 17, fontWeight: "bold", color: "#222" },
  meta: { fontSize: 13, color: "#667085", marginTop: 6 },
  remarks: { fontSize: 15, lineHeight: 22, color: "#333", marginTop: 8 },
  reply: { marginTop: 10, padding: 10, borderRadius: 6, backgroundColor: "#F2F6FB" },
  replyLabel: { fontSize: 13, fontWeight: "700", color: "#175CD3", marginBottom: 3 },
  replyText: { fontSize: 15, lineHeight: 22, color: "#222" },
});
