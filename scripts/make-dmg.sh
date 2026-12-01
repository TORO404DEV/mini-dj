#!/bin/sh
# The macOS .dmg files, from the .app electron-builder prepared (target «dir»). hdiutil create -srcfolder never mounts and
# detaches the image the way electron-builder's dmg target does — that step fails on GitHub's macOS runners with «resource busy».
# Each image holds Mini DJ.app and a link to /Applications: open it, drag the app onto the link.
set -e
make() {   # make <folder electron-builder wrote> <arch>
  src="dist/$1/Mini DJ.app"; out="dist/Mini-DJ-macOS-$2.dmg"; stage="$(mktemp -d)"
  [ -d "$src" ] || { echo "missing $src"; exit 1; }
  cp -R "$src" "$stage/"
  ln -s /Applications "$stage/Applications"
  for i in 1 2 3; do
    hdiutil create -volname "Mini DJ" -srcfolder "$stage" -ov -format UDZO -fs HFS+ "$out" && break
    echo "hdiutil create failed (try $i), again in 5 s"; sleep 5
  done
  [ -f "$out" ] || exit 1
  rm -rf "$stage"; echo "made $out ($(du -h "$out" | cut -f1))"
}
make mac-arm64 arm64
make mac x64
