import React, { useContext, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, useWindowDimensions, Text, TextInput, TouchableOpacity, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useIsFocused } from "@react-navigation/native";
import { useInfiniteQuery } from "@tanstack/react-query";
import { UserContext } from "../../context/UserContext";
import i18n from "../../../i18n";

export const colors = {
  ink: "#162F46", muted: "#52697C", line: "#DFE7ED", paper: "#F3F6F9",
  teal: "#006B63", mint: "#DDF4ED", blue: "#245AAF", sky: "#E6EFFF",
  amber: "#965609", sand: "#FFF0D6", red: "#AC3541", rose: "#FCECEF",
};

export function AdminForm({ title, children }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAwareScrollView
      style={{ flex: 1, backgroundColor: colors.paper }}
      contentContainerStyle={{
        width: "100%", maxWidth: 700, alignSelf: "center", padding: 16,
        paddingBottom: insets.bottom + 24,
      }}
      keyboardShouldPersistTaps="handled"
      bottomOffset={88}
    >
      <View style={ui.card}>
        <Text accessibilityRole="header" style={ui.title}>{title}</Text>
        {children}
      </View>
    </KeyboardAwareScrollView>
  );
}

export function Action({ label, icon, onPress, tone = "normal", disabled = false, busy = false, style = undefined }) {
  const color = tone === "primary" ? "white" : tone === "danger" ? colors.red : colors.teal;
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled || busy}
      onPress={onPress}
      style={[ui.action, tone === "danger" && ui.danger, tone === "primary" && ui.primary, style, (disabled || busy) && ui.disabled]}
    >
      {busy ? <ActivityIndicator color={color} /> : icon && <Ionicons name={icon} size={17} color={color} />}
      <Text style={[ui.actionText, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

export function Filters({ options, value, onChange }) {
  const { width, fontScale } = useWindowDimensions();
  const paired = options.length === 4 && width < 560 * fontScale;
  return (
    <View style={ui.row}>
      {options.map(({ key, label, count }) => {
        const active = key === value;
        return (
          <TouchableOpacity
            key={key}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(key)}
            style={[ui.filter, paired && ui.pairedFilter, active && ui.active]}
          >
            <Text style={[ui.filterText, active && ui.white]}>{label}</Text>
            {count != null && <Text style={[ui.count, active && ui.white]}>{count}</Text>}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function Search({ value, onChange, placeholder }) {
  return (
    <View style={ui.search}>
      <Ionicons name="search-outline" size={20} color={colors.muted} />
      <TextInput
        style={ui.searchInput} placeholder={placeholder} accessibilityLabel={placeholder}
        placeholderTextColor={colors.muted} value={value} onChangeText={onChange}
        autoCapitalize="none" autoCorrect={false} returnKeyType="search"
      />
      {!!value && (
        <TouchableOpacity onPress={() => onChange("")} accessibilityRole="button"
          accessibilityLabel={i18n.t("clearSearch")} hitSlop={10}>
          <Ionicons name="close-circle" size={21} color={colors.muted} />
        </TouchableOpacity>
      )}
    </View>
  );
}

export function GroupHeader({ title, count, icon, collapsed, onPress, color = colors.teal }) {
  return (
    <TouchableOpacity style={ui.group} onPress={onPress} accessibilityRole="button"
      accessibilityState={{ expanded: !collapsed }}>
      <Ionicons name={icon} size={20} color={color} />
      <Text style={[ui.title, { flex: 1 }]}>{title}</Text>
      {count != null && <Text style={ui.count}>{count}</Text>}
      <Ionicons name={collapsed ? "chevron-down" : "chevron-up"} size={18} color={colors.muted} />
    </TouchableOpacity>
  );
}

export function ListStatus({ list, empty, more = false }) {
  if (list.isPending || list.isFetchingNextPage) return <ActivityIndicator color={colors.teal} style={ui.center} />;
  if (list.isError) return (
    <View style={ui.center}>
      <Text style={ui.meta}>{i18n.t("somethingWentWrong")}</Text>
      <Action icon="refresh" label={i18n.t("retry")} onPress={list.isFetchNextPageError ? list.more : list.refresh} />
    </View>
  );
  if (more && list.hasNextPage) return <Action label={i18n.t("loadMore")} icon="chevron-down" onPress={list.more} />;
  return list.items.length ? null : <Text style={[ui.meta, ui.center]}>{empty}</Text>;
}

export function useSearchTerm(search) {
  const [term, setTerm] = useState(search.trim());
  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);
  return term;
}

// Each filter has its own page sequence. A late response from a previous
// search cannot replace the results currently on screen.
export function useAdminList(key, load, { enabled = true, allowInstructor = false } = {}) {
  const { user } = useContext(UserContext);
  const focused = useIsFocused();
  const authorized = !!user?.admin || (allowInstructor && !!user?.instructor);
  const query = useInfiniteQuery({
    queryKey: ["admin", user?.id, ...key],
    enabled: authorized && focused && enabled,
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const result = await load(pageParam);
      if (result?.success === false || !Array.isArray(result?.data)) throw new Error("List unavailable");
      return result;
    },
    getNextPageParam: ({ pagination }, pages) =>
      pagination?.hasMore ? pagination.nextMarker ?? pages.length : undefined,
    staleTime: 0,
    gcTime: 0,
  });
  const items = React.useMemo(() => {
    const rows = query.data?.pages.flatMap((page) => page.data) || [];
    return [...new Map(rows.map((item) => [typeof item === "string" ? item.split("?")[0] : item.id, item])).values()];
  }, [query.data]);
  return {
    ...query, items, authorized,
    total: query.data?.pages[0]?.pagination?.totalCount,
    refresh: () => query.refetch(),
    more: () => {
      if (query.hasNextPage && !query.isFetching) query.fetchNextPage({ cancelRefetch: false });
    },
  };
}

export function AdminCollection({ list, toolbar, renderItem, empty, data = list.items, columns = undefined }) {
  const { width, fontScale } = useWindowDimensions();
  const count = columns || (width >= 760 && fontScale < 1.5 ? 2 : 1);
  if (!list.authorized) return <Text style={ui.center}>{i18n.t("notAuthorized")}</Text>;
  return (
    <FlatList
      key={count} numColumns={count} style={ui.screen} contentContainerStyle={ui.list}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      data={data} keyExtractor={(item) => String(item.id ?? item)}
      ListHeaderComponent={<View style={ui.toolbar}>{toolbar}</View>}
      renderItem={(props) => count === 1 ? renderItem(props) : (
        <View style={{ width: 100 / count + "%", paddingHorizontal: 4 }}>{renderItem(props)}</View>
      )}
      refreshing={list.isRefetching} onRefresh={list.refresh}
      onEndReached={list.isError ? undefined : list.more} onEndReachedThreshold={0.3}
      ListEmptyComponent={!data.length && list.items.length ? <Text style={[ui.meta, ui.center]}>{empty}</Text> : null}
      ListFooterComponent={<ListStatus list={list} empty={empty} more />}
    />
  );
}

export function CollectionBar({ label, onAdd, count, limit, limitLabel, onRefresh }) {
  const full = limit != null && count >= limit;
  return (
    <View style={ui.between}>
      <View style={ui.row}>
        {count != null && <Text style={ui.title}>{count}{limit ? " / " + limit : ""}</Text>}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={i18n.t("adminRefresh")}
          onPress={onRefresh} style={ui.refresh}>
          <Ionicons name="refresh-outline" size={20} color={colors.teal} />
        </TouchableOpacity>
      </View>
      <Action tone="primary" icon={full ? "checkmark-circle-outline" : "add"}
        label={full ? limitLabel : label} onPress={onAdd} disabled={full || (limit != null && count == null)} />
    </View>
  );
}

export const ui = StyleSheet.create({
  refresh: { padding: 11, borderRadius: 14, backgroundColor: "white" },
  screen: { flex: 1, backgroundColor: colors.paper },
  list: { padding: 16, paddingBottom: 64, width: "100%", maxWidth: 1080, alignSelf: "center" },
  toolbar: { gap: 12, marginBottom: 14 },
  formInput: {
    borderWidth: 1, borderColor: colors.line, color: colors.ink, borderRadius: 12,
    minHeight: 50, padding: 12, fontSize: 16, backgroundColor: colors.paper,
  },
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  between: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between", gap: 10 },
  card: { backgroundColor: "white", borderRadius: 18, borderWidth: 1, borderColor: colors.line, padding: 15, marginBottom: 12, gap: 12 },
  title: { color: colors.ink, fontSize: 17, fontWeight: "700", flexShrink: 1 },
  meta: { color: colors.muted, fontSize: 14, flexShrink: 1 },
  center: { alignItems: "center", gap: 12, textAlign: "center", padding: 22 },
  search: { borderRadius: 14, backgroundColor: "white", borderWidth: 1, borderColor: colors.line, paddingHorizontal: 14, gap: 10, alignItems: "center", flexDirection: "row" },
  searchInput: { flex: 1, minWidth: 0, color: colors.ink, fontSize: 16, minHeight: 48, paddingVertical: 9 },
  group: { backgroundColor: colors.paper, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 14, paddingHorizontal: 3 },
  filter: { maxWidth: "100%", flexDirection: "row", alignItems: "center", minHeight: 40, gap: 7, borderRadius: 20, paddingHorizontal: 13, paddingVertical: 8, backgroundColor: "white", borderWidth: 1, borderColor: colors.line },
  pairedFilter: { flexBasis: "46%", flexGrow: 1, justifyContent: "center", alignSelf: "stretch", paddingHorizontal: 8 },
  filterText: { fontSize: 14, color: colors.ink, fontWeight: "600", flexShrink: 1 },
  active: { backgroundColor: colors.ink, borderColor: colors.ink },
  white: { color: "white" },
  count: { color: colors.muted, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  action: { maxWidth: "100%", minHeight: 42, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12, backgroundColor: colors.mint },
  actionText: { fontWeight: "700", fontSize: 14, flexShrink: 1, textAlign: "center" },
  primary: { backgroundColor: colors.teal },
  danger: { backgroundColor: colors.rose },
  disabled: { opacity: 0.55 },
});
