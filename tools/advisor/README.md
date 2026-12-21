# My Money advisor (Mac mini)

Every morning at 6:30 the Mac mini reads your My Money data and asks **Claude** (Claude Code, Claude Pro login)
and **Gemini** (Gemini CLI, Google AI Pro login) for tips at the same time, with the same data and instructions.
The app shows one tip from each side by side every time you open it, and counts which you rate helpful.

Setup (once):
1. Copy this folder to `~/my-money-advisor` on the Mac mini, then `npm install`.
2. Put the Firebase service account key in it as `service-account.json`, and your user id in `.env` as `UID=...`.
3. Sign in once: run `claude` and `gemini` in Terminal and log in.
4. Test: `node advisor.mjs --dry` (prints tips, saves nothing), then `node advisor.mjs`.
5. Schedule: `cp com.mymoney.advisor.plist ~/Library/LaunchAgents/ && launchctl load ~/Library/LaunchAgents/com.mymoney.advisor.plist`

Keep `service-account.json` private: it can read and write your whole Firebase project. It is ignored by git.
