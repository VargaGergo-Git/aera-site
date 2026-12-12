# Aera website

## Where to make changes

Edit the [English homepage](../index.html) and the nine [translation folders](locales/). The [edition builder](build_editions.py) writes all ten homepages and their App Store links. Keep the `aera-site` marker. The [language table](journal/languages.py) owns public addresses, language codes and shared labels. Brazilian and European Portuguese have separate editions.

Use `home.json` for the homepage and `kit.json` for the press kit, Flyover and planner. Journal copy for English, Hungarian and German sits with the page builders and [journal sources](journal/). The seven other editions use `journal.json`. Keep the original English keys in sync. The [download template](build_home.py) also serves the separate outreach campaigns.

- [Home styles](../assets/home/site.css) set the colours, rounded type, motion and responsive layouts. [Shared controls](../assets/home/shell.js) handle the sky, menu and installation. [Home interactions](../assets/home/site.js) handle the app tour and player. Keep the controls usable with reduced motion and leave the article links visible without scripts.
- [App gallery](../assets/screens/) contains ten Aera screens per language, each in light and dark. They use fictional data from the iOS 27 capture of 18 November. Keep the numbers on the corresponding daily controls, graph, story, descriptions and [social previews](build_social.py) in sync.
- [Press](build_press.py) takes captions and previews from each homepage. The download includes six screens in both appearances per language, with full-size English PNGs from [the same capture](../assets/press/) and localized WebPs for the other nine editions.
- [Page layout](journal/layout.py) reuses the home navigation, footer and installation panel. Edit the two policy articles in each language inside `article.policy-text`. The [missing page](build_missing.py) keeps the 404 response at the original address.
- [Changelog](journal/releases.py) records public App Store dates in UTC and the corresponding iOS Git revisions. The builder writes a page, Atom feed and JSON archive for each language. Use public release dates. A commit date or the day an App Store record was created can be different.
- [Feature requests](requests_body.html) use the existing [worker](../worker/requests-worker.js). For interaction tests supply a local `window.FR_DEMO` before the page loads. A file preview has no live voting service.
- [Learn](build_library.py) and [Guides](build_guides_index.py) read the articles already on disk. Update articles, diagrams, citations, calculators and field notes in their individual HTML files. Keep each article’s language links reciprocal. [Reading layout](build_reader.py) refreshes the navigation around the existing main content. Historical field notes use the app’s earlier Field Guide translations. Some new guide editions are shorter than the original long articles.
- [Share link](../assets/reading/share.js) uses the page’s public canonical address. Keep the shared link free of search parameters, form values and results. The labels live in each language’s `kit.json`.
- The [route planner](../plan/index.html) supplies the English controls for [all planner editions](build_plan.py). Keep the planner and HRV calculator free of visit counters. Regenerate the maps with `python3 -B scripts/build_plan_styles.py` in the Aera workspace when the app’s map styling changes. It reads the app’s two MapLibre styles and keeps the [OpenFreeMap](https://openfreemap.org/quick_start/) map and credits.

## Rebuild and check

From the website repository, run the builders for the affected pages. After a shared header or footer change, use the whole list.

```sh
python3 -B scripts/build_editions.py
python3 -B scripts/link_notes_to_guides.py
python3 -B scripts/build_reader.py
python3 -B scripts/build_support.py
python3 -B scripts/build_whats_new.py
python3 -B scripts/build_film.py
python3 -B scripts/build_requests.py
python3 -B scripts/build_press.py
python3 -B scripts/build_library.py
python3 -B scripts/build_guides_index.py
python3 -B scripts/build_flyover.py
python3 -B scripts/build_plan.py
python3 -B scripts/build_missing.py
python3 -B scripts/build_policies.py
python3 -B scripts/build_discovery.py
python3 -B scripts/test_discovery.py
node scripts/test_requests.mjs
```

Discovery rebuilds the home structured data, [short index](../llms.txt), ten answer files and sitemap. It reads Git history for change dates, so use a full repository and run it once more after committing page changes. See [public discovery](../VERIFIED-BOTS.md).

## Link previews

Assign each new article to a subject in [covers.py](journal/covers.py) by its English page name. All translations follow the same subject. The 1280 × 720 previews use the web story, the current iPhone gallery and three drawings from the reading collections. Localized descriptions live in `home.json`. The landscape drawings contain no translated words and can be shared across languages. These images only appear in page metadata.

After changing an opening screen, illustration or example, rebuild the homepages and web story first. Then run `python3 -B scripts/build_social.py` with Python Playwright and Chrome and inspect the article previews and the ten 1200 × 630 home previews. Run the discovery checks again.

## Aera in a minute

The [interactive introduction](../film/index.html) uses nine illustrated examples. Play advances through them in one minute. Arrow keys, the scrubber and swipe let the reader choose a moment. Every example and its source link stays visible without JavaScript.

Edit the [scenes and their durations](build_film.py), each locale’s `home.json` and the [illustrations](journal/film.py) together. The sleep ribbon follows the example from 23 November. The ascent uses the [route data](../assets/home/seceda.js). If the Seceda poster changes, align its marker to the new projection. The mountain photograph is a frame at 7.12 seconds from [Rui Veiga’s Seceda footage](https://www.pexels.com/video/dramatic-peaks-of-seceda-in-the-italian-alps-32070017/) under the [Pexels license](https://www.pexels.com/license/). Map credits come from the localized homepage.

The draft trailer stays in the private review. The page has no external video dependency.
