# Installing the SEO checker on seo.saasnudge.com

saasnudge.com is hosted on Hostinger, so the simplest setup is a Hostinger
subdomain: no Git, no other service. It takes about 15 minutes, plus up to an
hour for the SSL certificate.

## What you upload

`seo-saasnudge-upload.zip`, built with `SITE_URL=https://seo.saasnudge.com/`:

| File           | What it does                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------------ |
| `index.html`   | The whole tool (one file)                                                                              |
| `og-image.jpg` | The picture shown when someone shares the link                                                         |
| `robots.txt`   | Lets search engines in and points them to the sitemap                                                  |
| `sitemap.xml`  | Lists the page for Google                                                                              |
| `.htaccess`    | Forces HTTPS, sends any other address to seo.saasnudge.com, compresses the page, adds security headers |

To rebuild it yourself:

```bash
SITE_URL=https://seo.saasnudge.com/ npm run build
```

Then zip everything in `dist/`, including the hidden `.htaccess`.

## Option A: Hostinger (recommended)

### 1. Create the subdomain

1. Log in to **hPanel** → **Websites** → **Manage** next to saasnudge.com.
2. In the left menu open **Domains → Subdomains**.
3. Type `seo` in the subdomain box. Leave "Custom folder" unticked (Hostinger
   creates a `seo` folder for it). Click **Create**.

If saasnudge.com uses Hostinger's nameservers (the default), Hostinger adds
the DNS record for you. If your DNS is somewhere else, such as Cloudflare, add
an **A record**: name `seo`, value the same IP address as your main `@` record.

### 2. Upload the files

1. Go to **Files → File Manager**.
2. Open `public_html/seo`, the folder Hostinger just created. The path in
   hPanel can also look like `domains/saasnudge.com/public_html/seo`.
3. Delete any placeholder file in it (for example `default.php`).
4. Click **Upload**, choose `seo-saasnudge-upload.zip`, then right-click the zip
   → **Extract** → extract into the current folder. Delete the zip afterwards.
5. Check that `.htaccess` is there. File Manager hides dotfiles unless you
   turn on **Show hidden files** in its settings.

### 3. Turn on HTTPS

1. hPanel → **Security → SSL**.
2. Find `seo.saasnudge.com` and click **Install SSL** (free). It can take up to
   an hour to become active.

Until the certificate is active the page may show a security warning. That's
normal; just wait.

### 4. Test it

- Open **https://seo.saasnudge.com**, click **Load sample**, and check that
  both scores appear.
- Open **https://saasnudge.com/seo/**: it should redirect to
  https://seo.saasnudge.com/.
- Open http://seo.saasnudge.com (no "s"): it should switch to https.
- Your main site should work exactly as before.

### 5. Tell Google

1. In **Google Search Console**:
   - If you have a **Domain property** for saasnudge.com, it already covers the
     subdomain. Go to **Sitemaps** and submit
     `https://seo.saasnudge.com/sitemap.xml`.
   - If you only have a URL-prefix property for `https://saasnudge.com/`, add a
     new property for `https://seo.saasnudge.com/`. Verify it with the HTML tag
     method by asking for a rebuild with the tag, or with the DNS method in
     hPanel. Then submit the sitemap.
2. Use **URL Inspection** on `https://seo.saasnudge.com/` → **Request indexing**.

### 6. Link the two sites

- Add "Free SEO Checker" to the SaaSNudge menu or footer, pointing to
  https://seo.saasnudge.com/.
- Mention it in related posts, for example in a "Before you publish" box.

These links help Google connect the tool to your main site, and send readers
to it.

## Updating later

Rebuild with the same `SITE_URL`, then upload the new `index.html` over the old
one in `public_html/seo`. Keep the other files. The `.htaccess` tells browsers
to check for a new version each visit, so visitors get the update straight away.

## Option B: Cloudflare Pages (automatic updates from GitHub)

Choose this if you want every push to GitHub to go live automatically.

1. Cloudflare dashboard → **Workers & Pages → Create → Pages → Connect to
   Git** → pick `zubairjamil/seo-check`.
2. Build command `npm run build`, output directory `dist`.
3. **Settings → Environment variables**: add `SITE_URL` =
   `https://seo.saasnudge.com/`. Deploy.
4. **Custom domains → Set up a custom domain** → `seo.saasnudge.com`.
   Cloudflare shows the record to add. In Hostinger hPanel → **Domains → DNS
   / Nameservers**, add a **CNAME**: name `seo`, target
   `<your-project>.pages.dev`.
5. Cloudflare issues the SSL certificate automatically. Then follow steps 4–6
   above.

Cloudflare ignores `.htaccess`; it compresses pages and forces HTTPS by itself.
