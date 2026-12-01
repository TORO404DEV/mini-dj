/* electron-builder afterPack: on macOS, an AD-HOC signature for the whole app before it goes into the .dmg.
   Without an Apple Developer ID the app cannot be notarized, but an unsigned (or broken-signature) app on Apple silicon
   is reported as «damaged»; ad-hoc signed, macOS only asks the first time (right-click → Open). */
'use strict';
const { execFileSync } = require('child_process'), path = require('path');
exports.default = async function afterPack(ctx) {
  if (ctx.electronPlatformName !== 'darwin') return;
  const app = path.join(ctx.appOutDir, `${ctx.packager.appInfo.productFilename}.app`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
  console.log('  • ad-hoc signed', app);
};
