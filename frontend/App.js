import 'react-native-reanimated';
import React, { useContext, useState, useEffect, useRef } from "react";
import { Text } from "react-native";
import { Platform } from "react-native";
import { NavigationContainer, useNavigationContainerRef } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import "text-encoding";
import { Ionicons } from "@expo/vector-icons";

// Import your Chat and Register screens
import WelcomePage from "./src/pages/Auth/WelcomePage";
import ChatPage from "./src/pages/Social/ChatPage"; // Assuming ChatPage is in another file
import RegisterPage from "./src/pages/Auth/RegisterPage"; // Assuming RegisterPage is in another file
import VerificationCodePage from "./src/pages/Auth/VerificationCodePage";
import LoginPage, { ForgotPasswordPage } from "./src/pages/Auth/LoginPage";
import ResetPasswordPage from "./src/pages/Auth/ResetPasswordPage";
import ProfilePage, {
  ManageApplicationsPage,
  ChangePasswordPage,
} from "./src/pages/Others/ProfilePage";
import HomePage, { VideosPage } from "./src/pages/Homepage/HomePage";
import FormApplicationPage from "./src/pages/Homepage/FormApplicationPage";
import MyApplicationsPage from "./src/pages/Homepage/MyApplicationsPage";
import GiftDiscoveryScreen from "./src/features/spiritualGifts/GiftDiscoveryScreen";
import GiftAssessmentScreen from "./src/features/spiritualGifts/GiftAssessmentScreen";
import GiftResultsScreen from "./src/features/spiritualGifts/GiftResultsScreen";
import CommunityPage from "./src/pages/Activity/CommunityPage";
import ThreadHomePage from "./src/pages/Social/ThreadHomePage";
import ThreadDetailPage from "./src/pages/Social/ThreadDetailPage";
import CreateThreadPage from "./src/pages/Social/CreateThreadPage";
import EditThreadPage from "./src/pages/Social/EditThreadPage";
import ChatHomePage from "./src/pages/Social/ChatHomePage";
import NewChatScreen from "./src/pages/Social/NewChatScreen";
import UserProfilePage from "./src/pages/Social/UserProfilePage";
import NewGroupScreen from "./src/pages/Social/NewGroupScreen";
import DetailedGroupChatPage from "./src/pages/Social/DetailedGroupChatPage";
import DetailedPrivateChatPage from "./src/pages/Social/DetailedPrivateChatPage";
import MyActivityPage from "./src/pages/Activity/MyActivityPage";
import ActivityDetailPage from "./src/pages/Activity/ActivityDetailPage";
import PollComposerPage from "./src/pages/Social/PollComposerPage";
import { UserProvider, UserContext } from "./src/context/UserContext";
import { ChatProvider, ChatContext } from "./src/context/ChatContext";
import { WebSocketProvider } from "./src/context/WebSocketProvider";
import ManageVideosPage, {
  AddVideoPage,
} from "./src/pages/Others/ManageVideosPage";
import ManagePicturesPage, {
  AddPicturePage,
} from "./src/pages/Others/ManagePicturesPage";
import ManageAnnouncementsPage, {
  AddAnnouncementPage,
  EditAnnouncementPage,
} from "./src/pages/Others/ManageAnnouncementsPage";
import ManageAdminsPage, {
  ManageUsersPage,
  ManageInstructorsPage,
} from "./src/pages/Others/ManageAdminsPage";
import ManageReportingPage from "./src/pages/Others/ManageReportingPage";
import ManageEventsPage, {
  EventFormPage,
} from "./src/pages/Others/ManageEventsPage";
import EditProfilePage from "./src/pages/Others/EditProfilePage";
import { AppPreferencesProvider } from "./src/context/AppPreferencesContext";
import OtherSettingsPage from "./src/pages/Others/OtherSettingsPage";
import StorageSettingsPage from "./src/pages/Others/StorageSettingsPage";
import { init as initMediaCache } from "./src/service/MediaCacheService";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { LanguageProvider } from "./src/context/LanguageContext";
import { LanguageContext } from "./src/context/LanguageContext";
import "./i18n";
import i18n from "./i18n";
import { NotificationProvider } from "./src/context/NotificationContext";
import { AppUpdateProvider } from "./src/context/AppUpdateContext";
import { AdminAlertProvider, useAdminAlerts } from "./src/context/AdminAlertContext";
import * as Notifications from "expo-notifications";
import { isConversationActive } from "./src/utils/activeConversation";

