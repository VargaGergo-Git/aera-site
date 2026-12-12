#!/usr/bin/env python3
"""App Store landing pages shared by site buttons and outreach campaigns."""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COPY = {
    "en": {"lang": "en", "store": "https://apps.apple.com/app/id6762456252"},
    "hu": {"lang": "hu", "store": "https://apps.apple.com/hu/app/id6762456252"},
    "de": {"lang": "de", "store": "https://apps.apple.com/de/app/id6762456252"},
}
CF_BEACON = "4fc0403d67364f1ab92526387bdd0b81"
APPSTORE_PT = "128795793"

GET_PLACES = ("nav", "hero", "engine", "planner", "flyover", "closing", "footer",
              "sec-normal", "sec-today", "sec-share", "sec-sleep", "sec-route", "sec-age",
              "sec-plans", "sec-faq",
              "shelf")


def campaign(url, ct):
    """The store URL with Apple's campaign tags (provider token, campaign, mt=8)."""
    return url.split("?")[0] + ("?pt=%s&ct=%s&mt=8" % (APPSTORE_PT, ct) if APPSTORE_PT else "")


GET_TEXT = {"en": ("Aera on the App Store", "Open Aera on the App Store"),
            "hu": ("Aera az App Store-ban", "Tovább az App Store-ba"),
            "de": ("Aera im App Store", "Aera im App Store öffnen")}


# Inside the Facebook, Instagram, Messenger or Threads app, the page can't count on the jump to
# the App Store: the app's own browser may hold it, or show Apple's web page. So it shows a big
# button too (a tap always hands over), then tries the jump as usual. (Dot's idea 6, 2 Dec 2026.)
GET_IAB = {"en": ("Open in the App Store", "If the App Store didn't open by itself, tap the button."),
           "hu": ("Megnyitás az App Store-ban", "Ha az App Store nem nyílt meg magától, koppints a gombra."),
           "de": ("Im App Store öffnen", "Falls sich der App Store nicht von selbst öffnet, tippe auf den Button.")}


GET_DESK = {
    "en": ("Aera is an iPhone app", "Point your iPhone's camera at the code to open Aera in the App Store.",
           "Or open the App Store page", "Free to start. No account."),
    "hu": ("Az Aera iPhone-alkalmazás", "Irányítsd rá az iPhone-od kameráját, és megnyílik az Aera az App Store-ban.",
           "Vagy nyisd meg az App Store-oldalt", "Ingyen letölthető. Regisztráció nélkül."),
    "de": ("Aera ist eine iPhone-App", "Richte die Kamera deines iPhones auf den Code, dann öffnet sich Aera im App Store.",
           "Oder öffne die App-Store-Seite", "Kostenlos, ohne Konto."),
}


def get_page(store, lang, ct, ppid=None):
    """One forwarding page, out of search. On an iPhone or iPad it goes on to that language's
    App Store page with the campaign tags. Anywhere else (a computer, an Android phone) the
    App Store cannot install an iPhone app, so the page stays and shows a code to scan with
    the iPhone; the scan opens this same page there, which counts the path again and goes on.
    Without JavaScript it goes straight on, as before."""
    url = campaign(store, ct)
    if ppid:  # an Apple-approved custom product page for this channel
        url += ("&" if "?" in url else "?") + "ppid=" + ppid
    title, link = GET_TEXT.get(lang, GET_TEXT["en"])
    d_title, d_line, d_link, d_fine = GET_DESK.get(lang, GET_DESK["en"])
    i_btn, i_line = GET_IAB.get(lang, GET_IAB["en"])
    beacon = ('<script defer src="https://static.cloudflareinsights.com/beacon.min.js" '
              "data-cf-beacon='{\"token\": \"%s\"}'></script>" % CF_BEACON) if CF_BEACON else ""
    return """<!doctype html>
<html lang="%(lang)s"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>%(title)s</title>
<link rel="icon" href="/assets/icon-180.png">
<noscript><meta http-equiv="refresh" content="0; url=%(url)s"></noscript>
<script>
// iPhone or iPad: on to the App Store after a moment, so the Cloudflare beacon can count
// the tap first (go anyway at 1.5 s). Anything else: stay, and show the scan code.
(function () {
  var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) {
    if (/FBAN|FBAV|FB_IAB|FBIOS|Instagram|Messenger|Barcelona/.test(navigator.userAgent)) document.documentElement.className = 'iab';
    var go = function () { location.replace(%(js)s); };
    addEventListener('load', function () { setTimeout(go, 400); });
    setTimeout(go, 1500);
    return;
  }
  document.documentElement.className = 'desk';
  addEventListener('DOMContentLoaded', function () {
    import('/plan/qr.mjs').then(function (m) {
      document.getElementById('code').innerHTML = m.qrSvg(location.origin + location.pathname, { dark: '#173c30', light: '#ffffff' });
    });
  });
})();
</script>
%(beacon)s
<link rel="stylesheet" href="/assets/home/install.css">
</head><body><p class="go"><a href="%(url)s">%(link)s</a></p>
<main class="iabp"><div class="land"><img src="/assets/icon-180.png" width="72" height="72" alt=""></div><h1>Aera</h1><p>%(i_line)s</p><a class="btn" href="%(url)s">%(i_btn)s</a></main>
<main class="panel"><div class="land"><img src="/assets/icon-180.png" width="72" height="72" alt=""></div><h1>%(d_title)s</h1><div id="code" role="img" aria-label="%(d_line)s"></div><p>%(d_line)s</p><p><a href="%(url)s">%(d_link)s</a></p><p class="fine">%(d_fine)s</p></main>
</body></html>
""" % {"title": title, "link": link, "lang": lang, "url": url.replace("&", "&amp;"), "js": json.dumps(url), "beacon": beacon,
       "d_title": d_title, "d_line": d_line, "d_link": d_link, "d_fine": d_fine, "i_btn": i_btn, "i_line": i_line}


def write_get_pages():
    """get/<place>/<lang>/index.html for every store button, plus get/index.html
    for a bare /get/ (English store). Site buttons get ct=site-<place>-<lang>;
    the outside channels already in get/ (list-, mail-, post-) get <place>-<lang> and
    their custom product page from outreach_links.json "pages", as build_outreach_links
    gives them (site buttons keep the default listing)."""
    with open(os.path.join(ROOT, "scripts", "outreach_links.json"), encoding="utf-8") as f:
        pages = json.load(f).get("pages", {})
    places = list(GET_PLACES) + sorted(
        d for d in os.listdir(os.path.join(ROOT, "get"))
        if d not in GET_PLACES and os.path.isdir(os.path.join(ROOT, "get", d)))
    for c in COPY.values():
        for place in places:
            ct = ("site-%s-%s" if place in GET_PLACES else "%s-%s") % (place, c["lang"])
            assert len(ct) <= 40 and re.fullmatch(r"[a-z0-9-]+", ct), ct
            ppid = None if place in GET_PLACES else (
                pages.get(place, {}).get(c["lang"]) or pages.get("*", {}).get(c["lang"]))
            d = os.path.join(ROOT, "get", place, c["lang"])
            os.makedirs(d, exist_ok=True)
            with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
                f.write(get_page(c["store"], c["lang"], ct, ppid))
    with open(os.path.join(ROOT, "get", "index.html"), "w", encoding="utf-8") as f:
        f.write(get_page(COPY["en"]["store"], "en", "site-get-en"))


if __name__ == "__main__":
    write_get_pages()
