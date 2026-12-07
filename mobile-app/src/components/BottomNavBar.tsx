import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  useWindowDimensions,
} from 'react-native';
import {
  Map as MapIcon,
  Ship,
  Settings as SettingsIcon,
} from 'lucide-react-native';
import { Language, translations } from '../i18n/translations';

export type NavTab = 'MAP' | 'VESSEL' | 'SETTINGS';

interface BottomNavBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  lang: Language;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  onSelectTab,
  lang,
}) => {
  const { width } = useWindowDimensions();
  const t = translations[lang];
  const isTablet = width > 600;

  const tabs: Array<{
    id: NavTab;
    label: string;
    icon: (color: string, size: number) => React.ReactNode;
  }> = [
    {
      id: 'MAP',
      label: t.navMap,
      icon: (color, size) => <MapIcon size={size} color={color} strokeWidth={2.2} />,
    },
    {
      id: 'VESSEL',
      label: t.navVessel,
      icon: (color, size) => <Ship size={size} color={color} strokeWidth={2.2} />,
    },
    {
      id: 'SETTINGS',
      label: t.navSettings,
      icon: (color, size) => <SettingsIcon size={size} color={color} strokeWidth={2.2} />,
    },
  ];

  return (
    <View
      style={[
        styles.wrapper,
        {
          bottom: Platform.OS === 'android' ? 14 : 20,
          maxWidth: isTablet ? 520 : undefined,
          alignSelf: isTablet ? 'center' : 'stretch',
        },
      ]}
    >
      <View style={styles.bar}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const color = isActive ? '#0284c7' : '#64748b';

          return (
            <TouchableOpacity
              key={tab.id}
              activeOpacity={0.75}
              onPress={() => onSelectTab(tab.id)}
              style={[styles.tabItem, isActive && styles.tabItemActive]}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: isActive }}
            >
              {tab.icon(color, 19)}
              <Text
                numberOfLines={1}
                style={[styles.tabLabel, isActive && styles.tabLabelActive]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 30,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.97)',
    borderRadius: 24,
    padding: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 10,
    gap: 6,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 18,
  },
  tabItemActive: {
    backgroundColor: '#e0f2fe',
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  tabLabelActive: {
    color: '#0369a1',
    fontWeight: '900',
  },
});
