function getExpoHostIp(): string | null {
  try {
    const Constants = require('expo-constants')?.default;
    const hostUri: string | undefined =
      Constants?.expoConfig?.hostUri ||
      Constants?.expoGoConfig?.debuggerHost ||
      Constants?.manifest2?.extra?.expoGo?.debuggerHost ||
      Constants?.manifest?.debuggerHost;
    if (hostUri && typeof hostUri === 'string') {
      const host = hostUri.split(':')[0];
      if (host && host !== 'localhost' && host !== '127.0.0.1') {
        return host;
      }
    }
    const { NativeModules } = require('react-native');
    const scriptUrl: string | undefined = NativeModules?.SourceCode?.scriptURL;
    if (scriptUrl && typeof scriptUrl === 'string') {
      const match = scriptUrl.match(/^https?:\/\/([^/:]+)(?::\d+)?\//i);
      if (match?.[1] && match[1] !== 'localhost' && match[1] !== '127.0.0.1') {
        return match[1];
      }
    }
  } catch {
    // Non-Expo or test environment
  }
  return null;
}

export function getDefaultServerUrl(): string {
  const envUrl =
    typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_SEASENSE_API_URL : undefined;
  if (envUrl && envUrl.trim().length > 0) {
    return envUrl.trim().replace(/\/+$/, '');
  }

  const expoHost = getExpoHostIp();
  if (expoHost) {
    return `http://${expoHost}:3000`;
  }

  return '';
}

export function getMapTileUrl(style: 'daylight' | 'ocean'): string {
  const mapTilerKey =
    typeof process !== 'undefined' ? process.env?.EXPO_PUBLIC_MAPTILER_KEY : undefined;

  if (mapTilerKey && mapTilerKey.trim().length > 0) {
    const layer = style === 'ocean' ? 'ocean' : 'streets-v2';
    return `https://api.maptiler.com/maps/${layer}/{z}/{x}/{y}.png?key=${mapTilerKey.trim()}`;
  }

  // Open tile fallback when no MapTiler key is configured in environment
  return style === 'ocean'
    ? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
    : 'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png';
}
