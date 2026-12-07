# Rime website

The website for Rime Client. Plain HTML and CSS with one small script, no build step.

| File | What it is |
| --- | --- |
| `index.html` | Home: the top, "What's in it?", the tip jar |
| `changelog.html` | Every release, newest first |
| `thanks.html` | Where Stripe sends people after a tip |
| `404.html` | Shown for addresses that don't exist |
| `css/site.css` | All the looks |
| `js/config.js` | **The few things to fill in** (tip links, contact email, Discord, who makes Rime) |
| `js/site.js` | Fills in the config and the newest release from GitHub |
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

The version number, the "what's new" card, the download button and the changelog page all read the newest
release from `github.com/patarhd/rime-releases` in the visitor's browser. Publishing a release is enough; the
site needs no change.

## Still to fill in

All in `js/config.js`:

- **Tip jar.** Make a Payment Link in your Stripe account and paste it in. For one link where people type their
  own amount, use `tipLink`. For a few fixed amounts, make one link per amount and list them under `tips`.
  In each link's "After payment" settings, send people to `https://<your domain>/thanks.html`.
  Until a link is set, the button says "Opens soon".
- **Contact email.** Minecraft's rules for sites like this ask for a real way to reach whoever runs it.
- **Discord** invite link and **who makes Rime**, if you want them at the foot of the page.

And one picture:

- The middle card under "What's in it?" is a drawing. To show the real shader, save a screenshot as
  `img/shader.webp` (about 680 by 440) and, in `index.html`, replace the `<svg>...</svg>` inside
  `<div class="pic pic-shader">` with `<img src="img/shader.webp" alt="">`.

## Rules this site keeps

- Says plainly that it is not an official Minecraft product.
- No cheats, and no wording that suggests any.
- Tips unlock nothing in the game.
- Card details never touch the site: paying happens on Stripe's own page.
