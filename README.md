<p align="center">
  <img src="./topgg-banner.jpg" alt="ROB RUN Alerts Banner" width="100%" />
</p>

<h1 align="center">🚨 ROB RUN Alerts</h1>

<p align="center">
  <strong>All-in-one, 8-language companion Discord bot for ROB RUN (Steam)</strong><br />
  Live player count • Auto-translated Steam patch notes • Outage &amp; EOS alerts • Interactive Item, Map &amp; Heist Guide
</p>

<p align="center">
  <a href="https://discord.com/oauth2/authorize?client_id=1576222345520091377&permissions=216064&integration_type=0&scope=bot+applications.commands">
    <img src="https://img.shields.io/badge/Add%20to%20Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Add to Discord" />
  </a>
  <a href="https://top.gg/bot/1576222345520091377">
    <img src="https://img.shields.io/badge/Top.gg-FF3366?style=for-the-badge&logo=topgg&logoColor=white" alt="View on Top.gg" />
  </a>
  <a href="https://robrun-alerts.onrender.com">
    <img src="https://img.shields.io/badge/Website-F59E0B?style=for-the-badge&logo=googlechrome&logoColor=111" alt="Live Website" />
  </a>
</p>

---

## ✨ Features

* **🎮 Live Steam Player Count:** Real-time concurrent ROB RUN player count (`App ID: 4262460`) displayed in the bot's status and `/status`.
* **📰 Auto-Translated Steam Patch Notes & News:** Automatically monitors official ROB RUN Steam announcements and translates both titles and patch notes into your server's selected language.
* **📡 Server Outage, Maintenance & EOS Alerts:** Detects sudden steep drops in concurrent players and monitors official **Epic Online Services (EOS / EAC)** health via `status.epicgames.com`, alerting your news channel on outages and recoveries.
* **🔄 Official Discord Announcement Relay:** Optionally auto-translate official ROB RUN Discord maintenance/restart posts from a Followed channel directly into your server's news channel.
* **📘 Interactive Item, Map & Heist Guide:** Deploy a permanent button-driven Guide Panel in any channel (private ephemeral replies) plus autocomplete `/guide` search for weapons, armor, heist tools, Looty Bay districts, and targets.
* **🚨 7-Day Federal Raid (Wipe) Tracker:** Optional per-server live State countdown with progress bar and automated 24h / 6h / 1h / 15m / Wipe reminders.
* **🌐 8 Languages Supported:** 🇬🇧 English, 🇹🇷 Türkçe, 🇸🇦 العربية, 🇫🇷 Français, 🇷🇺 Русский, 🇩🇪 Deutsch, 🇪🇸 Español, 🇧🇷 Português.

---

## 📋 Slash Commands

| Command | Access | Description |
| :--- | :---: | :--- |
| `/help` | Everyone | Shows all commands, active language, and live ROB RUN player count |
| `/status` | Everyone | Live ROB RUN server status, EOS health, and concurrent players |
| `/guide item \| map \| heist` | Everyone | Autocomplete database lookup for items, maps, and heist targets |
| `/setup` | Admin | Interactive setup hub in your current channel (language + one-click setup) |
| `/language` | Admin | Switch server language across 8 languages and refresh active panels |
| `/setup-news enable [role]` | Admin | Link automatic Steam news & outage/EOS alerts to this channel |
| `/setup-news alerts` | Admin | Toggle automatic outage / maintenance & EOS alerts |
| `/setup-news relay [source]` | Admin | Auto-translate official ROB RUN Discord announcements from a Followed channel |
| `/setup-news test` | Admin | Preview the latest official Steam announcement in this channel |
| `/setup-guide` | Admin | Deploy the permanent interactive Guide Panel in this channel |
| `/setup-wipe start` | Admin | Configure a live 7-day Federal Raid (Wipe) countdown & reminders |

---

## 🚀 Self-Hosting on Render.com

1. Fork or clone this repository and connect it to a **Render Web Service** (`Runtime: Node`, `Build: npm install`, `Start: npm start`, `Health Check: /health`).
2. Configure environment variables (see [.env.example](./.env.example)):
   * `DISCORD_TOKEN` — Discord Bot Token
   * `DISCORD_CLIENT_ID` — Discord Application ID
   * `DATABASE_URL` — PostgreSQL connection string *(recommended for persistent guild settings; falls back to local JSON if omitted)*
   * `GEMINI_API_KEY` or `DEEPL_API_KEY` — Optional API key for reliable cloud news translation
   * `DEFAULT_LANG` — Default language for new servers (`en`, `tr`, `ar`, `fr`, `ru`, `de`, `es`, `pt`)
   * `STEAM_APP_ID` — `4262460`
   * `ENABLE_MESSAGE_RELAY` — Set `true` only after enabling **Message Content Intent** in Discord Developer Portal

---

## 📄 Legal & Disclaimer

* [Terms of Service](https://robrun-alerts.onrender.com/terms) • [Privacy Policy](https://robrun-alerts.onrender.com/privacy)
* **ROB RUN Alerts** is an independent community project and is not affiliated with or endorsed by Kefir, Valve/Steam, Epic Games, or Discord Inc.
