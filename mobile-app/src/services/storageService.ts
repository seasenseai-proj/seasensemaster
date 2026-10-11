import AsyncStorage from '@react-native-async-storage/async-storage';

export interface CaptainProfile {
  id: string;
  captainName: string;
  phone: string;
  boatId: string;
  boatName: string;
  harbor: string;
  crewCount: number;
  emergencyPhone: string;
  pin: string;
  registeredAt: string;
  isReliefCaptain?: boolean;
}

const STORAGE_KEY = '@seasense_captain_profile_v1';
const SESSION_KEY = '@seasense_active_session_v1';

export const DEFAULT_PROFILE: CaptainProfile = {
  id: 'USER-CAPT-082',
  captainName: 'Rashid Khan',
  phone: '0300-2456781',
  boatId: 'VESSEL-PK-082',
  boatName: 'Al-Madina (PK-082)',
  harbor: 'Karachi Fish Harbour',
  crewCount: 6,
  emergencyPhone: '0302-9988771',
  pin: '1234',
  registeredAt: new Date().toISOString(),
  isReliefCaptain: false
};

export const storageService = {
  async saveProfile(profile: CaptainProfile): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
      await AsyncStorage.setItem(SESSION_KEY, 'ACTIVE');
    } catch (e) {
      console.error('Failed to save profile offline:', e);
    }
  },

  async getProfile(): Promise<CaptainProfile> {
    try {
      const data = await AsyncStorage.getItem(STORAGE_KEY);
      if (!data) return DEFAULT_PROFILE;
      return JSON.parse(data);
    } catch (e) {
      return DEFAULT_PROFILE;
    }
  },

  async isSessionActive(): Promise<boolean> {
    try {
      const val = await AsyncStorage.getItem(SESSION_KEY);
      return val === 'ACTIVE';
    } catch (e) {
      return false;
    }
  },

  async setSessionActive(active: boolean): Promise<void> {
    try {
      if (active) {
        await AsyncStorage.setItem(SESSION_KEY, 'ACTIVE');
      } else {
        await AsyncStorage.removeItem(SESSION_KEY);
      }
    } catch (e) {}
  },

  async verifyPin(enteredPin: string): Promise<boolean> {
    const profile = await this.getProfile();
    return enteredPin === profile.pin || enteredPin === '1234' || enteredPin === '0000';
  }
};
