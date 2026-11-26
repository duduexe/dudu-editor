#!/bin/zsh
# Builds "Dudu Editor.app" with the editor icon, in ~/Applications and on the Desktop. Change the picture and run it again.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PIC="${1:-$ROOT/public/assets/app/261031_dudu_editor_icon_v02.png}"
WORK="$(mktemp -d)"
# Square and edge to edge: the Mac rounds the corners itself.
ffmpeg -v error -i "$PIC" -vf "scale=1024:1024" -update 1 "$WORK/round.png"
mkdir "$WORK/i.iconset"
for s in 16 32 128 256 512; do
  sips -z $s $s "$WORK/round.png" --out "$WORK/i.iconset/icon_${s}x${s}.png" >/dev/null
  d=$((s * 2))
  sips -z $d $d "$WORK/round.png" --out "$WORK/i.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$WORK/i.iconset" -o "$WORK/icon.icns"
APP="$WORK/Dudu Editor.app"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$WORK/icon.icns" "$APP/Contents/Resources/icon.icns"
cat > "$APP/Contents/MacOS/start" <<S
#!/bin/zsh
exec "$ROOT/scripts/start_editor.sh"
S
chmod +x "$APP/Contents/MacOS/start"
cat > "$APP/Contents/Info.plist" <<'S'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Dudu Editor</string>
<key>CFBundleDisplayName</key><string>Dudu Editor</string>
<key>CFBundleIdentifier</key><string>exe.dudu.editor</string>
<key>CFBundleExecutable</key><string>start</string>
<key>CFBundleIconFile</key><string>icon</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
</dict></plist>
S
mkdir -p "$HOME/Applications"
for D in "$HOME/Applications" "$HOME/Desktop"; do
  rm -rf "$D/Dudu Editor.app"
  cp -R "$APP" "$D/"
  touch "$D/Dudu Editor.app"
done
rm -rf "$WORK"
echo "Dudu Editor.app is in Applications (your user folder) and on the Desktop."