// E-learning module
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./src/learning/lib/queryClient";
import { AuthProvider } from "./src/learning/context/AuthContext";
import CoursesScreen from "./src/learning/screens/CoursesScreen";
import CourseDetailScreen from "./src/learning/screens/CourseDetailScreen";
import LearningVideoScreen from "./src/learning/screens/VideoScreen";
import LearningDocumentScreen from "./src/learning/screens/DocumentScreen";
import CourseManagementScreen from "./src/learning/screens/instructor/CourseManagementScreen";
import CourseEditorScreen from "./src/learning/screens/instructor/CourseEditorScreen";
import CourseStatsScreen from "./src/learning/screens/instructor/CourseStatsScreen";
import GradingScreen from "./src/learning/screens/instructor/GradingScreen";
import MyCoursesScreen from "./src/learning/screens/MyCoursesScreen";
import WishlistScreen from "./src/learning/screens/WishlistScreen";
import LeaveReviewScreen from "./src/learning/screens/LeaveReviewScreen";
import QuizScreen from "./src/learning/screens/QuizScreen";
import QuizResultsScreen from "./src/learning/screens/QuizResultsScreen";
import CertificatesScreen from "./src/learning/screens/CertificatesScreen";
import CertificateViewerScreen from "./src/learning/screens/CertificateViewerScreen";
import AchievementsScreen from "./src/learning/screens/AchievementsScreen";
import LearningGoalScreen from "./src/learning/screens/LearningGoalScreen";

import { useWindowDimensions, Dimensions, View, Animated, StyleSheet } from "react-native";
import * as Device from "expo-device";
import * as ScreenOrientation from "expo-screen-orientation";
import EntryScreen from "./src/components/EntryScreen";
import HeaderBackButton from "./src/components/HeaderBackButton";
import AppBadgeSync from "./src/components/AppBadgeSync";

// App is light-only (iOS/Android forced light). Pin the web document to a light
// color-scheme so the browser's dark mode doesn't auto-style native controls,
// scrollbars, or any unstyled element against our hardcoded light backgrounds.
if (Platform.OS === "web" && typeof document !== "undefined") {
  document.documentElement.style.colorScheme = "light";
}

// Foreground notification policy: chat pushes stay silent while that exact
// conversation is already on screen; anywhere else in the app they banner as
// usual. Pushes received while the app is backgrounded or closed are displayed
// by the OS directly and never reach this handler.
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const data = notification?.request?.content?.data ?? {};
    const suppress =
      (data.conversationType === "private" || data.conversationType === "group") &&
      isConversationActive(data.conversationId);
    return {
      shouldShowBanner: !suppress,
      shouldShowList: !suppress,
      shouldPlaySound: false,
      shouldSetBadge: false,
    };
  },
});

const Stack = createNativeStackNavigator();

const Tab = createBottomTabNavigator();

