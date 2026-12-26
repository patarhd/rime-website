# Rime website

The website for Rime Client. Plain HTML and CSS with a few small scripts, no build step.

| File | What it is |
| --- | --- |
| `index.html` | Home, in the look of Rime's launcher: the switches with their real settings, the shader from day to night, replays, the launcher and quick answers |
| `menu.html` | Try the menu: a copy of Rime's menu and HUD that works on the page. `menu.html#minimap` opens with that module on and its settings out |
| `changelog.html` | Every release, newest first |
| `thanks.html` | Where a buyer lands after paying: their Rime key and the download |
| `mine.html` | Get Rime again: the download with a key, or the key by email |
| `account.html` | A buyer's own Rime: they sign in with Microsoft and see Rime+, their key and download, and link Discord |
| `keys.html` | The private list of keys, for the person who runs Rime. The only way in is `/keys` in Discord |
| `terms.html`, `refunds.html`, `privacy.html` | What a buyer agrees to, when they get their money back, and what is kept about them |
| `404.html` | Shown for addresses that don't exist |
| `css/site.css`, `css/menu.css`, `css/launcher.css`, `css/account.css` | All the looks; the second is only for `menu.html`, the third only for the launcher on the home page, the fourth for `account.html` and `keys.html` |
| `js/config.js` | **The few things to fill in** (early access, downloads, contact email, Discord, X, who makes Rime) |
| `js/modules.js` | Every module: name, group, sentence, and its settings with their names and starting values |
| `js/site.js` | Fills in the config and the newest release from GitHub, and moves the side panel's light |
| `js/home.js` | Home's list of switches and the sun you can drag |
| `js/launcher.js` | The launcher you can try on the home page. Nothing in it starts anything; its player counts, worlds and replays are examples |
| `js/menu.js` | What each module does on `menu.html` |
| `js/get.js` | What `thanks.html` and `mine.html` do |
| `js/account.js`, `js/keys.js` | What `account.html` and `keys.html` do |
| `api/` | The pages behind early access, in PHP: payments, keys, and Rime's files for those with a key (see below) |
| `img/` | The logo, the link-preview picture and the screenshots |
| `robots.txt`, `sitemap.xml` | For search engines |

## How it gets to rimeclient.com

The site lives on Enzonix hosting. The host keeps a copy of this repository and copies its files into the
website's folder each time it pulls. GitHub tells the host about every push to `main`, so an update is just:
commit and push. It is live a few seconds later.

If a push ever doesn't show up, press "Pull & deploy" by hand: Enzonix panel, the hosting service, Git.
Files deleted from this repository stay on the host until they are removed there.

The website's folder on the host has its own `.htaccess`, managed there and never overwritten from here.
These lines sit at the top of it:

```
ErrorDocument 404 /404.html
Options -Indexes
<IfModule mod_expires.c>
  ExpiresActive On
  ExpiresByType text/html "access plus 0 seconds"
  ExpiresByType text/css "access plus 1 day"
  ExpiresByType application/javascript "access plus 1 day"
  ExpiresByType text/javascript "access plus 1 day"
  ExpiresByType image/webp "access plus 30 days"
  ExpiresByType image/png "access plus 30 days"
  ExpiresByType image/svg+xml "access plus 30 days"
</IfModule>
```

## Look at it on this computer

```
python -m http.server 8000
```

Then open http://localhost:8000.

## What updates by itself

The version number and the changelog read the newest release from `github.com/patarhd/rime-releases` in the
visitor's browser. Publishing a release is enough for those. The three lines under "What's new" on the home page
are written by hand. So are the version at the top of `js/modules.js` (the try-menu and the try-launcher read it), and the news
lines, the version before it and the list of Minecraft versions at the top of `js/launcher.js`. The list in `changelog.html` shows
only when GitHub can't be reached; give it the new version too.

## After changing css/ or js/

