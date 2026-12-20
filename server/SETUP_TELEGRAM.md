# SocialGrab server + Telegram bot: setup 🤖

> 🔒 Your bot token and WEBHOOK_SECRET go **only into Cloudflare**.
> Never put them in chat, in code or in a screenshot.

## 1. Create the bot (Telegram)
1. In Telegram, open **@BotFather** and send `/newbot`.
2. Name: `SocialGrab Admin`. Username: something that ends in `bot`, e.g. `socialgrab_admin_bot`.
3. BotFather gives you a **token**. Copy it to Notepad for now. 🔒 Don't send it to anyone.

## 2. Create the database (Cloudflare)
1. In dash.cloudflare.com, go to **Storage & Databases → D1 SQL Database → Create**.
2. Name: `socialgrab-db`, then click **Create**. There's no need to create tables yourself.

## 3. Create the Worker
1. Go to **Compute (Workers) → Workers & Pages → Create → Create Worker** (Start with Hello World).
2. Name: `socialgrab`, then click **Deploy**.
3. Click **Edit code**, delete everything there and paste all of `worker.js`, then click **Deploy**.

## 4. Connect the database
1. Go to Worker **socialgrab → Settings → Bindings → Add → D1 database**.
2. Variable name: `DB` (in capital letters), Database: `socialgrab-db`. Then click **Add Binding / Deploy**.

## 5. Add the secrets
Go to Worker **Settings → Variables and Secrets → Add**:

| Type | Name | Value |
|---|---|---|
| Secret | `BOT_TOKEN` | The token from BotFather |
| Secret | `WEBHOOK_SECRET` | Your own random text, 30+ characters, using only letters, numbers, `_` and `-` (e.g. `Kq83_zP...`). Write it down in Notepad. |

Then click **Deploy**.

## 6. Connect the bot
In your browser, open this (with your own link and WEBHOOK_SECRET):
```
https://socialgrab.YOURNAME.workers.dev/setup?key=YOUR_WEBHOOK_SECRET
```
It should show:
```
✅ Database tables: OK
✅ Telegram webhook: OK
✅ Bot menu: OK
```

## 7. Set OWNER_ID (makes the bot answer only you)
1. In Telegram, send `/start` to your bot. It replies **"Your Telegram ID is: 123456789"**.
2. In Cloudflare, go to **Settings → Variables and Secrets → Add**, Type **Text**, Name `OWNER_ID`, and enter that number as the Value. Then click **Deploy**.
3. Send `/start` to the bot again. It should show the list of commands ✅

## 8. Test
- `/stats` → 0 users for now (the panel isn't connected yet).
- `/announce Hello test` → then open `https://socialgrab.YOURNAME.workers.dev/v1/hello` in your browser and check that the message appears.
- `/unannounce` → removes the message.
- `/ad Test advert https://t.me/yourchannel` → `/ads` should show it with its number (#1).

## Commands
| Command | What it does |
|---|---|
| `/stats` | Users today, last 7 days, last 30 days and all time; new users; versions; Premiere years |
| `/announce <text> <link>` | Shows a message in every panel (max 500 characters, Amharic works). If you add a link (Telegram or a file), clicking the message opens it |
| `/unannounce` | Removes the message |
| `/setversion 0.5.0 <link>` | Shows an update notice to users on older versions |
| `/noversion` | Removes the update notice |
| `/status` | Shows what users see right now |
| `/myid` | Shows your Telegram ID |
| `/refresh 5` | How often open panels check for news (1–120 minutes, default 3) |

## Adverts 📣 (bar at the top of the panel)
| Command | What it does |
|---|---|
| `/ad <text> <link>` | Adds a new advert (max 150 characters). The link is optional. |
| Send a 📷 photo with the caption `/ad <text> <link>` | Adds an advert with a picture |
| `/ads` | Lists the adverts with their numbers and click counts |
| `/editad 2 <new text> <new link>` | Changes advert #2's text and/or link |
| Send a 📷 photo with the caption `/editad 2` | Replaces advert #2's picture |
| `/editad 2 nophoto` | Removes the picture |
| `/ads` → press **🗑 Delete** → **✅ Yes, delete** | The easiest way to delete an advert (no number needed) |
| `/delad 2` | Deletes advert #2 (or just `/delad` to show the buttons) |

- **Live:** open panels check for news every 3 minutes, and also when the user clicks into the panel. Anything you post appears without reopening the panel.
- Each time the panel opens it shows **one advert**; the next time it shows the next one. A newly posted advert appears right away.
- Clicking an advert opens its link in the browser, and the click count shows up in `/ads`.
- The top bar only appears when there's an update notice, an announcement or an advert. Otherwise it stays hidden.

> ⚠️ For the buttons to work, open `/setup?key=...` once more after pasting the new worker.js.

## Free plan limits (enough for us)
- Workers: 100,000 requests per day. With `/refresh 3` that is enough for about 500-700 people using it each day. If users grow, increase it with `/refresh 10`.
- D1: 100,000 writes and 5 million reads per day. Each user is written at most once a day.
- Only a random ID is stored: no names, IP addresses or links. 🔒