// Home tabs for every form factor: a left sidebar rail at landscape
// tablet/desktop widths, classic bottom tabs otherwise. One Tab.Navigator for
// both modes keeps Home/Events/Chats/Settings registered under the same
// navigator, so navigate("Chats") etc. always resolves and per-tab state
// survives rotation.
//
// The chat tab is registered as "Chats", not "Chat", because the root stack
// already owns a "Chat" screen (a single conversation) that half the app
// navigates to by name — two screens sharing a name would resolve by whichever
// navigator was nearest. Its visible label comes from i18n.t(route.name), so
// the "Chats" locale key holds the word the user actually reads.
function HomeTabsNavigator() {
  const { language } = useContext(LanguageContext); // to listen to language change
  const { user } = useContext(UserContext);
  const { totalUnread } = useContext(ChatContext);
  const { newMemberCount } = useAdminAlerts();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sidebar = width >= 768 && width > height;

  // react-navigation hides the badge entirely when this is undefined.
  const tabBadge = (count) =>
    count > 0 ? (count > 99 ? "99+" : count) : undefined;
  const unreadBadge = tabBadge(totalUnread);
  // Admin controls live under Settings, so that is where a waiting sign-up has
  // to surface — nothing else in the tab bar leads to the user list. Non-admins
  // never have a count, so this is undefined for them.
  const newMemberBadge = tabBadge(newMemberCount);

  return (
    <Tab.Navigator
      initialRouteName="Home"
      screenOptions={({ route }) => ({
        tabBarPosition: sidebar ? "left" : "bottom",
        tabBarVariant: sidebar ? "material" : "uikit",
        tabBarLabelPosition: sidebar ? "beside-icon" : "below-icon",
        tabBarAccessibilityLabel: i18n.t(route.name),
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;

          if (route.name === "Home") {
            iconName = focused ? "home" : "home-outline";
          } else if (route.name === "Events") {
            iconName = focused ? "calendar" : "calendar-outline";
          } else if (route.name === "Chats") {
            iconName = focused ? "chatbubble" : "chatbubble-outline";
          } else if (route.name === "Settings") {
            iconName = focused ? "settings" : "settings-outline";
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: "blue",
        tabBarInactiveTintColor: "gray",
        tabBarStyle: sidebar
          ? {
              backgroundColor: "#fff",
              borderRightWidth: 0.5,
              borderRightColor: "#ccc",
              minWidth: 200,
            }
          : {
              // Reserve the icon, a scaled line of text and the system inset separately.
              height: 48 + Math.ceil(20 * Math.max(1, fontScale)) + insets.bottom,
              paddingBottom: insets.bottom + 4,
              paddingTop: 4,
              backgroundColor: "#fff", // Consistent background
              borderTopWidth: 0.5,   // Optional: subtle separator
              borderTopColor: "#ccc",
            },

        tabBarLabel: ({ focused }) => (
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{
              fontSize: 14, // Adjust label font size
              fontWeight: focused ? "bold" : "normal", // Bold label for active tab
              color: focused ? "blue" : "gray", // Change color based on active/inactive state
            }}
          >
            {i18n.t(route.name)}
          </Text>
        ),
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomePage}
        options={{ headerTitle: i18n.t("Home") }}
      />
      {user && (
        <Tab.Screen
          name="Events"
          component={MyActivityPage}
          options={{ headerTitle: i18n.t("Events") }}
        />
      )}
      {/* Chat is hidden until the account is verified. The tab now renders the
          conversation list itself rather than a hub screen, so the tab bar stays
          on screen while browsing chats. */}
      {user?.verifiedUser && (
        <Tab.Screen
          name="Chats"
          component={ChatHomeRoute}
          options={{
            headerTitle: i18n.t("Chats"),
            tabBarBadge: unreadBadge,
            tabBarIcon: ({ focused, color, size }) => (
              <Ionicons
                name={focused ? "chatbubbles" : "chatbubbles-outline"}
                size={size}
                color={color}
              />
            ),
          }}
        />
      )}
      <Tab.Screen
        name="Settings"
        component={ProfilePage}
        options={{
          headerTitle: i18n.t("Settings"),
          tabBarBadge: newMemberBadge,
        }}
      />
    </Tab.Navigator>
  );
}

// Chat entry point. The two-pane ChatPage only renders its conversation
// sidebar at >=1024px, so narrower web windows (and native) get the
// ChatHomePage list — otherwise narrow web users would land on an empty
// pane with no way to pick or start a conversation.
function ChatHomeRoute(props) {
  const { width } = useWindowDimensions();
  const isWebDesktop = Platform.OS === "web" && width >= 1024;
  return isWebDesktop ? <ChatPage {...props} /> : <ChatHomePage {...props} />;
}

const linking = {
  prefixes: ["http://localhost:8081", "exp://"],
  config: {
    screens: {
      // /chats is the tab now, not a standalone stack screen, so the URL has to
      // resolve through HomeTabs — otherwise opening it directly would show a
      // conversation list with no tab bar under it.
      HomeTabs: { screens: { Chats: "chats", Settings: "settings" } },
      OtherSettings: "settings/other",
      StorageSettings: "settings/storage",
      Chat: "chats/:conversationId",
      DetailedPrivateChat: "private/:otherParticipantId",
      DetailedGroupChat: "group/:conversationId",
    },
  },
};

// Backing out of a chat screen with nothing behind it (a deep link, a web
// refresh) has to land on the Chat tab specifically; plain "HomeTabs" would
// drop the user on Home.
const CHAT_LIST_ROUTE = { name: "HomeTabs", params: { screen: "Chats" } };


// Minimum time the branded entry overlay stays up so the ~1.6s dove animation
// (plus its wordmark fade) plays through, even when the session check resolves
// almost instantly (e.g. web with no stored token). Tune to taste.
const MIN_SPLASH_MS = 2000;
// Cross-fade duration when the entry overlay dissolves into the app.
const ENTRY_FADE_MS = 450;

// App-level entry overlay. The live navigator renders underneath from the very
// first frame; the branded EntryScreen is held on top until the session check
// is done AND the minimum splash time has elapsed, then cross-fades out to
// reveal whatever the app settled on (welcome screen or dashboard). Because it
// sits above the navigator, the dissolve is seamless on both native and web and
// survives the redirect to HomeTabs.
function EntryGate({ children }) {
  const { loading } = useContext(UserContext);
  const [minElapsed, setMinElapsed] = useState(false);
  const [overlayMounted, setOverlayMounted] = useState(true);
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const timer = setTimeout(() => setMinElapsed(true), MIN_SPLASH_MS);
    return () => clearTimeout(timer);
  }, []);

  // Ready once the session is resolved and the splash has had its moment. A
  // slow session check (slow network) extends the overlay past the floor.
  const ready = !loading && minElapsed;

  useEffect(() => {
    if (!ready) return;
    const anim = Animated.timing(opacity, {
      toValue: 0,
      duration: ENTRY_FADE_MS,
      useNativeDriver: Platform.OS !== "web",
    });
    anim.start(({ finished }) => {
      if (finished) setOverlayMounted(false);
    });
    return () => anim.stop();
  }, [ready, opacity]);

  return (
    <View style={{ flex: 1 }}>
      {children}
      {overlayMounted && (
        <Animated.View
          style={[StyleSheet.absoluteFill, { opacity }]}
          pointerEvents={ready ? "none" : "auto"}
        >
          <EntryScreen />
        </Animated.View>
      )}
    </View>
  );
}

