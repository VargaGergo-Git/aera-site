# Aera website

## Where to make changes

Edit the [front page](../index.html). It is the English edition and the source of the other nine. The [edition builder](build_editions.py) writes them from `front.json` in each [translation folder](locales/) and stops when a sentence has no translation. One entry is one whole sentence with its tags; the words the page speaks while you drag a dot sit in the `words` block at its end. Keep the `aera-site` marker. The [language table](journal/languages.py) owns public addresses, language codes and shared labels. Brazilian and European Portuguese have separate editions.

Use `front.json` for the front page, `home.json` for the menu, footer and web story of the inner pages, and `kit.json` for the press kit, Flyover and planner. Journal copy for English, Hungarian and German sits with the page builders and [journal sources](journal/). The seven other editions use `journal.json`. Keep the original English keys in sync. The [download template](build_home.py) also serves the separate outreach campaigns.

- The front page lives in [day](../day/): [styles](../day/day.css), the [story](../day/day.js) that follows the scroll, [everything after it](../day/rest.js), the [valley](../day/scene.js) and the [night](../day/night.js). It reads without scripts and keeps still with reduced motion.
- Its [app screens](../day/screens/) are light and dark captures of the 5.0 build with the sample person, 16 December at 9:41. A folder named after a language replaces the English pictures in that edition, and the builder prints how many are still English. The numbers in the text, the race, the sum and the captions come from the same captures.
- Inner pages take their menu, footer, install panel and map credits from [shared.html](shared.html), with [home styles](../assets/home/site.css) and [controls](../assets/home/shell.js). The [older app gallery](../assets/screens/) serves the press kit, the web story and the guides.
- [Press](build_press.py) takes captions and previews from [shared.html](shared.html). The download includes six screens in both appearances per language, with full-size English PNGs from [the same capture](../assets/press/) and localized WebPs for the other nine editions.
- [Page layout](journal/layout.py) takes the navigation, footer and installation panel from [shared.html](shared.html). Edit the two policy articles in each language inside `article.policy-text`. The [missing page](build_missing.py) keeps the 404 response at the original address.
- [Changelog](journal/releases.py) records public App Store dates in UTC and the corresponding iOS Git revisions. The builder writes a page, Atom feed and JSON archive for each language. Use public release dates. A commit date or the day an App Store record was created can be different.
- [Feature requests](requests_body.html) use the existing [worker](../worker/requests-worker.js). For interaction tests supply a local `window.FR_DEMO` before the page loads. A file preview has no live voting service.
- [Learn](build_library.py) and [Guides](build_guides_index.py) read the articles already on disk. Update articles, diagrams, citations, calculators and field notes in their individual HTML files. Keep each article’s language links reciprocal. [Reading layout](build_reader.py) refreshes the navigation around the existing main content. Historical field notes use the app’s earlier Field Guide translations. Some new guide editions are shorter than the original long articles.
- [Share link](../assets/reading/share.js) uses the page’s public canonical address. Keep the shared link free of search parameters, form values and results. The labels live in each language’s `kit.json`.
- The [route showcase](../plan/index.html) is generated in ten languages by [build_plan.py](build_plan.py). It only opens the three examples. Old drawing, suggestion and shared-route links also open the showcase. Keep the editor closed and both the showcase and HRV calculator free of visit counters. Run `python3 -B scripts/build_plan_styles.py` to refresh the app’s translated labels, then `python3 -B scripts/build_plan.py` and `node --test scripts/test_plan.mjs scripts/test_courses.mjs`.
- [Route examples](../plan/courses.mjs) open at `/plan/` and in all localized editions. `?route=new-york-city-marathon` links to one course. On macOS, run `python3 -B scripts/build_route_demos.py` with the Aera checkout alongside this site. It compiles the iPhone route engine and exports the measured line, default pace estimate, ground, ways and hill profile for three public courses. The measured distance can differ from an official race length. The app can retime the same line using personal history. Tile inputs are cached in `~/Library/Caches/AeraRouteDemos/v13`. Add `--maps` to refresh the backgrounds when the route geometry changes. It uses Playwright Chromium, MapLibre and `cwebp` to render the app’s light and dark styles, [swisstopo](https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices) for Zermatt and [EOxCloudless 2016](https://cloudless.eox.at/documentation/faq) for the cities. Keep the 2016 layer and its credits. Newer EOX imagery needs a separate commercial license.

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

Edit the [scenes and their durations](build_film.py), each locale’s `home.json` and the [illustrations](journal/film.py) together. The sleep ribbon follows the example from 23 November. The ascent uses the [route data](../assets/home/seceda.js). If the Seceda poster changes, align its marker to the new projection. The mountain photograph is a frame at 7.12 seconds from [Rui Veiga’s Seceda footage](https://www.pexels.com/video/dramatic-peaks-of-seceda-in-the-italian-alps-32070017/) under the [Pexels license](https://www.pexels.com/license/). Map credits come from [shared.html](shared.html).

The draft trailer stays in the private review. The page has no external video dependency.
