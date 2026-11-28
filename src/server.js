import http from 'node:http';
import { config } from './config.js';

const INVITE_URL = `https://discord.com/oauth2/authorize?client_id=${config.discordClientId || '1576222345520091377'}&permissions=216064&integration_type=0&scope=bot+applications.commands`;
const TOPGG_URL = `https://top.gg/bot/${config.discordClientId || '1576222345520091377'}`;

function renderLayout(title, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — ROB RUN Alerts</title>
  <style>
    :root {
      --bg: #0b0e14;
      --card: #131823;
      --border: #232b3b;
      --text: #e5e7eb;
      --muted: #9ca3af;
      --accent: #f59e0b;
      --accent-hover: #fbbf24;
      --green: #22c55e;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      background: radial-gradient(circle at top, #181f2e 0%, var(--bg) 55%);
      color: var(--text);
      line-height: 1.65;
      min-height: 100vh;
    }
    .wrap { max-width: 860px; margin: 0 auto; padding: 48px 20px 64px; }
    header { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 36px; border-bottom: 1px solid var(--border); padding-bottom: 18px; }
    .brand { font-size: 1.35rem; font-weight: 800; letter-spacing: 0.04em; color: #fff; text-decoration: none; display: inline-flex; align-items: center; gap: 10px; }
    .badge { background: var(--accent); color: #0b0e14; font-size: 0.72rem; font-weight: 900; padding: 3px 8px; border-radius: 4px; letter-spacing: 0.08em; }
    nav { display: flex; gap: 18px; font-size: 0.92rem; }
    nav a { color: var(--muted); text-decoration: none; }
    nav a:hover { color: var(--accent); }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 28px; margin-bottom: 20px; }
    h1 { font-size: 2rem; color: #fff; margin-bottom: 12px; }
    h2 { font-size: 1.2rem; color: #fff; margin: 22px 0 8px; }
    p { color: var(--muted); margin-bottom: 12px; }
    ul { color: var(--muted); padding-left: 20px; margin-bottom: 14px; }
    li { margin-bottom: 6px; }
    strong { color: var(--text); }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; margin: 22px 0; }
    .stat { background: #0e131d; border: 1px solid var(--border); border-radius: 10px; padding: 16px; }
    .stat-label { font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
    .stat-val { font-size: 1.4rem; font-weight: 800; color: #fff; margin-top: 4px; }
    .dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: var(--green); margin-right: 6px; }
    .actions { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 20px; }
    .btn { display: inline-block; padding: 12px 20px; border-radius: 8px; font-weight: 700; text-decoration: none; font-size: 0.95rem; }
    .btn-primary { background: var(--accent); color: #0b0e14; }
    .btn-primary:hover { background: var(--accent-hover); }
    .btn-secondary { background: #1d2536; color: #fff; border: 1px solid var(--border); }
    .btn-secondary:hover { border-color: var(--accent); }
    footer { margin-top: 40px; text-align: center; font-size: 0.85rem; color: var(--muted); }
    footer a { color: var(--muted); margin: 0 8px; }
    code { background: #0e131d; padding: 2px 6px; border-radius: 4px; color: var(--accent); font-size: 0.9em; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <a class="brand" href="/">ROB RUN <span class="badge">ALERTS</span></a>
      <nav>
        <a href="/">Home</a>
        <a href="/terms">Terms of Service</a>
        <a href="/privacy">Privacy Policy</a>
        <a href="/health">Health JSON</a>
      </nav>
    </header>
    ${bodyHtml}
    <footer>
      ROB RUN Alerts is an unofficial community Discord bot and is not affiliated with or endorsed by Kefir.<br />
      <a href="/terms">Terms of Service</a> • <a href="/privacy">Privacy Policy</a>
    </footer>
  </div>
</body>
</html>`;
}

function renderHomePage(state) {
  const players =
    typeof state.livePlayers === 'number' ? new Intl.NumberFormat('en-US').format(state.livePlayers) : 'Online';
  const guilds = typeof state.guildCount === 'number' ? state.guildCount : 0;
  const botOnline = state.botReady ? '<span class="dot"></span>Online' : 'Starting...';

  return renderLayout(
    'Home',
    `<div class="card">
      <h1>ROB RUN Alerts — Discord Bot</h1>
      <p>The all-in-one, <strong>8-language</strong> companion Discord bot for <strong>ROB RUN</strong> on Steam. Get live concurrent player counts, auto-translated Steam patch notes, automatic server outage &amp; Epic Online Services (EOS) alerts, and an interactive Item, Map &amp; Heist Guide.</p>
      <div class="stats">
        <div class="stat">
          <div class="stat-label">Bot Status</div>
          <div class="stat-val">${botOnline}</div>
        </div>
        <div class="stat">
          <div class="stat-label">Live ROB RUN Players</div>
          <div class="stat-val">${players}</div>
        </div>
        <div class="stat">
          <div class="stat-label">Active Servers</div>
          <div class="stat-val">${guilds}</div>
        </div>
      </div>
      <div class="actions">
        <a class="btn btn-primary" href="${INVITE_URL}" target="_blank" rel="noopener">Add to Discord</a>
        <a class="btn btn-secondary" href="${TOPGG_URL}" target="_blank" rel="noopener">View on Top.gg</a>
      </div>
    </div>
    <div class="card">
      <h2>Key Commands</h2>
      <ul>
        <li><code>/setup</code> — Interactive setup hub in any channel (language switcher + one-click News, Wipe &amp; Guide setup)</li>
        <li><code>/status</code> — Live ROB RUN server status, player count, and Epic Online Services (EOS) health</li>
        <li><code>/setup-news</code> — Enable auto-translated Steam patch notes, outage/EOS alerts, and Discord announcement relay</li>
        <li><code>/setup-guide</code> &amp; <code>/guide</code> — Interactive Item, Map &amp; Heist Guide panel and autocomplete lookup</li>
        <li><code>/language</code> — Switch between 8 languages (EN, TR, AR, FR, RU, DE, ES, PT)</li>
        <li><code>/help</code> — Full command overview and server info</li>
      </ul>
    </div>`
  );
}

function renderTermsPage() {
  return renderLayout(
    'Terms of Service',
    `<div class="card">
      <h1>Terms of Service</h1>
      <p><strong>Last Updated:</strong> November 28, 2026</p>
      <p>By inviting or using <strong>ROB RUN Alerts</strong> ("the Bot") in your Discord server, you agree to the following Terms of Service.</p>

      <h2>1. Description of Service</h2>
      <p>ROB RUN Alerts is a free, community-made Discord bot providing public Steam statistics, official ROB RUN Steam news translations, server outage and Epic Online Services (EOS) status notifications, Federal Raid countdowns, and a game guide database.</p>

      <h2>2. Non-Affiliation</h2>
      <p>ROB RUN Alerts is an independent community project and is not affiliated with, endorsed by, or sponsored by Kefir, Valve/Steam, Epic Games, or Discord Inc.</p>

      <h2>3. Acceptable Use</h2>
      <ul>
        <li>You must comply with Discord's Terms of Service and Community Guidelines when using the Bot.</li>
        <li>You may not attempt to abuse, spam, overload, or exploit the Bot's commands, APIs, or translation services.</li>
        <li>Server administrators are responsible for managing channel permissions where the Bot is allowed to post.</li>
      </ul>

      <h2>4. Availability &amp; Warranty</h2>
      <p>The Bot is provided "as is" without warranties of any kind. Because third-party services (Steam Web API, Epic Status API, Discord API, and translation providers) may experience downtime or rate limits, uninterrupted availability is not guaranteed.</p>

      <h2>5. Termination &amp; Changes</h2>
      <p>We reserve the right to update these Terms or restrict access to the Bot in cases of abuse. You may stop using the Bot at any time by removing it from your Discord server.</p>
    </div>`
  );
}

function renderPrivacyPage() {
  return renderLayout(
    'Privacy Policy',
    `<div class="card">
      <h1>Privacy Policy</h1>
      <p><strong>Last Updated:</strong> November 28, 2026</p>
      <p><strong>ROB RUN Alerts</strong> respects your privacy and collects only the minimum server configuration data required to operate.</p>

      <h2>1. Data We Store</h2>
      <p>When a server administrator configures the Bot using setup commands, we store only server-level configuration in our PostgreSQL database:</p>
      <ul>
        <li><strong>Discord Server (Guild) ID</strong></li>
        <li><strong>Selected Server Language</strong> (e.g., <code>en</code>, <code>tr</code>, <code>fr</code>)</li>
        <li><strong>Configured Channel IDs, Message IDs, and Optional Ping Role IDs</strong> for News, Wipe Countdown, Guide Panel, and Announcement Relay</li>
        <li><strong>Last Processed Steam News ID</strong> and Wipe timer metadata (State name, target timestamp)</li>
      </ul>

      <h2>2. Data We Do NOT Collect</h2>
      <ul>
        <li>We do <strong>not</strong> store personal user profiles, emails, IP addresses, or Direct Messages.</li>
        <li>We do <strong>not</strong> log or store user chat history. If a server administrator explicitly configures <code>/setup-news relay</code> on a dedicated Followed announcement channel, incoming announcement text in that single channel is processed in memory solely to translate and forward it to the server's configured news channel, and is never saved to our database.</li>
        <li>We never sell, rent, or share data with third parties for advertising.</li>
      </ul>

      <h2>3. Third-Party Services</h2>
      <p>To deliver live game information, the Bot queries public APIs (Steam Web API and Epic Games Status API) and sends public game announcement text to a translation API when translating news into a server's selected language.</p>

      <h2>4. Data Removal</h2>
      <p>Server administrators can disable modules at any time via <code>/setup-news disable</code> and <code>/setup-wipe disable</code>, or remove the Bot from the server. To request complete deletion of your server's stored configuration record, contact the Bot owner via our Top.gg listing.</p>
    </div>`
  );
}

export function startHealthServer(getState) {
  const server = http.createServer((req, res) => {
    const url = req.url?.split('?')[0] || '/';
    const state = getState ? getState() : {};

    if (url === '/health') {
      const payload = {
        status: 'ok',
        service: 'robrun-alerts',
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        ...state,
      };
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(payload));
      return;
    }

    if (url === '/' || url === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderHomePage(state));
      return;
    }

    if (url === '/terms' || url === '/tos') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderTermsPage());
      return;
    }

    if (url === '/privacy') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderPrivacyPage());
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Not Found' }));
  });

  server.listen(config.port, '0.0.0.0', () => {
    console.log(`[HTTP] Web & Health server listening on port ${config.port}`);
  });

  return server;
}