// Routes reachable without a session (the auth flow). Everything else requires login.
const PUBLIC_ROUTES = new Set([
  "Welcome",
  "Login",
  "Register",
  "VerificationCode",
  "ForgotPassword",
  "ResetPassword",
]);

const GUEST_ROUTES = new Set([
  ...PUBLIC_ROUTES,
  "HomeTabs",
  "Home",
  "Settings",
  "Learning",
  "LearningCourseDetail",
  "LearningVideo",
  "LearningDocument",
  "VideosPage",
  "OtherSettings",
  "StorageSettings",
  "GiftDiscovery",
  "GiftAssessment",
  "GiftResults",
]);

const ROOT_BACK_FALLBACKS = {
  Login: "Welcome",
  Register: "Welcome",
  VerificationCode: "Register",
  ForgotPassword: "Login",
  ResetPassword: "ForgotPassword",
  ThreadHomePage: CHAT_LIST_ROUTE,
  ThreadDetail: "ThreadHomePage",
  CreateThread: "ThreadHomePage",
  EditThread: "ThreadHomePage",
  Chat: CHAT_LIST_ROUTE,
  NewChat: CHAT_LIST_ROUTE,
  NewGroup: CHAT_LIST_ROUTE,
  UserProfile: CHAT_LIST_ROUTE,
  DetailedPrivateChat: CHAT_LIST_ROUTE,
  DetailedGroupChat: CHAT_LIST_ROUTE,
  FormApplication: "HomeTabs",
  MyApplications: "HomeTabs",
  GiftDiscovery: "HomeTabs",
  GiftAssessment: "GiftDiscovery",
  GiftResults: "HomeTabs",
  ManageApplications: "HomeTabs",
  ManageEvents: "HomeTabs",
  EventForm: "ManageEvents",
  "Events Detail": "HomeTabs",
  ManageVideos: "HomeTabs",
  AddVideo: "ManageVideos",
  VideosPage: "HomeTabs",
  ManagePictures: "HomeTabs",
  AddPicture: "ManagePictures",
  ManageAnnouncements: "HomeTabs",
  AddAnnouncement: "ManageAnnouncements",
  EditAnnouncement: "ManageAnnouncements",
  ManageAdmins: "HomeTabs",
  ManageUsers: "HomeTabs",
  ManageInstructors: "HomeTabs",
  ManageReporting: "HomeTabs",
  ChangePassword: "HomeTabs",
  EditProfile: "HomeTabs",
  OtherSettings: { name: "HomeTabs", params: { screen: "Settings" } },
  StorageSettings: "OtherSettings",
  Learning: "HomeTabs",
  LearningCourseDetail: "Learning",
  LearningVideo: "Learning",
  LearningDocument: "Learning",
  CourseManagement: "HomeTabs",
  CourseEditor: "CourseManagement",
  CourseStats: "CourseManagement",
  QuizGrading: "CourseManagement",
  MyCourses: "Learning",
  Wishlist: "Learning",
  LeaveReview: "Learning",
  QuizScreen: "Learning",
  QuizResults: "Learning",
  Certificates: "Learning",
  CertificateViewer: "Certificates",
  Achievements: "Learning",
  LearningGoal: "Learning",
};