Browsers keep the files in `css/` and `js/` for a day (the host's `.htaccess` above), but never keep the pages. So
every page asks for them with a number, like `?v=9`. When you change any of them, raise that number by one on
every page, and visitors get the new files straight away. Pictures are kept for 30 days: a changed picture gets a
new file name.

## Early access

In `js/config.js`, `earlyAccess` holds the price, the Stripe payment link and the switch:

- While `open` is `false` or `link` is empty, every button says "Coming soon" and leads to the price on Home.
- With `open: true` and a link that starts with `https://buy.stripe.com/`, they say "Get early access" and open
  Stripe's own payment page. Nobody types card details on this site.
- In Stripe, the payment link sends buyers to `https://rimeclient.com/thanks.html?session_id={CHECKOUT_SESSION_ID}` afterwards.

A payment link is meant to be public. A Stripe **key** is not: never put one in this repository, it is public.

### Keys and the download (`api/`)

Needs PHP 8.1 or newer with `pdo_sqlite`, `openssl` and `curl`. Secrets, the list of orders and Rime's files are in a
folder beside the website's, `rime-private`, which is not in this repository and has no web address. Until
`php public_html/api/tool.php start` has made it, every page in `api/` answers that early access is closed.

| File | What it does |
| --- | --- |
| `api/stripe.php` | Stripe tells it of payments, refunds and disputes |
| `api/claim.php` | Gives a buyer their key on the thank-you page, after asking Stripe about the payment |
| `api/setup.php` | Sends RimeSetup with the key in the file's name |
| `api/open.php` | Rime asks it each time it opens, and gets a signed pass for a day |
| `api/file.php` | Hands Rime's update files to those with a key |
| `api/find.php` | Emails a lost key to the address it was bought with |
| `api/account.php` | Behind `account.html` |
| `api/bot.php` | Rime's Discord bot asks it: claiming Rime+, and what `/keys` does |
| `api/keys.php` | Behind `keys.html` |
| `api/owner.php` | What the last two share: what can be seen and done with a key. Lists hold only its last four signs; the whole one comes when asked for (`key`), at most 30 in an hour, and that is written down. The person who runs Rime opens `keys.html` from Discord, or from `account.html` once `tool.php owner KEY` has said which Microsoft account is theirs |
| `api/voice.php` | Rime's Proximity Chat asks it for signed notes: that this player may use the voice service, and whose program it is, without a name in them. It stays shut until `voice_setup.php` has been run |
| `api/voice_lib.php` | What it shares with the next one |
| `api/voice_setup.php` | For the host's Terminal: `php public_html/api/voice_setup.php <address> <fingerprint>` tells the site where the voice service is, and makes the key that signs its notes |
| `api/lib.php` | What they all share |
| `api/tool.php` | For the host's Terminal: `start`, `check`, `mail`, `send`, `gift`, `list`, `show`, `reset`, `clear`, `stop`, `allow`, `unlink`, `bot`, `owner` |

Email goes out through the mailbox `keys@rimeclient.com`, whose password is `mail_password` in `rime-private/config.php`.
The web server's own mail is not used: the domain's SPF record tells the world to refuse it.

### Discord

The bot is in a folder of its own, not in this repository. It makes itself a secret the first time it starts, and shows
that secret's SHA-256. `php public_html/api/tool.php bot <that number>` lets it in; `bot off` shuts it out, together with
everyone on `keys.html`. The secret itself never leaves the bot.

`account.html` signs people in with the same Microsoft application as the launcher (`RIME_AT_MICROSOFT` in `api/lib.php`),
which needs `https://rimeclient.com/account.html` among its redirect addresses, as a single-page application. Linking
Discord uses Rime's own application there (`DISCORD_APP`), with the same address among its redirects and "Public Client"
on. Neither needs a secret here.

To try a purchase in Stripe's sandbox, set `'live' => false` in `config.php`: the `sandbox_stripe_key`,
`sandbox_webhook_secret` and `sandbox_payment_link` lines are then used in place of the live three. A key bought in the
sandbox stops working once `'live'` is `true` again.

`downloadsOpen` is a separate switch: `true` shows the changelog's link to every release on GitHub.

## When a module is added, renamed or removed

1. Change `js/modules.js`.
2. Add its settings sheet as `img/s-<id>.webp` (524 x 934) and its round icon as `img/i-<id>.webp` (74 x 74). A sheet that
   has changed keeps its name: the page asks for it by Rime's version, so no browser shows its old copy.
3. In `js/menu.js`, say what it does on the picture.
4. Check the numbers in the text ("33 switches") and the list in words at the foot of `menu.html`.

## The pictures

Every picture is from Rime or from Minecraft with Rime, saved as `.webp` in `img/`. The `try-*` ones are the scene
behind `menu.html`: the same spot by day and night, with and without the shader, with the crosshair painted out so
that the page can draw its own. Keep the desktop, the taskbar, gamertags and other players' names out of them.
