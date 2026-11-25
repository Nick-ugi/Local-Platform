import type { ExportedConfig } from "expo/config-plugins";
import appConfig from "../../app.config";

/** The app's configuration as Expo reads it, with the mods its config plugins add. */
function configFor(): ExportedConfig {
  return appConfig({ config: {} } as never);
}

test("Android asks only for location and the network: the other permissions the template and libraries bring are blocked", () => {
  expect(configFor().android?.blockedPermissions).toEqual([
    "android.permission.READ_EXTERNAL_STORAGE",
    "android.permission.WRITE_EXTERNAL_STORAGE",
    "android.permission.SYSTEM_ALERT_WINDOW",
    "android.permission.VIBRATE",
    // expo-secure-store's biometric library brings these; the app never asks for a fingerprint.
    "android.permission.USE_BIOMETRIC",
    "android.permission.USE_FINGERPRINT",
  ]);
});

test("Android's C++ builds keep their object paths short enough for Windows (Expo SDK 58 sets 1024)", async () => {
  const config = configFor();
  const gradleProperties = config.mods?.android?.gradleProperties;
  expect(gradleProperties).toBeDefined();

  // What prebuild hands the mod: android/gradle.properties as a list.
  const result = await gradleProperties!({
    ...config,
    modResults: [
      { type: "property", key: "hermesEnabled", value: "true" },
      { type: "property", key: "expo.android.cmakeObjectPathMax", value: "1024" },
    ],
    modRequest: { platform: "android", modName: "gradleProperties", projectRoot: ".", platformProjectRoot: "android", introspect: false },
  } as never);

  expect(result.modResults).toEqual([
    { type: "property", key: "hermesEnabled", value: "true" },
    { type: "property", key: "expo.android.cmakeObjectPathMax", value: "255" },
  ]);
});

test("the icon and the splash screen use the brand's blue", () => {
  const config = configFor();

  expect(config.android?.adaptiveIcon).toEqual({
    backgroundColor: "#0369a1",
    foregroundImage: "./assets/android-icon-foreground.png",
    monochromeImage: "./assets/android-icon-monochrome.png",
  });
  expect(config.plugins).toContainEqual([
    "expo-splash-screen",
    { image: "./assets/splash-icon.png", imageWidth: 200, resizeMode: "contain", backgroundColor: "#0369a1" },
  ]);
});

test("the app stays light on a phone in dark mode, and has the icon font for its tabs", () => {
  const config = configFor();

  expect(config.userInterfaceStyle).toBe("light");
  expect(config.plugins).toEqual(
    expect.arrayContaining(["expo-system-ui", "expo-font", "@react-native-vector-icons/ionicons"]),
  );
});
