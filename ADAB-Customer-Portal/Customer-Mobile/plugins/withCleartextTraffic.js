const { withAndroidManifest } = require('expo/config-plugins');

/**
 * Enables android:usesCleartextTraffic="true" in AndroidManifest.xml so
 * standalone preview APKs can reach a local HTTP backend over Wi-Fi LAN.
 */
module.exports = function withCleartextTraffic(config) {
  return withAndroidManifest(config, (modConfig) => {
    const app = modConfig.modResults.manifest.application?.[0];
    if (app && app.$) {
      app.$['android:usesCleartextTraffic'] = 'true';
    }
    return modConfig;
  });
};
