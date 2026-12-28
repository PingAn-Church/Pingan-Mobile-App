import React, { createContext, useContext, useState, useEffect, useRef } from "react";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { registerForPushNotificationsAsync } from "../utils/registerForPushNotificationsAsync";
import { registerPushTokenForLogin, unregisterPushToken, deactivatePushToken } from "../service/PushNotificationService";
import { StackActions } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import { notificationDestination } from "../utils/notificationRoute";
import { UserContext } from "./UserContext";

// Create the NotificationContext with default value of undefined
const NotificationContext = createContext(undefined);

// Custom hook to use the NotificationContext
export const useNotification = () => {
    const context = useContext(NotificationContext);
    if (context === undefined) {
        throw new Error(
        "useNotification must be used within a NotificationProvider"
        );
    }
    return context;
    };

// NotificationProvider component that manages notification state and listeners
export const NotificationProvider = ({ children, navigationRef }) => {
    const [expoPushToken, setExpoPushToken] = useState(null);
    const [notification, setNotification] = useState(null);
    const [error, setError] = useState(null);

    const { user, loading, isGuest, deviceId } = useContext(UserContext);
    const queryClient = useQueryClient();
    const [pending, setPending] = useState(null);
    const lastKey = useRef(null);
    const loginRequested = useRef(false);

    useEffect(() => {
        if (Platform.OS === "web") return;
        const receiveTap = (response) => {
            if (response?.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
            const { request, date } = response.notification;
            const key = request.identifier + "/" + date;
            if (lastKey.current === key) return;
            lastKey.current = key;
            loginRequested.current = false;
            setPending({ key, data: request.content.data });
        };
        const received = Notifications.addNotificationReceivedListener(setNotification);
        const tapped = Notifications.addNotificationResponseReceivedListener(receiveTap);
        receiveTap(Notifications.getLastNotificationResponse());
        return () => {
            received.remove();
            tapped.remove();
        };
    }, []);

    useEffect(() => {
        if (!pending || loading) return;
        let handled = false;
        const open = () => {
            if (handled || lastKey.current !== pending.key || !navigationRef.isReady()) return;
            const route = navigationRef.getCurrentRoute()?.name;
            const destination = notificationDestination(pending.data, { user, loading, isGuest }, route);
            if (destination === undefined) return;
            if (destination?.name === "Login") {
                if (loginRequested.current) return;
                loginRequested.current = true;
                if (route !== "Login") navigationRef.navigate("Login");
                return;
            }

            handled = true;
            setPending(null);
            Notifications.clearLastNotificationResponse();
            if (!destination) return;
            if (pending.data.conversationType === "learning") {
                queryClient.invalidateQueries({ queryKey: ["learning"], refetchType: "none" });
            }
            const params = { ...destination.params, notificationKey: pending.key };
            // A second notification can reference another item on the same screen.
            // Replace that instance so its local draft, scroll and filters don't leak.
            if (route === destination.name) {
                navigationRef.dispatch(StackActions.replace(destination.name, params));
            } else {
                navigationRef.navigate(destination.name, params);
            }
        };
        const offReady = navigationRef.addListener("ready", open);
        const offState = navigationRef.addListener("state", open);
        open();
        return () => {
            offReady();
            offState();
        };
    }, [pending, user, loading, isGuest, navigationRef, queryClient]);

    // Handle push token registration for login (using authToken)
    const handleLoginPushToken = async () => {
        try {
        const pushToken = await registerForPushNotificationsAsync();  // Get Expo push token
        setExpoPushToken(pushToken);  // Set token in state
        const deviceType = Platform.OS === "android" ? "android" : "ios"; // Dynamically determine device type
        // Storage is the source of truth for deviceId (created at app init, and the
        // login call itself read it from there). The context state snapshot can lag
        // behind — relying on it used to silently skip backend registration, leaving
        // the session without pushes.
        const storedDeviceId = (await AsyncStorage.getItem("deviceId")) || deviceId;
        if (!storedDeviceId) {
            throw new Error("Device ID is not available for push registration");
        }
        await registerPushTokenForLogin(pushToken, deviceType, storedDeviceId);  // Register token with backend for login
        } catch (error) {
        // Nothing renders `error`, so without this a device that never obtained a
        // token just silently receives no pushes for the whole session.
        console.warn("⚠️ Push token registration failed (login):", error?.message || error);
        setError(error);
        }
    };

    const handleDeactivatePushToken = () => {
        if (expoPushToken) {
          deactivatePushToken(expoPushToken)  // Deactivate the token on backend
            .then(() => setExpoPushToken(null))  // Clear token from state
            .catch((error) => console.error("Failed to deactivate token:", error));
        }
      };
    
      const handleUnregisterPushToken = () => {
        if (expoPushToken) {
          unregisterPushToken(expoPushToken)  // Unregister the token from backend
            .then(() => setExpoPushToken(null))  // Clear token from state
            .catch((error) => console.error("Failed to unregister token:", error));
        }
      };

    return (
        <NotificationContext.Provider value={{ expoPushToken, notification, error, handleLoginPushToken, handleDeactivatePushToken,
            handleUnregisterPushToken, }}>
        {children}
        </NotificationContext.Provider>
    );
};
