const { withGradleProperties } = require('expo/config-plugins');

function setProp(props, key, value) {
  const idx = props.findIndex((p) => p.type === 'property' && p.key === key);
  const item = { type: 'property', key, value };
  if (idx >= 0) props[idx] = item;
  else props.push(item);
}

/**
 * Keeps Android APKs compact for mobile downloads and faster EAS builds:
 * - Targets arm64-v8a (Solana Seeker and modern Android devices) instead of 4 ABIs (~70% smaller).
 * - Enables R8/ProGuard and resource shrinking for release/preview APKs.
 */
module.exports = function withCompactAndroidBuild(config) {
  return withGradleProperties(config, (cfg) => {
    setProp(cfg.modResults, 'reactNativeArchitectures', 'arm64-v8a');
    setProp(cfg.modResults, 'android.enableProguardInReleaseBuilds', 'true');
    setProp(cfg.modResults, 'android.enableShrinkResourcesInReleaseBuilds', 'true');
    return cfg;
  });
};
