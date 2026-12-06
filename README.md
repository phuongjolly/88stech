# 88stechnologies.com

Static showcase site for 88's Technologies apps (Meow Sort, Live Quiz 88, Zhong, Momo HSK, Momo Block).

- `site/data.mjs` – app list, store links, Vietnamese/English text
- `site/i18n.mjs` – UI strings and app text for 简体中文, 日本語, 한국어, Español
- `site/img/<app>/` – `icon.jpg`, phone screenshots `s1.jpg…`, wide (Apple TV) shots `w1.jpg…`
- `site/static/` – copied as-is to the site root (`app-ads.txt`, `favicon.ico`)

Build locally (Node 20+, no dependencies):

```
node site/build.mjs site/img _site && cp site/static/* _site/
```

English is served at `/`; vi, zh, tw, ja, ko, es, th, id, fr, de, pt, ru, tr, it, ms and fil each have their own folder (17 languages).
The build also writes `sitemap.xml` (with hreflang alternates) and `robots.txt`.
Pushing to `main` deploys via `.github/workflows/pages.yml`.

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
