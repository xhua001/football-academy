import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.footballacademy.youth',
  appName: '绿茵青春物语',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#0e3a34',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
