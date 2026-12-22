# Go-live checklist

The build is finished and passing. Work through this in order — step 2 is the
one that can cost you traffic if skipped.

---

## 1. Point the environment at the real domain

In Coolify → Environment Variables:

| Key | Value | Build variable? |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://eco-ticksolutions.ca` — **no www** | **Yes** |
| `NEXT_PUBLIC_GTM_ID` | `GTM-5G97FBRL` (defaults to this) | **Yes** |
| `NEXT_PUBLIC_GA4_ID` | **leave blank if GA4 lives inside GTM** | **Yes** |
| `GOOGLE_PLACES_API_KEY` | Places API (New) key, IP-restricted | No |
| `SMTP_HOST` | `smtp.gmail.com` | No |
| `SMTP_PORT` | `465` | No |
| `SMTP_USER` | `info@eco-ticksolutions.ca` | No |
| `SMTP_PASS` | Google **App Password** — see below | No |
| `QUOTE_NOTIFY_EMAIL` | leave unset — the office list is in `src/lib/mail.ts` | No |
| `QUOTE_FROM_EMAIL` | `info@eco-ticksolutions.ca` | No |

`NEXT_PUBLIC_*` must be ticked as build variables or every canonical URL and
sitemap entry points at the wrong domain. Redeploy after changing them.

---

## 1b. Domain and TLS

Canonical host is **`https://eco-ticksolutions.ca`** — no www. `src/middleware.ts`
issues 308 redirects for www and for http, so all four combinations land on one
URL. Verified: www→non-www, http→https, both-wrong→correct, and paths with query
strings preserved.

**In Coolify:**

- Add **both** `eco-ticksolutions.ca` and `www.eco-ticksolutions.ca` as domains.
  The app can only redirect www if the proxy actually accepts it — if www is not
  configured there, visitors get a certificate error before Node sees anything.
- Enable **Force HTTPS** / **Redirect to HTTPS**. The middleware is a safety net;
  TLS should terminate at the proxy so the first request never travels in clear.
- Make sure the TLS certificate covers both hosts.

DNS: an A record for the apex and a CNAME for www, both pointing at the server.

`Strict-Transport-Security` is set with a two-year max-age. Once a browser has
seen it, http is not attempted again for that host.

## 2. Redirects — do this BEFORE the domain switches

`next.config.ts` has an empty `redirects()`. Right now that is correct, because
nothing has moved yet. The moment this site replaces the current
eco-ticksolutions.ca, every URL Google already has indexed that does not exist
here will start returning 404, and those rankings go with it.

**What to do:**

1. Google Search Console → the existing property → **Indexing → Pages** →
   export the indexed URL list. Also worth pulling **Performance → Pages**
   sorted by clicks, so you know which ones actually matter.
2. For each old URL, decide the closest equivalent here. Most will map cleanly:
   an old "tick control" page → `/residential-tick-control`, an old "about"
   → `/about`, and so on.
3. Add them to `next.config.ts`:

```ts
async redirects() {
  return [
    { source: "/old-path", destination: "/residential-tick-control", permanent: true },
    // one line per old URL
  ];
},
```

`permanent: true` emits a 308, which passes ranking signal. Anything with no
sensible equivalent can point at `/` — a redirect to the homepage beats a 404.

4. Deploy the redirects in the **same** release as the domain switch, not after.

If the current site has no meaningful search traffic, skip this. Check first
rather than assume.

---

## 3. Post-launch, same day

- Search Console → add the property → **submit `/sitemap.xml`** (24 URLs).
- Spot-check `https://www.eco-ticksolutions.ca/sitemap.xml` renders and every
  URL uses the real domain, not the Coolify preview host.
- Walk the quote form end to end on a real phone. Confirm the email arrives at
  `info@`, that the subject carries the reference, and that hitting **Reply**
  addresses the customer rather than the website.
- Note the reference on the thank-you page and check it matches the email
  subject.
- In GA4, set `/thank-you` as a conversion destination — it is a distinct URL
  precisely so it can be used that way.
- Click a `tel:` link on a phone and confirm it dials **(613) 539-1472**.
- Run Lighthouse on the live homepage. Fix real findings; ignore score-chasing.

---

## 4. Known items, none blocking

**New requests are announced by Jobber, not by this site.** The live quote form
is Jobber's (`jobberForm` in `src/content/site.ts`). Jobber emails one chosen
person, or every admin user if the reply-to for requests is left as the sender:
Settings > Emails & Text Messages > Email Reply Settings. The four-mailbox list
below applies only to the site's own form, which no page shows at the moment.