const rootStackScreenOptions = ({ navigation, route }) => {
  const fallbackRoute = ROOT_BACK_FALLBACKS[route.name];
  if (!fallbackRoute) return {};

  return {
    headerLeft: ({ tintColor }) => (
      <HeaderBackButton
        navigation={navigation}
        fallbackRoute={fallbackRoute}
        tintColor={tintColor}
      />
    ),
  };
};

// Global auth boundary: once the session is resolved, any time there's no logged-in
// user and the active route isn't public, send the user back to Welcome. This covers
// every screen (not just the homepage) — important on web where routes are URL-reachable.
function AuthGuard({ navigationRef }) {
  const { user, isGuest, loading } = useContext(UserContext);

  useEffect(() => {
    if (loading) return; // wait until the session check settles (handled by EntryGate)

    const enforce = () => {
      if (!navigationRef.isReady()) return;
      const route = navigationRef.getCurrentRoute();
      if (!route) return;
      if (user) return;
      if (isGuest && !GUEST_ROUTES.has(route.name)) {
        navigationRef.reset({ index: 0, routes: [{ name: "Login" }] });
        return;
      }
      if (!isGuest && !PUBLIC_ROUTES.has(route.name)) {
        navigationRef.reset({ index: 0, routes: [{ name: "Welcome" }] });
      }
    };

    enforce(); // run immediately (covers logout/expiry and the current route)
    const unsubscribe = navigationRef.addListener("state", enforce); // and on every navigation
    return unsubscribe;
  }, [user, isGuest, loading, navigationRef]);

  return null;
}

function SessionQueryBoundary() {
  const { user, isGuest, loading } = useContext(UserContext);
  const previousIdentity = useRef(null);

  useEffect(() => {
    if (loading) return;
    const identity = user?.id != null
      ? `user:${user.id}`
      : isGuest
        ? "guest"
        : "anonymous";
    if (previousIdentity.current && previousIdentity.current !== identity) {
      queryClient.clear();
    }
    previousIdentity.current = identity;
  }, [user?.id, isGuest, loading]);

  return null;
}

