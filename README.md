# 88stechnologies.com

Static showcase site for 88's Technologies apps (Meow Sort, Live Quiz 88, Zhong, Momo HSK, Momo Block).

- `site/data.mjs` – app list, store links, Vietnamese/English text
- `site/i18n.mjs` – UI strings and app text for 简体中文, 日本語, 한국어, Español
- `site/img/<app>/` – `icon.jpg`, phone screenshots `s1.jpg…`, wide (Apple TV) shots `w1.jpg…`
- `site/static/` – copied as-is to the site root (`app-ads.txt`, `favicon.ico`)

- `site/seo.mjs` – search titles and descriptions for the home, Zhong and Momo HSK pages in 17 languages
- `site/learn/` – the Chinese tools and guides, see below

Build locally (Node 20+, no dependencies), then check links, languages, sitemap and structured data:

```
node site/build.mjs site/img _site && cp site/static/* _site/
node scripts/check-site.mjs _site
```

English is served at `/`; vi, zh, tw, ja, ko, es, th, id, fr, de, pt, ru, tr, it, ms and fil each have their own folder (17 languages).
The build also writes `sitemap.xml` (with hreflang alternates) and `robots.txt`.
Pushing to `main` deploys via `.github/workflows/pages.yml`.

## Chinese tools and guides

Four tools (`/tools/…`) and eight guides (`/learn/…`) in all 17 languages, listed on `/learn/`. Every page is plain HTML made at build time. The tools' JavaScript loads on their own pages only, and the dictionary only when someone uses them.

- `site/learn/pages.mjs` – the list of pages: address, which app each one promotes, related pages, sources, dates
- `site/learn/content/<lang>/<page>.md` – the text. The top block holds `title` (heading), `seo` (search title), `desc` (search description), `card` and `lead`
- `site/learn/content/<lang>/strings.json` – buttons and labels
- `site/learn/md.mjs` – the Markdown it understands. Extras: `{ma1}` is a Pinyin button with sound, `[text](key:page)` links to another page, `[[cta:zhong]]` shows an app card, `[[screens]]` shows how Zhong is switched on, `[[shot:3|caption]]` shows Zhong store screenshot 3 cropped to the keyboard, `[[tool:chinese-keyboard]]` links to a tool
- `site/learn/js/` – the tools; `site/learn/data/` – the dictionary, with its sources and licences in `README.md`; `site/learn/audio/` – the Pinyin recordings

To change a guide, edit its `.md` file and set a new `updated` date in `pages.mjs`. To add one, add it to `pages.mjs` and write the `.md` file in every language; the build stops if one is missing. After a change to `js/zh-core.js` or the dictionary, run `node scripts/test-zh.mjs`.

The dictionary is CC BY-SA 4.0 (CC-CEDICT and CVDICT), so keep the credit line under the tools.

Two GA4 events measure results: `store_click` (a click on an App Store or Google Play button, with `store`, `app_id`, `placement` and `page_path`) and `pinyin_tool_use` (first use of a tool on a page, with `tool` and `language`). Google Play links also carry a `utm_` referrer.

## Meow Sort demo analytics

The website sends demo events to its existing GA4 property. No login, name or email is collected by the demo. To count players, use **Total users** by event in GA4. To count actions, use **Event count**.

| Event | When it fires |
| --- | --- |
| `meow_demo_open` | The board opens |
| `meow_demo_level_start` | The player makes the first valid move in an attempt |
| `meow_demo_level_complete` | The player solves a level |
| `meow_demo_complete` | All five distinct levels have been solved, once per browser profile |
| `meow_demo_app_store_click` | The player clicks the App Store button inside the demo |

Register `demo_level`, `demo_entry`, `demo_language`, and `demo_start_reason` as event-scoped custom dimensions for reporting breakdowns. Use `demo_moves` as an event-scoped custom metric if you need move counts. The App Store click event measures clicks, not installs.
