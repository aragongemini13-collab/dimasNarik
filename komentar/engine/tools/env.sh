# shared settings: find a Chrome the render can use (no download needed)
for c in "$CHROME" /usr/bin/google-chrome /usr/bin/chromium /usr/bin/chromium-browser $(ls -d /opt/pw-browsers/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell 2>/dev/null); do
  [ -n "$c" ] && [ -x "$c" ] && { CHROME="$c"; break; }
done
BROWSER=${CHROME:+--browser-executable=$CHROME}