// Main App Navigator for stack and bottom tabs
export default function App() {
  const navigationRef = useNavigationContainerRef();

  // Warm the media cache at startup: reconcile the on-disk files and enforce the
  // user's size budget (LRU eviction) before any chat media is requested.
  useEffect(() => {
    initMediaCache();
  }, []);

  // Phones stay portrait (matching the iPhone Info.plist lock); tablets rotate
  // freely for the landscape sidebar layout. The Android manifest deliberately
  // has no orientation lock, so this runtime lock is what pins Android phones.
  useEffect(() => {
    if (Platform.OS === "web") return;
    (async () => {
      try {
        const type = await Device.getDeviceTypeAsync();
        const { width, height } = Dimensions.get("window");
        const isTablet =
          type === Device.DeviceType.TABLET ||
          (type === Device.DeviceType.UNKNOWN && Math.min(width, height) >= 600);
        if (!isTablet) {
          await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
        }
      } catch (error) {
        // Older dev clients lack the native module; skip rather than crash.
        console.warn("Orientation lock unavailable:", error?.message);
      }
    })();
  }, []);

  return (
    <KeyboardProvider>
    <NavigationContainer
      ref={navigationRef}
      linking={Platform.OS === "web" ? linking : undefined}
    >
      <QueryClientProvider client={queryClient}>
      <UserProvider>
        <AuthProvider>
        <NotificationProvider navigationRef={navigationRef}>
          <LanguageProvider>
            <AppPreferencesProvider>
            <AppUpdateProvider>
            <AdminAlertProvider>
            <ChatProvider>
              <WebSocketProvider>
                <EntryGate>
                <SessionQueryBoundary />
                <AppBadgeSync />
                <AuthGuard navigationRef={navigationRef} />
                <Stack.Navigator initialRouteName="Welcome" screenOptions={rootStackScreenOptions}>
                  <Stack.Screen
                    name="Welcome"
                    component={WelcomePage}
                    options={{
                      headerShown: false, // Show header
                    }}
                  />
                  <Stack.Screen
                    name="ThreadHomePage"
                    component={ThreadHomePage}
                  />
                  <Stack.Screen
                    name="ThreadDetail"
                    component={ThreadDetailPage}
                  />
                  <Stack.Screen
                    name="CreateThread"
                    component={CreateThreadPage}
                  />
                  <Stack.Screen name="EditThread" component={EditThreadPage} />
                  {/* No standalone ChatHome screen: the conversation list is the
                      Chats tab, so there is exactly one of it and the tab bar is
                      always underneath. */}
                  <Stack.Screen
                    name="Chat"
                    component={ChatPage}
                  />
                  <Stack.Screen name="PollComposer" component={PollComposerPage} />
                  <Stack.Screen name="NewChat" component={NewChatScreen} />
                  <Stack.Screen
                    name="UserProfile"
                    component={UserProfilePage}
                    options={() => ({ title: i18n.t("profile") })}
                  />
                  <Stack.Screen name="NewGroup" component={NewGroupScreen} />
                  <Stack.Screen
                    name="DetailedPrivateChat"
                    component={DetailedPrivateChatPage}
                  />
                  <Stack.Screen
                    name="DetailedGroupChat"
                    component={DetailedGroupChatPage}
                  />
                  <Stack.Screen name="Register" component={RegisterPage} />
                  <Stack.Screen name="VerificationCode" component={VerificationCodePage} />
                  <Stack.Screen name="Login" component={LoginPage} />
                  <Stack.Screen
                    name="FormApplication"
                    component={FormApplicationPage}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen name="MyApplications" component={MyApplicationsPage} />
                  <Stack.Screen name="GiftDiscovery" component={GiftDiscoveryScreen} />
                  <Stack.Screen name="GiftAssessment" component={GiftAssessmentScreen} />
                  <Stack.Screen name="GiftResults" component={GiftResultsScreen} />
                  <Stack.Screen
                    name="ManageApplications"
                    component={ManageApplicationsPage}
                  />
                  <Stack.Screen
                    name="ManageEvents"
                    component={ManageEventsPage}
                  />
                  <Stack.Screen
                    name="EventForm"
                    component={EventFormPage}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="Events Detail"
                    component={ActivityDetailPage}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="ManageVideos"
                    component={ManageVideosPage}
                  />
                  <Stack.Screen
                    name="AddVideo"
                    component={AddVideoPage}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen name="VideosPage" component={VideosPage} />
                  <Stack.Screen
                    name="ManagePictures"
                    component={ManagePicturesPage}
                  />
                  <Stack.Screen
                    name="AddPicture"
                    component={AddPicturePage}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="ManageAnnouncements"
                    component={ManageAnnouncementsPage}
                  />
                  <Stack.Screen
                    name="AddAnnouncement"
                    component={AddAnnouncementPage}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="EditAnnouncement"
                    component={EditAnnouncementPage}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="ManageAdmins"
                    component={ManageAdminsPage}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="ManageUsers"
                    component={ManageUsersPage}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="ManageInstructors"
                    component={ManageInstructorsPage}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="ManageReporting"
                    component={ManageReportingPage}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="ForgotPassword"
                    component={ForgotPasswordPage}
                  />
                  <Stack.Screen
                    name="ResetPassword"
                    component={ResetPasswordPage}
                  />
                  <Stack.Screen
                    name="ChangePassword"
                    component={ChangePasswordPage}
                  />
                  <Stack.Screen
                    name="EditProfile"
                    component={EditProfilePage}
                  />
                  <Stack.Screen
                    name="OtherSettings"
                    component={OtherSettingsPage}
                  />
                  <Stack.Screen
                    name="StorageSettings"
                    component={StorageSettingsPage}
                  />
                  <Stack.Screen
                    name="HomeTabs"
                    component={HomeTabsNavigator}
                    options={{ headerShown: false, headerTitle: "" }} // Hide header for bottom tabs
                  />
                  <Stack.Screen
                    name="Learning"
                    component={CoursesScreen}
                    options={() => ({ title: i18n.t("learning") })}
                  />
                  <Stack.Screen
                    name="LearningCourseDetail"
                    component={CourseDetailScreen}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="LearningVideo"
                    component={LearningVideoScreen}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="LearningDocument"
                    component={LearningDocumentScreen}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="CourseManagement"
                    component={CourseManagementScreen}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="CourseEditor"
                    component={CourseEditorScreen}
                    options={() => ({ title: i18n.t("newCourse") })}
                  />
                  <Stack.Screen
                    name="CourseStats"
                    component={CourseStatsScreen}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="QuizGrading"
                    component={GradingScreen}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="MyCourses"
                    component={MyCoursesScreen}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="Wishlist"
                    component={WishlistScreen}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="LeaveReview"
                    component={LeaveReviewScreen}
                    options={() => ({ title: i18n.t("leaveReview") })}
                  />
                  <Stack.Screen
                    name="QuizScreen"
                    component={QuizScreen}
                    options={() => ({ title: i18n.t("quiz") })}
                  />
                  <Stack.Screen
                    name="QuizResults"
                    component={QuizResultsScreen}
                    options={() => ({ title: i18n.t("quizResults") })}
                  />
                  <Stack.Screen
                    name="Certificates"
                    component={CertificatesScreen}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="CertificateViewer"
                    component={CertificateViewerScreen}
                    options={() => ({ title: i18n.t("certificate") })}
                  />
                  <Stack.Screen
                    name="Achievements"
                    component={AchievementsScreen}
                    options={{ headerTitle: "" }}
                  />
                  <Stack.Screen
                    name="LearningGoal"
                    component={LearningGoalScreen}
                    options={{ headerTitle: "" }}
                  />
                </Stack.Navigator>
                </EntryGate>
              </WebSocketProvider>
            </ChatProvider>
            </AdminAlertProvider>
            </AppUpdateProvider>
            </AppPreferencesProvider>
          </LanguageProvider>
        </NotificationProvider>
        </AuthProvider>
      </UserProvider>
      </QueryClientProvider>
    </NavigationContainer>
    </KeyboardProvider>
  );
}
