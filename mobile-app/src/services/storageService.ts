import { Language } from '../i18n/translations';

interface StorageBackend {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

const memoryFallback = new Map<string, string>();
let cachedBackend: StorageBackend | null = null;

function getStorageBackend(): StorageBackend {
  if (cachedBackend) return cachedBackend;
  try {
    const mod = require('@react-native-async-storage/async-storage');
    const native = mod?.default || mod;
    if (native && typeof native.getItem === 'function') {
      cachedBackend = native;
      return native;
    }
  } catch {
    // Native AsyncStorage unavailable (e.g., Jest or unlinked client) -> fallback to memory
  }
  cachedBackend = {
    async getItem(key: string) {
      return memoryFallback.has(key) ? memoryFallback.get(key)! : null;
    },
    async setItem(key: string, value: string) {
      memoryFallback.set(key, value);
    },
    async removeItem(key: string) {
      memoryFallback.delete(key);
    },
  };
  return cachedBackend;
}

export interface FishermanProfile {
  fishermanId: string;
  fullName: string;
  mobileNumber: string;
  cnic?: string;
  createdAt: string;
}

export interface VesselRecord {
  vesselId: string;
  fishermanId: string;
  boatName: string;
  registrationNumber?: string;
  boatType: string;
  boatSize?: string;
  crewCount: number;
  homeHarbour: string;
  deviceId: string | null;
  deviceStatus: 'PENDING_HARDWARE' | 'LINKED';
  verificationStatus?: 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED';
  createdAt: string;
}

export type MapLayerStyle = 'daylight' | 'ocean';

const FISHERMAN_KEY = '@seasense_fisherman_v2';
const VESSELS_KEY = '@seasense_vessels_v2';
const ACTIVE_VESSEL_KEY = '@seasense_active_vessel_v2';
const LANG_KEY = '@seasense_language_v2';
const SERVER_URL_KEY = '@seasense_server_url_v2';
const MAP_STYLE_KEY = '@seasense_map_style_v2';

export const storageService = {
  async getFisherman(): Promise<FishermanProfile | null> {
    try {
      const raw = await getStorageBackend().getItem(FISHERMAN_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  async saveFisherman(profile: FishermanProfile): Promise<void> {
    await getStorageBackend().setItem(FISHERMAN_KEY, JSON.stringify(profile));
  },

  async getVessels(): Promise<VesselRecord[]> {
    try {
      const raw = await getStorageBackend().getItem(VESSELS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  async saveVessels(vessels: VesselRecord[]): Promise<void> {
    await getStorageBackend().setItem(VESSELS_KEY, JSON.stringify(vessels));
  },

  async upsertVessel(vessel: VesselRecord): Promise<VesselRecord[]> {
    const existing = await this.getVessels();
    const idx = existing.findIndex((v) => v.vesselId === vessel.vesselId);
    const updated =
      idx >= 0
        ? existing.map((v, i) => (i === idx ? vessel : v))
        : [vessel, ...existing];
    await this.saveVessels(updated);
    return updated;
  },

  async getActiveVesselId(): Promise<string | null> {
    try {
      return await getStorageBackend().getItem(ACTIVE_VESSEL_KEY);
    } catch {
      return null;
    }
  },

  async setActiveVesselId(vesselId: string): Promise<void> {
    await getStorageBackend().setItem(ACTIVE_VESSEL_KEY, vesselId);
  },

  async getLanguage(): Promise<Language> {
    try {
      const val = await getStorageBackend().getItem(LANG_KEY);
      return val === 'ur' ? 'ur' : 'en';
    } catch {
      return 'en';
    }
  },

  async setLanguage(lang: Language): Promise<void> {
    await getStorageBackend().setItem(LANG_KEY, lang);
  },

  async getServerUrl(): Promise<string | null> {
    try {
      return await getStorageBackend().getItem(SERVER_URL_KEY);
    } catch {
      return null;
    }
  },

  async setServerUrl(url: string): Promise<void> {
    const cleaned = url.trim().replace(/\/+$/, '');
    if (cleaned) {
      await getStorageBackend().setItem(SERVER_URL_KEY, cleaned);
    } else {
      await getStorageBackend().removeItem(SERVER_URL_KEY);
    }
  },

  async getMapStyle(): Promise<MapLayerStyle> {
    try {
      const val = await getStorageBackend().getItem(MAP_STYLE_KEY);
      return val === 'ocean' ? 'ocean' : 'daylight';
    } catch {
      return 'daylight';
    }
  },

  async setMapStyle(style: MapLayerStyle): Promise<void> {
    await getStorageBackend().setItem(MAP_STYLE_KEY, style);
  },
};
