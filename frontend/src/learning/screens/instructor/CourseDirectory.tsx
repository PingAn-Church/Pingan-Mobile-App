import React, { useLayoutEffect, useState } from "react";
import { Text, View } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { PagedResult } from "@/services/authoringService";
import { Action, AdminCollection, Filters, Search, colors, ui, useAdminList, useSearchTerm } from "../../../pages/Others/AdminUI";
import i18n from "../../../../i18n";

type DirectoryProps<T> = {
  stats?: boolean;
  load: (options: { page: number; size: number; q: string; published?: boolean }) => Promise<PagedResult<T>>;
  renderCard: (course: T) => React.ReactElement;
};

export default function CourseDirectory<T>({ stats = false, load, renderCard }: DirectoryProps<T>) {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const [search, setSearch] = useState<string>(route.params?.search ?? "");
  const [filter, setFilter] = useState("all");
  const q = useSearchTerm(search);
  const title = i18n.t(stats ? "courseStats" : "courseManagement");
  useLayoutEffect(() => {
    navigation.setOptions({ headerTitle: title, headerBackTitle: i18n.t("back") });
  }, [navigation, title]);

  const list = useAdminList([stats ? "course-stats" : "courses", filter, q], async (page: number) => {
    const published = filter === "all" ? undefined : filter === "published";
    const { items, pagination } = await load({ page, size: 20, q, published });
    return { data: items, pagination };
  }, { allowInstructor: true });

  return (
    <AdminCollection list={list}
      empty={i18n.t(q || filter !== "all" ? "noMatches" : stats ? "noCoursesYet" : "noCoursesYetCreate")}
      toolbar={
        <>
          {!stats && (
            <View style={ui.between}>
              <Action label={i18n.t("courseStats")} icon="stats-chart-outline"
                onPress={() => navigation.navigate("CourseStats", { search })} />
              <Action label={i18n.t("newLabel")} icon="add" tone="primary"
                onPress={() => navigation.navigate("CourseEditor", { courseId: null })} />
            </View>
          )}
          <Search value={search} onChange={setSearch} placeholder={i18n.t("searchAdminCourses")} />
          <Filters value={filter} onChange={setFilter} options={["all", "published", "draft"].map((key) => ({
            key, label: i18n.t(key), count: key === filter ? list.total : null,
          }))} />
        </>
      }
      renderItem={({ item }) => renderCard(item)}
    />
  );
}

export function CourseTitle({ title, isPublished }: { title: string; isPublished: boolean }) {
  return (
    <View style={ui.between}>
      <Text style={ui.title}>{title}</Text>
      <Text style={[ui.meta, { fontWeight: "700", color: isPublished ? colors.teal : colors.amber }]}>
        {i18n.t(isPublished ? "published" : "draft")}
      </Text>
    </View>
  );
}