**Quote emails go to four mailboxes** — `info@`, `shawn@`, `admin@` and
`edward@eco-ticksolutions.ca` — listed in `QUOTE_OFFICE_RECIPIENTS` in
`src/lib/mail.ts`. To add or remove someone, edit that list and redeploy.
`QUOTE_NOTIFY_EMAIL` is only for redirecting leads (a staging test inbox); if it
still holds the old three-address list, it is treated as out of date and all
four mailboxes receive the lead. Reply-to is the customer, so Reply in Gmail
addresses them.

**Use Resend, not SMTP.** Hetzner blocks outbound SMTP ports (25, 465, 587) by
default, which is why an App Password produced `Connection timeout` rather than
an authentication error — the connection never opened, so the credentials were
never tested. No credential change fixes a filtered port.

Two ways forward:

1. **Set `RESEND_API_KEY`** (recommended). Resend sends over HTTPS on 443, which
   no host blocks. Sign up, verify `eco-ticksolutions.ca` as a sending domain by
   adding the DNS records they give you, and set the key. **This does not move
   your mailboxes off Google** — receiving stays exactly where it is and your MX
   records are untouched. Only the outbound path changes.
2. **Ask Hetzner to unblock outbound SMTP**, then keep the `SMTP_*` values. They
   usually grant this after the account has some history.

Whichever you choose, run this on the server to confirm before testing the form:

```bash
pnpm mail:test you@example.com
```

It reports which transport is configured, probes ports 465, 587 and 25, and
sends one real message if the path is open. It also flags an `SMTP_PASS` that is
not 16 characters, since a Google App Password always is.

**Set the credentials before driving traffic.** Quote submissions email
`info@eco-ticksolutions.ca`, with reply-to set to the customer — so hitting
Reply in Gmail goes to them, not back to the website.

Because Eco-Tick email is on Google, use the SMTP route:

1. The Google account for `info@eco-ticksolutions.ca` needs **2-step
   verification** enabled.
2. Go to **myaccount.google.com → Security → App passwords** and generate one.
3. Put that 16-character value in `SMTP_PASS`. It is not the account password,
   and the account password will not work here.
4. Redeploy and submit a test enquiry.

Google Workspace allows roughly 2,000 messages a day on this route, far beyond
what a quote form will produce. If you would rather not manage SMTP credentials,
set `RESEND_API_KEY` instead and leave the `SMTP_*` values blank — the code
picks whichever is configured.

With neither set, the lead is still validated, given a reference and written to
the server log, so nothing is lost — but nobody is notified.

**Truck photography still shows 613-371-3785 in four images.** The large tailgate
shot was retouched successfully and now reads 1-888-912-5152; it holds the Fleet
section's main tile. Two more attempts were reverted for looking worse than the
originals. See `IMAGE-BRIEF.md` for exactly what to request as replacements.

**Founder photo is 330x328.** Fine as the inset it currently is. A camera
original would let it carry the About page properly.

**No review stars in search results.** `AggregateRating` schema needs your
Google Business Profile review count and average, with ratings visible on the
page. Worth doing — star ratings measurably lift click-through.

**Privacy and terms** are factually accurate to what the site does, but worth
ten minutes of your lawyer's time before launch.

---

## 4a. Google Tag Manager

Container `GTM-5G97FBRL` is live on every prerendered page: the loader in
`<head>`, the noscript iframe at the top of `<body>`. It is the site's only
container and already holds the GA4 and Google Ads tags; do not add a second
Google tag or container alongside it.

**Do not also set `NEXT_PUBLIC_GA4_ID` if your GTM container holds a GA4 tag.**
That is two libraries reporting to the same property, and every pageview counted
twice — which reads as growth rather than a bug, so it can run unnoticed for
months. Pick one place to configure GA4. The code logs a warning to the server
log if it sees both.

### Your form events are already in dataLayer

`lib/analytics.ts` pushes to `window.dataLayer`, which is exactly what GTM
consumes. These are available as Custom Event triggers in the container with no
further code:

| Event | Fires when |
|---|---|
| `quote_started` | First click or tab into the Jobber quote form |
| `quote_submitted` | Never, while the Jobber form is live. The site's own form fires it (GTM-SETUP.md, section 4) |
| `phone_clicked` | Any `tel:` link, with a `location` parameter |
| `email_clicked` | Any `mailto:` link |
| `service_cta_clicked` | CTA buttons, with a `location` parameter |

With the site's own form, `quote_submitted` is the one to mark as a conversion. `/thank-you` also works as
a destination trigger if you prefer a URL-based goal.

## 4d. Photography — all real now

Every photograph on the site is a frame from Eco-Tick's own drone and phone
footage: the real truck, real technicians, real properties. The AI-generated set
is deleted from the repository.

13 frames, each the sharpest in a ±0.6s window around its moment (video frames
blur easily under motion). Sources:

| Clip | Resolution | Used |
|---|---|---|
| Two DJI drone flights | 4K | 6 frames — aerials, hero, truck from above |
| `IMG_7386.MOV` | 4K | 4 frames — technician spraying, waterfront |
| `IMG_7354`, `IMG_7401` | 720p | 3 frames — spray reaching the canopy |
| `IMG_7353` | 720p | not used — POV frames only, nothing distinct |
| Four `*_Copy.mov` | 568×320 | not used — too small for any slot |

The 720p frames are 1280px wide and sit in cards and inline figures, never in a
full-width hero.

**The real truck carries 613-539-1472**, the original business number, on its
door — legible in the commercial tier photo. That is your actual vehicle, so I
have not retouched it; faking a genuine photo is the opposite of the point. If
that number still rings through, it is harmless. If it has been retired, it is
worth knowing it is on the truck itself, not just in the photo.

### Still without a real photo

- **Tick and mosquito close-ups.** The AI macros are removed from the guides.
  A pest-identification guide is exactly where an anatomically wrong generated
  tick gets spotted. Licensed real photography, or your own macro shots, would
  restore them.
- **A commercial property.** The commercial tier uses the truck on a wooded
  property. Footage from the Ivy Lea KOA would fit far better.

Drop new frames into `public/images/eco-tick/real/` and add them to
`src/content/images.ts`.

## 4e. Quoting is now remote

The confirmation email says quotes are prepared from property details **without
an in-person visit**. The site previously promised the opposite in 19 places —
"nothing is priced until we have walked the ground," "book a free assessment,"
"we will walk the ground with you." All are now aligned to remote quoting, and
the thank-you page mirrors the email's two steps.

The **How It Works** process still describes a technician assessing the property
— that is the treatment visit, which still happens, not the quote.

## 4b. If something is not working

**Autocomplete shows no suggestions.** Check the Coolify logs — the route prints
Google's own response, which names the actual problem. Known causes:

- `400 INVALID_ARGUMENT: Invalid circle.radius` — the location bias exceeded
  Google's 50,000m maximum. Fixed, and now asserted at boot so it cannot recur
  silently.
- `403` — the Cloud project has the older **Places API** enabled instead of
  **Places API (New)**.
- `403` with no detail — the key carries an **HTTP-referrer** restriction. That
  cannot work: the call is server to server and sends no referrer. Restrict by
  **IP address** instead.

**`Internal: NoFallbackError` on /blog/[slug].** Was `dynamicParams = false`,
which left Next with no fallback when a crawler requested a stale blog URL, so
it returned 500 instead of 404. Fixed — unknown slugs now render the real 404.

**Customer did not get a confirmation.** Two emails now go out per submission:
one to the office with reply-to set to the customer, and one to the customer
with their reference and what happens next. Both are logged separately —
`grep "customer mail"` and `grep "office mail"` to see each outcome. If both say
`logged`, no transport is configured; if both say `failed`, see the SMTP note
above.

**Stale-deployment errors after a redeploy.** `Failed to find Server Action`,
`Unexpected end of form`, or `Cannot read properties of undefined (reading 'aa')`
appear when a browser tab is still running JavaScript from the previous build
and posts to chunk names that no longer exist. Harmless, and a hard refresh
clears it. If you see it during testing, reload before concluding something is
broken.

**Quote form hangs on "Sending…".** It cannot any more — mail is dispatched
without blocking the response, which now returns in around 100ms regardless of
whether SMTP is reachable. If mail is not arriving, `grep "\[mail\]"` in the
logs gives the reason. `Invalid login` almost always means an account password
was used where an App Password is required.

**`TypeError: Cannot read properties of undefined (reading 'b')`.** This was
nodemailer being processed by the bundler. `serverExternalPackages` in
`next.config.ts` fixes it; if it reappears, confirm that line survived.

## 4c. Consent

The "Stay connected with Eco-Tick Solutions" checkbox is **required** — the form
will not advance without it, and `/api/quote` returns 422 if it is missing or
false. It is unchecked by default, and the value is stored on every lead as the
record of agreement.

One thing worth knowing: the message bundles service updates and appointment
reminders together with promotional offers. Those are treated differently under
CASL — a customer who asked you for a quote can be contacted about that quote
regardless, whereas promotional messages need express consent. Splitting them
into a required service-contact tick and an optional offers tick would keep the
hard requirement you want on the part that justifies it. Say the word and it is
a small change.

## 5. Every deploy from here

```bash
pnpm install
pnpm lint
pnpm typecheck
pnpm build
pnpm audit:site
git add . && git commit -m "..." && git push
```

`pnpm audit:site` gates on accessibility, metadata and structured data across
every prerendered page. It already caught a duplicated title suffix that would
have shipped on 25 pages. Keep it in the loop.
