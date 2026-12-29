/**
 * PRISM ARCADE — Unified Web & Native (Capacitor Android/iOS) Platform Bridge.
 * - Zero hard dependency on Capacitor packages in pure Web/PWA builds.
 * - Automatically detects `window.Capacitor?.isNativePlatform()` when bundled as an Android/iOS app.
 * - Provides native Haptics (passes Apple Guideline 4.2), Android hardware Back button handling,
 *   and StatusBar darkroom styling.
 */

export function isNativeApp() {
  try {
    return Boolean(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
  } catch {
    return false;
  }
}

export function getPlatformName() {
  try {
    if (window.Capacitor && typeof window.Capacitor.getPlatform === 'function') {
      return window.Capacitor.getPlatform(); // 'android' | 'ios' | 'web'
    }
  } catch {
    // ignore
  }
  return 'web';
}

export function triggerNativeHaptic(style = 'light') {
  if (!isNativeApp()) return false;
  try {
    const Haptics = window.Capacitor?.Plugins?.Haptics;
    if (!Haptics) return false;
    if (style === 'heavy') {
      Haptics.impact({ style: 'HEAVY' });
    } else if (style === 'medium') {
      Haptics.impact({ style: 'MEDIUM' });
    } else if (style === 'success') {
      Haptics.notification({ type: 'SUCCESS' });
    } else {
      Haptics.impact({ style: 'LIGHT' });
    }
    return true;
  } catch {
    return false;
  }
}

export function initNativeShell({ onHardwareBack } = {}) {
  if (!isNativeApp()) return { native: false, platform: 'web' };

  const platform = getPlatformName();
  document.documentElement.dataset.platform = platform;

  // Style native mobile status bar to match PRISM ARCADE darkroom header
  try {
    const StatusBar = window.Capacitor?.Plugins?.StatusBar;
    StatusBar?.setStyle?.({ style: 'DARK' });
    StatusBar?.setBackgroundColor?.({ color: '#07090f' });
  } catch {
    // optional plugin
  }

  // Android hardware back button integration
  try {
    const App = window.Capacitor?.Plugins?.App;
    if (App && typeof App.addListener === 'function') {
      App.addListener('backButton', ({ canGoBack }) => {
        const handled = onHardwareBack ? onHardwareBack() : false;
        if (!handled) {
          if (canGoBack) window.history.back();
          else App.exitApp?.();
        }
      });
    }
  } catch {
    // optional plugin
  }

  return { native: true, platform };
}
