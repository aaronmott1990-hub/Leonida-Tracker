# Leonida Tracker

A spoiler-free GTA VI map that tracks your progress. Every collectible, activity and crime spot starts as an identical
purple **?** pin, so you can see that *something* is there without learning what it is.

## Run it

- Double-click **`Start Leonida Tracker.cmd`**. It starts a small local server and opens http://localhost:8080.
  Close the black window to stop it.
- Or just open `index.html` in Chrome or Edge.

You need an internet connection for the map tiles (and screenshots, if you choose to look at them).

## Put it online (GitHub Pages), for your phone

It's plain static files, so GitHub Pages hosts it for free with no build step.

1. On github.com: **New repository**, named e.g. `leonida-tracker`, set to **Public** (Pages on a free account
   needs a public repo). Don't add a README.
2. On the empty repo page, click **uploading an existing file**. From this folder, drag in `index.html`, `README.md`
   and the `css`, `js`, `data` and `tools` folders together. Commit.
3. Go to **Settings → Pages**. Under *Build and deployment*, set Source to **Deploy from a branch**, Branch to
   `main` and folder to `/ (root)`, then Save.
4. After about a minute the site is live at `https://<your-username>.github.io/leonida-tracker/`. Open it on your
   PC; **Settings → Open on your phone** shows a QR code to scan.

To update it later, upload the changed files again (for example `data/leonida-data.js` after running
`update-data.ps1`).

## How the spoiler hiding works

| Per category (Layers tab) | What you see |
| --- | --- |
| **Off** | Nothing |
| **?** (default) | Mystery pins: no icon, name or description |
| **Show** | The real icon and details, for things you don't mind knowing about, like Towable ATMs, shops or banks |

Category names are blurred in the list until you hover over or tap them. You can turn that off in the Layers tab.
"Places" (shops, food, hotels…) start Off because there are a lot of them.

Clicking a mystery pin gives you:

- **Peek type**: reveals only the category ("Meteorites").
- **Peek all**: reveals the name and description. Screenshots stay behind one more click.
- **✓ Found it**: counts towards your progress and reveals the pin. Found pins are faded and get a tick.
- **Ignore**: removes the pin, for example if it's wrong. *Settings → Re-hide everything* restores it.
- **Hide again**: undoes a peek.

## Other features

- **Progress**: overall %, per group (Collectibles, Activities, Crime, Other) and per category.
- **My pins**: right-click the map (long-press on a phone) or use *My pins → Add pin*. Each pin has a label, a note,
  a colour and a done checkbox.
- **Hide things I've found**, a day/night base map, and district names (Settings).
- **Backup**: *Export backup* / *Import backup* save your progress as a JSON file, so you can move it between
  browsers or devices.
- **Data updates**: the community data keeps growing. *Settings → Get latest data* pulls the newest version
  straight into the app. To refresh the bundled copy instead, run:

  ```powershell
  powershell -ExecutionPolicy Bypass -File tools\update-data.ps1
  ```

Progress is saved in your browser (localStorage), and each browser keeps its own copy. Found items are keyed by
location id, so they survive data updates.

## Files

```
index.html               the app
css/app.css              styles
js/app.js                map, spoiler logic, progress, pins
data/leonida-data.js     bundled snapshot of the community data (generated)
tools/update-data.ps1    re-downloads the data snapshot
tools/serve.ps1          tiny local web server (no Node or Python needed)
```

## Credits

Map data and tiles come from **[Open GTA 6 Map](https://github.com/fbritoferreira/gta6)** (fbritoferreira and
contributors), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This app changes how that data is
presented (it hides details behind mystery pins). The data is community-made, so some spots may be missing or wrong.

Fan project, not affiliated with or endorsed by Rockstar Games or Take-Two Interactive.
