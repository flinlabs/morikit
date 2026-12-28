# Fonts

The fonts are kept in the project, so a build needs nothing from outside.

| File | Font | Used for | Licence |
|---|---|---|---|
| `SourceSans3-Variable.woff2` | Source Sans 3, weights 200 to 900 (Adobe) | body text, buttons, inputs | SIL Open Font License 1.1, `SourceSans3-OFL.txt` |
| `DroidSerif-Regular.woff2`, `DroidSerif-Bold.woff2` | Droid Serif (Steve Matteson, Ascender, for Google) | titles and the team score | Apache License 2.0, `DroidSerif-Apache-2.0.txt` |

Each file holds the Latin range. Any other character falls back to the next font in the list in `app/globals.css`.

`GeistVF.woff` and `GeistMonoVF.woff` are no longer loaded.
