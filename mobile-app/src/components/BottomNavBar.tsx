import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  useWindowDimensions
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Compass,
  Map as MapIcon,
  ShieldAlert,
  Ship,
  Settings as SettingsIcon
} from 'lucide-react-native';

export type NavTab = 'COCKPIT' | 'MAP' | 'SOS' | 'PROFILE' | 'SETTINGS';

interface BottomNavBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isNightVision?: boolean;
  hasActiveSos?: boolean;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  onSelectTab,
  hasActiveSos = false
}) => {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const isCompact = width < 375;
  const isTablet = width > 600;

  const tabs: Array<{
    id: NavTab;
    label: string;
    icon: (color: string, size: number) => React.ReactNode;
    isEmergency?: boolean;
  }> = [
    {
      id: 'COCKPIT',
      label: 'Cockpit',
      icon: (color, size) => <Compass size={size} color={color} strokeWidth={2.4} />
    },
    {
      id: 'MAP',
      label: 'Map',
      icon: (color, size) => <MapIcon size={size} color={color} strokeWidth={2.4} />
    },
    {
      id: 'SOS',
      label: 'SOS Alert',
      icon: (color, size) => <ShieldAlert size={size} color={color} strokeWidth={2.4} />,
      isEmergency: true
    },
    {
      id: 'PROFILE',
      label: 'Vessel',
      icon: (color, size) => <Ship size={size} color={color} strokeWidth={2.4} />
    },
    {
      id: 'SETTINGS',
      label: 'Settings',
      icon: (color, size) => <SettingsIcon size={size} color={color} strokeWidth={2.4} />
    }
  ];

  return (
    <View
      style={[
        styles.navContainer,
        {
          paddingBottom: Math.max(insets.bottom, Platform.OS === 'android' ? 8 : 12),
          maxWidth: isTablet ? 640 : '100%',
          alignSelf: isTablet ? 'center' : 'stretch'
        }
      ]}
    >
      <View style={styles.tabsRow}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;

          if (tab.isEmergency) {
            return (
              <TouchableOpacity
                key={tab.id}
                activeOpacity={0.8}
                onPress={() => onSelectTab(tab.id)}
                style={styles.sosButtonTab}
                accessibilityRole="button"
                accessibilityLabel="Emergency SOS Beacon"
              >
                <View style={[styles.sosBox, hasActiveSos && styles.sosBoxPulsing]}>
                  {tab.icon('#ffffff', isCompact ? 20 : 22)}
                </View>
                <Text style={styles.sosTabLabel}>{tab.label}</Text>
              </TouchableOpacity>
            );
          }

          const iconColor = isActive ? '#0284c7' : '#64748b';

          return (
            <TouchableOpacity
              key={tab.id}
              activeOpacity={0.7}
              onPress={() => onSelectTab(tab.id)}
              style={[
                styles.tabItem,
                isActive && styles.activeTabItem
              ]}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: isActive }}
            >
              {tab.icon(iconColor, isCompact ? 18 : 20)}
              <Text
                numberOfLines={1}
                style={[
                  styles.tabLabel,
                  isCompact && styles.tabLabelCompact,
                  isActive && styles.activeTabLabel
                ]}
              >
                {tab.label}
              </Text>
              {isActive && <View style={styles.activeBar} />}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  navContainer: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingVertical: 6,
    paddingHorizontal: 8,
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    zIndex: 100,
    borderRadius: 22,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 10
  },
  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around'
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 14
  },
  activeTabItem: {
    backgroundColor: '#eff6ff'
  },
  tabLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748b',
    marginTop: 2,
    letterSpacing: 0.2,
    textTransform: 'uppercase'
  },
  tabLabelCompact: {
    fontSize: 8.5
  },
  activeTabLabel: {
    color: '#2563eb',
    fontWeight: '800'
  },
  activeBar: {
    display: 'none'
  },
  sosButtonTab: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4
  },
  sosBox: {
    width: 38,
    height: 34,
    backgroundColor: '#e11d48',
    borderWidth: 1,
    borderColor: '#f43f5e',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#e11d48',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4
  },
  sosBoxPulsing: {
    backgroundColor: '#be123c'
  },
  sosTabLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#e11d48',
    marginTop: 2,
    letterSpacing: 0.3,
    textTransform: 'uppercase'
  }
});
