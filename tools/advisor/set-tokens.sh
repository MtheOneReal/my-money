#!/bin/zsh
# Set (or fix) the Telegram bot tokens for the My Money advisors, check them, and restart the chat service.
ENVF="$HOME/my-money-advisor/.env"
[ -f "$ENVF" ] || { print "Advisor not installed yet."; exit 1; }
for WHO in CLAUDE GEMINI; do
  while true; do
    print ""
    print "In @BotFather, send /mybots → pick the ${WHO:l} bot → API Token, and copy it (it looks like 1234567890:AAH...)."
    read -s "?Paste the ${WHO:l} bot token (or press Return to keep the current one): " TOK < /dev/tty; print ""
    TOK=$(print -r -- "$TOK" | tr -d '[:space:]')
    [ -z "$TOK" ] && { print "Kept."; break; }
    NAME=$(curl -fsS "https://api.telegram.org/bot$TOK/getMe" 2>/dev/null | sed -n 's/.*"username":"\([^"]*\)".*/\1/p')
    if [ -n "$NAME" ]; then
      grep -v "^TG_${WHO}_TOKEN=" "$ENVF" > "$ENVF.tmp"; print -r -- "TG_${WHO}_TOKEN=$TOK" >> "$ENVF.tmp"; mv "$ENVF.tmp" "$ENVF"; chmod 600 "$ENVF"
      print "✅ Works: @$NAME saved."
      break
    else
      print "❌ Telegram didn't accept that token. Copy it again from BotFather (the whole line) and paste once more."
    fi
  done
done
launchctl kickstart -k "gui/$(id -u)/com.mymoney.chat" 2>/dev/null || { launchctl unload "$HOME/Library/LaunchAgents/com.mymoney.chat.plist"; launchctl load "$HOME/Library/LaunchAgents/com.mymoney.chat.plist"; }
print "\nDone. Now send each bot a message: it replies with a 6-digit code for My Money → Settings → Telegram."
