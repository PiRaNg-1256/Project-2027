import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  // Change appId before the first store upload: it can never change after that.
  appId: 'io.github.pirang1256.project2027',
  appName: 'Project 2027',
  webDir: 'dist',
  backgroundColor: '#0c0b0d',
  plugins: {
    SystemBars: { style: 'DARK', insetsHandling: 'css', initialViewportFitValueHint: 'cover' },
    SplashScreen: { launchShowDuration: 600, backgroundColor: '#0c0b0d', showSpinner: false },
    LocalNotifications: { smallIcon: 'ic_stat_awaken', iconColor: '#7fb4ff' },
  },
};

export default config;
