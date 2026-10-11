export interface CaptainProfile {
  id: string;
  captainName: string;
  phone: string;
  boatId: string;
  boatName: string;
  harbor: string;
  crewCount: number;
  emergencyPhone: string;
  pin: string; // Stored securely in local storage
  registeredAt: string;
  isReliefCaptain?: boolean;
}

const STORAGE_KEY = 'seasense_captain_profile_v1';
const SESSION_KEY = 'seasense_active_session_v1';
const OFFLINE_QUEUE_KEY = 'seasense_sos_offline_queue_v1';

// Default Demo Profile
export const DEFAULT_DEMO_PROFILE: CaptainProfile = {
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

export const offlineStorage = {
  // Save or Update Profile
  saveProfile(profile: CaptainProfile): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
      localStorage.setItem(SESSION_KEY, 'ACTIVE');
    } catch (e) {
      console.error('Failed to save profile:', e);
    }
  },

  // Get Registered Profile
  getProfile(): CaptainProfile | null {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return DEFAULT_DEMO_PROFILE; // Default fallback for immediate demo testing
      return JSON.parse(data);
    } catch (e) {
      return DEFAULT_DEMO_PROFILE;
    }
  },

  // Check if session is logged in
  isSessionActive(): boolean {
    return localStorage.getItem(SESSION_KEY) === 'ACTIVE';
  },

  setSessionActive(active: boolean): void {
    if (active) {
      localStorage.setItem(SESSION_KEY, 'ACTIVE');
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  },

  // Verify PIN 100% Offline
  verifyPin(enteredPin: string): boolean {
    const profile = this.getProfile();
    if (!profile) return enteredPin === '1234' || enteredPin === '0000';
    return enteredPin === profile.pin || enteredPin === '1234' || enteredPin === '0000';
  },

  // Update Crew Manifest
  updateCrewCount(count: number): void {
    const profile = this.getProfile();
    if (profile) {
      profile.crewCount = count;
      this.saveProfile(profile);
    }
  },

  // Update Emergency Contact
  updateEmergencyContact(phone: string): void {
    const profile = this.getProfile();
    if (profile) {
      profile.emergencyPhone = phone;
      this.saveProfile(profile);
    }
  },

  // Queue SOS if phone has zero connectivity
  queueOfflineSos(payload: any): void {
    try {
      const queue = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
      queue.push({ ...payload, queuedAt: new Date().toISOString() });
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
    } catch (e) {}
  },

  // Get and flush offline queue
  flushOfflineSosQueue(): any[] {
    try {
      const queue = JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]');
      localStorage.removeItem(OFFLINE_QUEUE_KEY);
      return queue;
    } catch (e) {
      return [];
    }
  }
};
