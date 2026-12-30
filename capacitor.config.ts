import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.myfinance.app',
  appName: 'MY FINANCE',
  webDir: 'dist',
  android: { backgroundColor: '#022c22' },
  plugins: {
    LocalNotifications: { iconColor: '#12a26a' },
  },
};

export default config;
