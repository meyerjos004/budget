# Budget
King + Aimee budget app (v2, Dec 2026). Static site on GitHub Pages at budget.meyerlabs.dev. Data in Supabase (TEST project, schema budget2), reached only through home-code RPCs (budget2_*). The key in core.js is the public publishable key. Prices come from the budget2-quotes edge function.

Files: core.js (data, sync, math), ui.js (shell, bar, + menu, forms), pages.js (pages), invest.js (Robinhood-style invest page), app.js (boot), sw.js (offline).
