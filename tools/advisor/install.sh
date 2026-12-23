#!/bin/zsh
# My Money advisor — one-line setup for the Mac that runs it.
# Usage (in Terminal):  curl -fsSL https://raw.githubusercontent.com/MtheOneReal/my-money/main/tools/advisor/install.sh | zsh -s -- <YOUR_UID>
set -u
UID_ARG="${1:-}"
[ -z "$UID_ARG" ] && { print "Missing your user id. Run the command exactly as given."; exit 1; }
DEST="$HOME/my-money-advisor"
RAW="https://raw.githubusercontent.com/MtheOneReal/my-money/main/tools/advisor"
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$HOME/.npm-global/bin:$PATH"
step() { print -P "\n%F{green}▶ $1%f"; }
pause() { print ""; read "?$1 (press Return) " < /dev/tty; }
# run a command but give up after N seconds (macOS has no `timeout`)
limit() { local n=$1; shift; perl -e 'alarm shift; exec @ARGV' "$n" "$@"; }

step "1/7  Downloading the advisor to $DEST"
mkdir -p "$DEST" && cd "$DEST" || exit 1
for f in advisor.mjs chat.mjs skill.md package.json README.md; do curl -fsSL "$RAW/$f" -o "$f" || { print "Download failed: $f"; exit 1; }; done
KEEP=$(grep '^TG_' .env 2>/dev/null)
printf 'UID=%s\nTIPS_EACH=8\n' "$UID_ARG" > .env
[ -n "$KEEP" ] && print -r -- "$KEEP" >> .env

step "2/7  Checking Node.js"
if ! command -v node >/dev/null 2>&1; then
  print "Node.js is not installed. Opening the download page: install the LTS version, then run the same command again."
  open "https://nodejs.org/en/download"; exit 1
fi
node -v

step "3/7  Firebase key"
if [ ! -f "$DEST/service-account.json" ]; then
  KEY=$(ls -t "$HOME/Downloads"/*firebase-adminsdk*.json 2>/dev/null | head -1)
  if [ -z "$KEY" ]; then
    print "Opening Firebase in your browser: click 'Generate new private key', then 'Generate key'."
    open "https://console.firebase.google.com/project/personal-expense-app-c64f7/settings/serviceaccounts/adminsdk"
    pause "When the key file has downloaded"
    KEY=$(ls -t "$HOME/Downloads"/*firebase-adminsdk*.json 2>/dev/null | head -1)
  fi
  [ -z "$KEY" ] && { print "No key found in Downloads. Stopping."; exit 1; }
  mv "$KEY" "$DEST/service-account.json"
fi
chmod 600 "$DEST/service-account.json" "$DEST/.env"
print "Key in place (moved out of Downloads)."

step "4/7  Installing the advisor's parts"
npm install --silent --no-fund --no-audit || { print "npm install failed"; exit 1; }

step "5/7  Claude Code (uses your Claude Pro)"
command -v claude >/dev/null 2>&1 || curl -fsSL https://claude.ai/install.sh | bash
export PATH="$HOME/.local/bin:$PATH"
if ! limit 90 claude -p "Reply with OK" >/dev/null 2>&1 < /dev/null; then
  print "Claude will open. Sign in with your Claude account, then type /exit."
  pause "Ready"; claude < /dev/tty
else
  print "Signed in already."
fi

step "6/7  Gemini via Antigravity CLI (uses your Google / Gemini Pro account)"
# Gemini CLI no longer signs in personal Google accounts; Antigravity CLI (agy) replaced it.
command -v agy >/dev/null 2>&1 || curl -fsSL https://antigravity.google/install.sh | bash
export PATH="$HOME/.local/bin:$HOME/.antigravity/bin:$PATH"
if ! limit 90 /usr/bin/expect -c "set timeout 80; spawn -noecho agy -p {Reply with OK}; expect eof" 2>/dev/null | grep -qi ok; then
  print "Antigravity will open. Sign in with your Google account (the one with Gemini Pro), then type /quit."
  pause "Ready"; agy < /dev/tty
else
  print "Signed in already."
fi

step "Telegram bots (optional: chat with your advisors in Telegram)"
for WHO in CLAUDE GEMINI; do
  if ! grep -q "^TG_${WHO}_TOKEN=" "$DEST/.env"; then
    print "To chat with ${WHO:l} in Telegram: open @BotFather, send /newbot, give it a name, and copy the token it gives you."
    read -s "?Paste the ${WHO:l} bot token here (or just press Return to skip): " TOK < /dev/tty; print ""
    TOK=$(print -r -- "$TOK" | tr -d '[:space:]')
    [ -n "$TOK" ] && print -r -- "TG_${WHO}_TOKEN=$TOK" >> "$DEST/.env" && print "Saved."
  else
    print "${WHO:l} bot: already set."
  fi
done
chmod 600 "$DEST/.env"

step "7/7  Scheduling every morning at 6:30 and making the first tips"
NODE=$(command -v node)
PLIST="$HOME/Library/LaunchAgents/com.mymoney.advisor.plist"
mkdir -p "$HOME/Library/LaunchAgents"
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.mymoney.advisor</string>
  <key>ProgramArguments</key><array><string>$NODE</string><string>$DEST/advisor.mjs</string></array>
  <key>WorkingDirectory</key><string>$DEST</string>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>$PATH</string><key>HOME</key><string>$HOME</string></dict>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>6</integer><key>Minute</key><integer>30</integer></dict>
  <key>StandardOutPath</key><string>$DEST/advisor.log</string>
  <key>StandardErrorPath</key><string>$DEST/advisor.log</string>
</dict></plist>
PL
launchctl unload "$PLIST" 2>/dev/null; launchctl load "$PLIST"
# the chat service: always running, restarted automatically if it stops
CPLIST="$HOME/Library/LaunchAgents/com.mymoney.chat.plist"
cat > "$CPLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>com.mymoney.chat</string>
  <key>ProgramArguments</key><array><string>$NODE</string><string>$DEST/chat.mjs</string></array>
  <key>WorkingDirectory</key><string>$DEST</string>
  <key>EnvironmentVariables</key><dict><key>PATH</key><string>$PATH</string><key>HOME</key><string>$HOME</string></dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>StandardOutPath</key><string>$DEST/chat.log</string>
  <key>StandardErrorPath</key><string>$DEST/chat.log</string>
</dict></plist>
PL
launchctl unload "$CPLIST" 2>/dev/null; launchctl load "$CPLIST"
# make the first tips now, in the background, so this window can close straight away
launchctl start com.mymoney.advisor
print -P "\n%F{green}All set.%f Fresh Claude and Gemini tips are being made in the background (a few minutes), and the chat is on."
print "You can close this window. New tips come every morning at 6:30."
