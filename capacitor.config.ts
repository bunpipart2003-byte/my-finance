import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.myfinance.app',
  appName: 'MY FINANCE',
  webDir: 'dist',
  android: { backgroundColor: '#0a0b0a' },
  plugins: {
    LocalNotifications: { iconColor: '#12a26a' },
  },
};

export default config;
