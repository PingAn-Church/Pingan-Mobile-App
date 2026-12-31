// Recheck on each tap. A one-time grant may have expired, or the user may
// have changed access in system settings since the last photo.
export async function captureChatPhoto(picker, isCurrent) {
  let permission = await picker.getCameraPermissionsAsync();
  if (!isCurrent()) return null;
  if (!permission.granted && permission.canAskAgain !== false) {
    permission = await picker.requestCameraPermissionsAsync();
    if (!isCurrent()) return null;
  }
  if (!permission.granted) {
    return { status: permission.canAskAgain === false ? "blocked" : "denied" };
  }

  const result = await picker.launchCameraAsync({ mediaTypes: ["images"], quality: 1 });
  if (!isCurrent() || result.canceled || !result.assets?.[0]?.uri) return null;
  return { status: "captured", photo: result.assets[0] };
}
