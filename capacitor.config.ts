import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'com.humanppt.legal',
  appName: '离线法律助手',
  webDir: 'dist',
  bundledWebRuntime: false,
  android: { allowMixedContent: true },
};
export default config;
