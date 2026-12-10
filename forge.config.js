const path = require('node:path');
const { FusesPlugin } = require('@electron-forge/plugin-fuses');
const { FuseV1Options, FuseVersion } = require('@electron/fuses');

const appIcon = path.join(__dirname, 'src', 'assets', 'alphastar-windows');

module.exports = {
  packagerConfig: {
    asar: true,
    icon: appIcon,
    // Electron Packager copies the working tree independently of .gitignore.
    ignore: [
      /(?:^|\/)\.env(?:\.(?!example(?:\/|$))[^/]+)?(?:\/|$)/i,
      /(?:^|\/)[^/]*(?:service[ ._-]*account|firebase[ ._-]*adminsdk|application[ ._-]*default[ ._-]*credentials)[^/]*\.json(?:\.[^/]+)?$/i,
      /(?:^|\/)[^/]+\.(?:pem|key|p12|pfx|jks|keystore)(?:\.bak|\.tmp)?$/i,
      /^\/backend\/data(?:\/|$)/i,
      /^\/staff-android(?:\/|$)/i,
      /(?:^|\/)local-store\.json(?:\.[^/]+)?$/i,
      /^\/(?:\.kilo|\.qodo|\.tmp|tmp|test-results)(?:\/|$)/i,
      /^(?:\/backend)?\/[^/]+\.log(?:\.[^/]+)?$/i,
    ],
  },
  rebuildConfig: {},
  makers: [
    {
      name: '@electron-forge/maker-squirrel',
      config: { setupIcon: `${appIcon}.ico` },
    },
    {
      name: '@electron-forge/maker-zip',
      platforms: ['darwin'],
    },
    {
      name: '@electron-forge/maker-deb',
      config: {},
    },
    {
      name: '@electron-forge/maker-rpm',
      config: {},
    },
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-auto-unpack-natives',
      config: {},
    },
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};
