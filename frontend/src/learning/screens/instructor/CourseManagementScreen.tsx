import PersonName from "@/components/PersonName";
import React from "react";
import { Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { getAllCoursesAdmin } from "@/services/authoringService";
import { Action, ui } from "../../../pages/Others/AdminUI";
import CourseDirectory, { CourseTitle } from "./CourseDirectory";
import i18n from "../../../../i18n";

export default function CourseManagementScreen() {
  const navigation = useNavigation<any>();
  return (
    <CourseDirectory load={getAllCoursesAdmin} renderCard={(item) => (
      <View style={ui.card}>
        <CourseTitle title={item.title} isPublished={item.isPublished} />
        <Text style={ui.meta}>{item.categoryName} · <PersonName parts={item.instructorNameParts} fallback={item.instructorName} /></Text>
        <Text style={ui.meta}>{item.totalSections} {i18n.t("modules")} · {item.totalVideos} {i18n.t("videos")}</Text>
        <View style={ui.row}>
          <Action label={i18n.t("edit")} icon="create-outline" tone="primary"
            onPress={() => navigation.navigate("CourseEditor", { courseId: item.id })} />
          {item.isPublished && (
            <Action label={i18n.t("preview")} icon="eye-outline"
              onPress={() => navigation.navigate("LearningCourseDetail", { courseId: item.id })} />
          )}
          <Action label={i18n.t("courseStats")} icon="stats-chart-outline"
            onPress={() => navigation.navigate("CourseStats", { search: item.title })} />
        </View>
      </View>
    )} />
  );
}
