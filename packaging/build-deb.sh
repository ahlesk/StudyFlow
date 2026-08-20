#!/usr/bin/env bash
# Builds studyflow_<version>_all.deb from the sources in ../app and this
# directory. Runs entirely offline (dpkg-deb + fakeroot only).
set -euo pipefail

VERSION="1.0.0"
PKG="studyflow"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$HERE")"
APP_SRC="$ROOT_DIR/app"
DIST_DIR="$ROOT_DIR/dist"
STAGE="$DIST_DIR/${PKG}_${VERSION}_all"

rm -rf "$STAGE"
mkdir -p \
  "$STAGE/DEBIAN" \
  "$STAGE/usr/bin" \
  "$STAGE/usr/share/studyflow/app" \
  "$STAGE/usr/share/applications" \
  "$STAGE/usr/share/doc/studyflow" \
  "$STAGE/usr/share/icons/hicolor/16x16/apps" \
  "$STAGE/usr/share/icons/hicolor/24x24/apps" \
  "$STAGE/usr/share/icons/hicolor/32x32/apps" \
  "$STAGE/usr/share/icons/hicolor/48x48/apps" \
  "$STAGE/usr/share/icons/hicolor/64x64/apps" \
  "$STAGE/usr/share/icons/hicolor/128x128/apps" \
  "$STAGE/usr/share/icons/hicolor/256x256/apps"

# --- app resources -----------------------------------------------------
cp "$APP_SRC"/index.html "$APP_SRC"/style.css "$APP_SRC"/app.js "$STAGE/usr/share/studyflow/app/"
cp "$HERE/studyflow.py" "$STAGE/usr/share/studyflow/studyflow.py"

# --- launcher ------------------------------------------------------------
cat > "$STAGE/usr/bin/studyflow" <<'EOF'
#!/bin/sh
exec python3 /usr/share/studyflow/studyflow.py "$@"
EOF
chmod 755 "$STAGE/usr/bin/studyflow"
chmod 755 "$STAGE/usr/share/studyflow/studyflow.py"

# --- desktop entry & icons ------------------------------------------------
cp "$HERE/studyflow.desktop" "$STAGE/usr/share/applications/studyflow.desktop"
cp "$HERE/icons/16.png"  "$STAGE/usr/share/icons/hicolor/16x16/apps/studyflow.png"
cp "$HERE/icons/24.png"  "$STAGE/usr/share/icons/hicolor/24x24/apps/studyflow.png"
cp "$HERE/icons/32.png"  "$STAGE/usr/share/icons/hicolor/32x32/apps/studyflow.png"
cp "$HERE/icons/48.png"  "$STAGE/usr/share/icons/hicolor/48x48/apps/studyflow.png"
cp "$HERE/icons/64.png"  "$STAGE/usr/share/icons/hicolor/64x64/apps/studyflow.png"
cp "$HERE/icons/128.png" "$STAGE/usr/share/icons/hicolor/128x128/apps/studyflow.png"
cp "$HERE/icons/256.png" "$STAGE/usr/share/icons/hicolor/256x256/apps/studyflow.png"

# --- doc / copyright -------------------------------------------------------
cat > "$STAGE/usr/share/doc/studyflow/copyright" <<'EOF'
Format: https://www.debian.org/doc/packaging-manuals/copyright-format/1.0/
Upstream-Name: StudyFlow

Files: *
Copyright: 2026 StudyFlow
License: MIT
EOF

# --- control ---------------------------------------------------------------
INSTALLED_SIZE="$(du -sk "$STAGE/usr" | cut -f1)"
cat > "$STAGE/DEBIAN/control" <<EOF
Package: $PKG
Version: $VERSION
Section: utils
Priority: optional
Architecture: all
Installed-Size: $INSTALLED_SIZE
Depends: python3, python3-gi, gir1.2-gtk-3.0, gir1.2-webkit2-4.1
Maintainer: StudyFlow <noreply@studyflow.local>
Description: Timer de estudos com sistema de recompensa em atividades de lazer
 StudyFlow e um cronometro de estudo progressivo: o tempo estudado vira
 saldo que voce distribui entre atividades de lazer (jogos, series, redes
 sociais ou outras que voce criar) e depois consome quando usa esse tempo.
 Inclui historico completo de sessoes.
EOF

cat > "$STAGE/DEBIAN/postinst" <<'EOF'
#!/bin/sh
set -e
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
fi
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q /usr/share/applications >/dev/null 2>&1 || true
fi
exit 0
EOF
chmod 755 "$STAGE/DEBIAN/postinst"

cat > "$STAGE/DEBIAN/postrm" <<'EOF'
#!/bin/sh
set -e
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -f -t /usr/share/icons/hicolor >/dev/null 2>&1 || true
fi
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q /usr/share/applications >/dev/null 2>&1 || true
fi
exit 0
EOF
chmod 755 "$STAGE/DEBIAN/postrm"

# --- permissions & build -----------------------------------------------
find "$STAGE" -type d -exec chmod 755 {} \;
find "$STAGE/usr/share" -type f -exec chmod 644 {} \;
chmod 755 "$STAGE/usr/bin/studyflow" "$STAGE/usr/share/studyflow/studyflow.py"
chmod 755 "$STAGE/DEBIAN/postinst" "$STAGE/DEBIAN/postrm"

DEB_FILE="$DIST_DIR/${PKG}_${VERSION}_all.deb"
fakeroot dpkg-deb --build "$STAGE" "$DEB_FILE"

echo ""
echo "Built: $DEB_FILE"
dpkg-deb --info "$DEB_FILE"
echo ""
dpkg-deb --contents "$DEB_FILE"
