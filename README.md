# Rime website

The website for Rime Client. Plain HTML and CSS with one small script, no build step.

| File | What it is |
| --- | --- |
| `index.html` | Home: real screenshots with numbered pins that explain every part (the game, the menu, four settings panels, the launcher, Rime Studio, waypoints and builderZ), how to start, quick answers, the tip jar |
| `changelog.html` | Every release, newest first |
| `thanks.html` | Where Stripe sends people after a tip |
| `404.html` | Shown for addresses that don't exist |
| `css/site.css` | All the looks |
| `js/config.js` | **The few things to fill in** (tip links, contact email, Discord, who makes Rime) |
| `js/site.js` | Fills in the config and the newest release from GitHub |
| `img/` | The logo, the link-preview picture and the screenshots the home page shows |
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

The version number, the download button and the changelog page all read the newest
release from `github.com/patarhd/rime-releases` in the visitor's browser. Publishing a release is enough; the
site needs no change.

The download button gives the newest release's `RimeSetup.exe`, or its zip if that release has no setup. The
"Start" steps and the "How do I install it?" answer each have a setup and a zip wording (`data-when="setup"` /
`data-when="zip"` in `index.html`); the page shows the one that matches the file.

## After changing css/ or js/

Browsers keep `css/site.css`, `js/config.js` and `js/site.js` for a day (the host's `.htaccess` above), but never
keep the pages. So every page asks for them with a number, like `?v=3`. When you change any of the three, raise that
number by one on all four pages (`index.html`, `changelog.html`, `thanks.html`, `404.html`), and visitors get the
new files straight away. Pictures are kept for 30 days: a changed picture gets a new file name.

## Still to fill in

All in `js/config.js`:

- **Downloads.** Until Rime is out to everyone, `downloadsOpen` is `false`: every Get Rime button says "Soon"
  and goes nowhere, and the changelog hides its link to GitHub. On release day set it to `true` (and raise the
  `?v=` number, see above); the buttons then give the newest release's file.
- **Tip jar.** Make a Payment Link in your Stripe account and paste it in. For one link where people type their
  own amount, use `tipLink`. For a few fixed amounts, make one link per amount and list them under `tips`.
  In each link's "After payment" settings, send people to `https://<your domain>/thanks.html`.
  Until a link is set, the button says "Opens soon".
- **Contact email.** Minecraft's rules for sites like this ask for a real way to reach whoever runs it.
- **Discord** invite link and **who makes Rime**, if you want them at the foot of the page.

## The pictures

Every picture on the home page is a real screenshot of Rime, saved as `.webp` in `img/`. To swap one, save the
new picture under the same name; if its size differs, update the `width` and `height` on its `<img>` in
`index.html`. Keep the desktop, the taskbar and gamertags out of them.

The numbered pins sit on top of the pictures of the game, the menu, the launcher and Rime Studio. Each pin has
its place written on it in `index.html` as a share of the picture's width and height, like
`style="--x: 49.6%; --y: 4.6%"`. If a new screenshot moves things around, move its pins to match. The key
beside each picture says what each number is; keep the two in step.

When a module is added, renamed or removed, check the numbers on the page: "26", and the group counts
(HUD 16, Visual 7, Utility 3) in the menu's key.
