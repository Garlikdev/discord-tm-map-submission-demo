# 🤖 Trackmania Map Submission Discord Bot

A Discord bot that parses Trackmania `.Map.Gbx` files when users upload them, extracting author nickname, medal times, thumbnail, and more. Built with TypeScript and the `gbx` library.

## ✅ Quick Start (Windows)

1. Install dependencies

```powershell
npm install
```

2. Create .env

```powershell
Copy-Item .env.example .env
# then edit .env and set DISCORD_BOT_TOKEN=your_token_here
```

3. Build and run

```powershell
npm run build
npm start
```

Development (no build):

```powershell
npm run bot
```

You should see:

- “[dotenv] injecting env …”
- “Attempting to login to Discord…”
- “✅ Bot ready! Logged in as …”

Then upload a `.Map.Gbx` file in a channel the bot can read/write.

---

## 🛠 Prerequisites

- Node.js 18 or newer (Node 20 LTS recommended)
- A Discord application/bot with a token
- A Discord server where you can invite the bot

## 🔧 Create Your Discord Bot & Token

1. Go to https://discord.com/developers/applications → “New Application”
2. Open your application → “Bot” tab → “Add Bot” (or use the existing one)
3. In the Bot tab:
   - Copy/Reset the Token → put it into `.env` as `DISCORD_BOT_TOKEN=...`
   - Enable “Message Content Intent”
4. Invite the bot to your server:
   - “OAuth2” → “URL Generator”
   - Scopes: `bot`
   - Permissions (minimum):
     - View Channels
     - Read Message History
     - Send Messages
     - Embed Links
     - Attach Files
   - Open the generated URL, pick your server, authorize

## ⚙️ Configure

Edit `.env` in the project root:

```
DISCORD_BOT_TOKEN=your_bot_token_here
# Optional: restrict submissions to a single channel
# SUBMISSION_CHANNEL_ID=123456789012345678
```

## 📦 Install

```powershell
npm install
```

If you see native module errors for `sharp`, ensure you’re on Node 18+ and try again:

```powershell
npm rebuild sharp
```

## 🚀 Run

- Development (TypeScript via ts-node):

```powershell
npm run bot
```

- Production-like (compile then run from dist):

```powershell
npm run build
npm start
```

## 🧪 Test in Discord

- In a channel the bot can access, upload a `.Map.Gbx` file
- The bot will reply with:
  - A rich embed (map info)
  - The extracted thumbnail image
  - A JSON attachment with full parsed data
- You can also send `!maphelp` for basic help

## 🐛 Troubleshooting

- Only “[dotenv] injecting env …” shows and exits

  - Check `.env` exists in the project root and contains a valid `DISCORD_BOT_TOKEN`
  - Make sure there are no quotes/spaces around the token value
  - Rebuild and start again:
    ```powershell
    npm run build
    npm start
    ```

- Bot never goes online

  - Confirm the bot was invited to your server
  - Verify Message Content Intent is enabled (Bot tab)
  - Check server/channel permissions: View, Read Message History, Send, Embed Links, Attach Files
  - Reset the token in the Developer Portal and update `.env`

- “Cannot find module …” or TypeScript errors

  - Reinstall dependencies:
    ```powershell
    rm -r node_modules package-lock.json
    npm install
    ```
  - Then:
    ```powershell
    npm run build
    npm start
    ```

- Sharp install issues on Windows
  - Ensure Node 18+ and try:
    ```powershell
    npm rebuild sharp
    ```

## 📁 File Structure

```
├── discord-bot.ts       # Main bot (TypeScript)
├── dist/                # Compiled JS (after build)
├── package.json         # Scripts & dependencies
├── tsconfig.bot.json    # TS config for the bot build
├── .env.example         # Env template
├── .env                 # Your local secrets (not committed)
└── README-bot.md        # This file
```

## 📜 Notes

- Library used: https://www.npmjs.com/package/gbx (github.com/thaumictom/gbx.js)
- The bot processes uploads in memory (no temp files needed)
- To limit uploads to one channel, set `SUBMISSION_CHANNEL_ID` in `.env`

Made with ❤️ for the Trackmania community.
