# Design system

Atlas uses midnight charcoal (`#191918`), warm ivory (`#f5ecda`) and muted gold (`#d7b981`). Fraunces is used for display headings and DM Sans for everyday interface text. Atlas applies its tokens inside the shell. Winter Arc retains its navy, glacier, mint, and amber theme and its own light-mode and motion preferences.

Use a compact desktop rail and a mobile bottom bar for Atlas navigation. The launcher keeps shortcuts to working destinations within each live module. A favourite moves a destination toward the front of the launcher. Choosing to hide a destination removes its launcher shortcut while existing direct URLs and records stay accessible.

Each future module should define its own layout and colour tokens within its route boundary. Share accessible controls, focus handling, date inputs and navigation where the interaction is the same. Keep menus keyboard accessible, check contrast and reduced motion, and use a single main landmark per screen. Validate narrow widths down to 320 CSS pixels.
