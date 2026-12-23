# Time Blocking

Single-file HTML prototype of an AI-assisted time-blocking calendar: a day/week planner, an assistant that proposes slots and moves flexible meetings only after you confirm, weekly time allocation (focus vs fragmented vs meetings), team projects and analytics.

**Prototype with demo data.** No backend; state is kept in the browser's localStorage.

- Introduction: https://yonaa.github.io/time-blocking/
- Demo: https://yonaa.github.io/time-blocking/demo/

## Spacing

Settings > Appearance > Spacing switches between Comfort and Compact, and the browser remembers it. Compact is the default with a mouse on a wide window: 14px text, 36px controls, never text below 12px. Phones and touch screens use Comfort.

## Structure

- `demo/index.html` – the built page (open it directly in a browser)
- `src/` – source parts: `a_head.html` (markup + CSS), `fonts.css` (embedded woff2), `b_data.js` (demo data), `c_views.js` (views), `d_ctrl.js` (controller)
- `build.sh` – concatenates `src/` into `demo/index.html`
- `smoke.js` – jsdom smoke test

## Build and test

```sh
sh build.sh
node smoke.js            # tests demo/index.html, or: node smoke.js path/to/file.html
```

`smoke.js` needs jsdom: run `npm i jsdom`, or set `JSDOM_PATH` to an existing copy.
