const { withAndroidManifest } = require("expo/config-plugins");

const WRITE_EXTERNAL_STORAGE = "android.permission.WRITE_EXTERNAL_STORAGE";

/**
 * Keeps legacy gallery writes available only where Android still requires the
 * runtime permission. Media selection itself uses the permissionless system
 * Photo Picker and does not depend on this permission.
 */
module.exports = function withAndroidMediaPermissions(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    // Taking photos is optional. Keep tablets without a rear camera or autofocus eligible.
    const features = manifest["uses-feature"] ?? [];
    for (const name of ["android.hardware.camera", "android.hardware.camera.autofocus"]) {
      const feature = features.find((entry) => entry.$["android:name"] === name);
      if (feature) feature.$["android:required"] = "false";
      else features.push({ $: { "android:name": name, "android:required": "false" } });
    }
    manifest["uses-feature"] = features;

    const permissions = manifest["uses-permission"] ?? [];
    let writePermission = permissions.find(
      (permission) => permission?.$?.["android:name"] === WRITE_EXTERNAL_STORAGE
    );

    if (!writePermission) {
      writePermission = { $: { "android:name": WRITE_EXTERNAL_STORAGE } };
      permissions.push(writePermission);
    }

    writePermission.$["android:maxSdkVersion"] = "29";
    writePermission.$["tools:replace"] = "android:maxSdkVersion";
    manifest["uses-permission"] = permissions;

    return cfg;
  });
};
