#!/bin/sh
# Builds the desktop widget into macos/build/Weather Station.app.
# --install also copies it to ~/Applications (replacing an older copy).
set -eu

cd "$(dirname "$0")/.."
app="macos/build/Weather Station.app"

npm run build

rm -rf "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp macos/Info.plist "$app/Contents/Info.plist"
cp -R dist "$app/Contents/Resources/web"
xcrun swiftc -O -swift-version 5 \
  -target "$(uname -m)-apple-macos14.0" \
  -o "$app/Contents/MacOS/WeatherStation" \
  macos/WeatherStationWidget.swift
# Ad-hoc signature: enough to run locally and for Open at Login.
codesign --force --sign - "$app"

echo "Built $app"

if [ "${1:-}" = "--install" ]; then
  pkill -x WeatherStation 2>/dev/null || true
  mkdir -p ~/Applications
  rm -rf ~/Applications/"Weather Station.app"
  cp -R "$app" ~/Applications/
  echo "Installed to ~/Applications/Weather Station.app"
fi
