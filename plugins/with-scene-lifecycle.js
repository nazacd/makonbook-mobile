// Adopts the UIKit scene life cycle on iOS.
//
// Apps built with the iOS 27 SDK (Xcode 27) refuse to launch unless they use
// scenes ("UIScene life cycle is required for apps built with this SDK").
// Expo ships the scene delegate (`ExpoAppSceneDelegate`, ObjC name
// `EXExpoAppSceneDelegate`), but the Expo 57 prebuild template still creates
// the window in AppDelegate. This plugin:
//   1. registers EXExpoAppSceneDelegate in Info.plist's scene manifest, and
//   2. makes AppDelegate an ExpoReactNativeFactoryProvider and stops it from
//      creating its own window, so the scene delegate starts React Native.
//
// Remove this plugin once `npx expo prebuild --clean` generates a scene-based
// AppDelegate on its own.
const { withAppDelegate, withInfoPlist } = require('expo/config-plugins');

const SCENE_DELEGATE_CLASS = 'EXExpoAppSceneDelegate';

function withSceneManifest(config) {
  return withInfoPlist(config, (cfg) => {
    cfg.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: 'Default Configuration',
            UISceneDelegateClassName: SCENE_DELEGATE_CLASS,
          },
        ],
      },
    };
    return cfg;
  });
}

function withSceneAppDelegate(config) {
  return withAppDelegate(config, (cfg) => {
    if (cfg.modResults.language !== 'swift') {
      throw new Error('with-scene-lifecycle: expected a Swift AppDelegate');
    }
    let src = cfg.modResults.contents;

    if (!src.includes('ExpoReactNativeFactoryProvider')) {
      const decl = 'class AppDelegate: ExpoAppDelegate {';
      if (!src.includes(decl)) {
        throw new Error(`with-scene-lifecycle: could not find "${decl}" in AppDelegate.swift`);
      }
      src = src.replace(decl, 'class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {');
    }

    // The scene delegate creates the window and calls startReactNative.
    const windowBlock =
      /\n#if os\(iOS\) \|\| os\(tvOS\)\n\s*window = UIWindow\(frame: UIScreen\.main\.bounds\)\n[\s\S]*?#endif\n/;
    src = src.replace(windowBlock, '\n');
    if (src.includes('UIWindow(frame: UIScreen.main.bounds)')) {
      throw new Error('with-scene-lifecycle: could not remove window creation from AppDelegate.swift');
    }

    cfg.modResults.contents = src;
    return cfg;
  });
}

module.exports = function withSceneLifecycle(config) {
  return withSceneAppDelegate(withSceneManifest(config));
};
