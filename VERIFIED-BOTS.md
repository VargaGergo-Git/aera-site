# Public discovery

Reviewed 12 December 2026. Aera allows search, user requests and model training on its public site. The fallback rule also permits other crawlers. These are separate decisions. A crawler can still be stopped at the CDN before reaching the site.

| Provider | Search | User request | Training or extended use |
| --- | --- | --- | --- |
| [OpenAI](https://developers.openai.com/api/docs/bots) | OAI-SearchBot | ChatGPT-User | GPTBot |
| [Anthropic](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler) | Claude-SearchBot | Claude-User | ClaudeBot |
| [Perplexity](https://docs.perplexity.ai/guides/bots) | PerplexityBot | Perplexity-User | |
| [Google](https://developers.google.com/search/docs/crawling-indexing/googlebot) | Googlebot | | [Google-Extended](https://developers.google.com/crawling/docs/google-extended) |
| [Microsoft](https://www.bing.com/webmasters/help/which-crawlers-does-bing-use-8c184ec0) | bingbot | | |
| [Apple](https://support.apple.com/en-ie/119829) | Applebot | | Applebot-Extended |

Google-Extended and Applebot-Extended are controls in the robots file. They need no separate HTTP request. Some user-initiated fetches behave differently from background crawlers. Confirm the provider's published network ranges before allowing a client through a firewall. A user-agent string alone can be copied.

## What people and assistants can read

A plain HTML reader can start on any of the ten homepages and follow links to every page in that language in the [sitemap](https://aerahealth.app/sitemap.xml). The app description, questions, free features, Apple Health permissions, limitations, film transcript and release dates are visible without running scripts. The forms and interactive demonstrations need JavaScript.

- The [short index](https://aerahealth.app/llms.txt) points to the [English answers](https://aerahealth.app/llms-full.txt) and the nine translated editions under `/llms/`. Each uses the visible product descriptions, questions, illustrated examples and release history and links to the original guides and field notes. These are optional reading aids. [Google's guidance](https://developers.google.com/search/docs/appearance/ai-features) explains how pages qualify for AI search. A citation is never guaranteed.
- Each language has its own release page and feeds. For example, the [English history](https://aerahealth.app/whats-new.html) links to the [Atom feed](https://aerahealth.app/updates/en.xml) and [JSON archive](https://aerahealth.app/updates/en.json).
- Each [localized page](https://developers.google.com/search/docs/specialty/international/localized-versions) points back to its translations. The [sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) uses the canonical address. Redirects, installation links and expired promotions stay out.
- [Structured data](https://developers.google.com/search/docs/appearance/structured-data/sd-policies) describes visible content. The app has no invented reviews or ratings. The one-minute introduction links each example to its exact spot on the page.

## Before publishing

Run `python3 -B scripts/build_discovery.py` from the full repository after generating the public pages. Run `python3 -B scripts/test_discovery.py` to check navigation, crawler access, localized links, schema, release feeds and the text sources.

After an authorized deployment, check the actual public robots file, rendered homepage, image URLs, sitemap and Flyover clips with a clean client. Look for an HTTP 200 response with the expected content, CDN challenges, unexpected noindex headers and missing video byte ranges. Check Search Console and Bing Webmaster Tools for crawl errors. The existing IndexNow workflow submits links on a push to main. Local checks do not submit any URLs.
