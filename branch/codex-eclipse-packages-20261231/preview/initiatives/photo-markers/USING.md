# Photo markers

Make a square JPEG to mark a chapter in your photos. Use desktop Chrome
or Safari. The browser makes and checks the files locally. You need no
account and no original photos.

This tab remembers your One marker settings between pages. Save downloads
and export batch settings before switching pages, closing the tab or
reloading. Reload custom font files when returning to an editor.
To work offline, open each page you intend to use in its own tab and wait
for **Ready** on each. Reconnect before reloading or opening another page.
If startup fails, restore the connection and select **Retry preparation**.

## One marker

Choose **Use a photo** to start from a JPEG or HEIC. The editor reads the
capture date and time, including the UTC offset when available. It looks
for a country tag, then checks GPS coordinates against a local map.
It keeps names of up to eight letters, such as Sri Lanka, and uses a
three-letter country code for longer names, such as AUS for Australia.
You can edit every value. Missing details leave existing fields unchanged.

Check the country near borders and the timezone if the photo has no offset.
A fixed offset such as +10:00 stays the same if you change the date.
Choose a city to apply its daylight saving rules. The photo stays on this
device. The marker contains no original photo or GPS coordinates.

1. Choose Donut, Star or Solid color. Try a short title or leave it blank.
   Choose colors and check the draft. **Size, font & outline** offers image
   sides from 256 to 4096 pixels. Start with the default 2000.
2. Type a date or use the calendar next to Date. Type a city to search
   for its timezone or click the arrow for all choices. Check the effective
   time below the fields. For example,
   a marker at 09:00 in Quito uses `America/Guayaquil`, even if you are
   creating it in another timezone.
3. Choose **Generate JPEG**. Check the verified preview, time and filename,
   then **Download JPEG**. Editing a field leaves the earlier result available
   until you generate a replacement. **Retry frozen generation** keeps the
   original settings and timestamp.

Use `YYYY-MM-DD` (1900–2099) and 24-hour `HH:MM` or `HH:MM:SS`. A date alone
means midnight. A time requires a date. Leave both blank for the instant you
start generation. The browser supplies a default zone, with UTC as a fallback.
If the clock repeats an hour, choose `earlier` or `later` by the displayed
offset. Choose a different time for a skipped hour. A historical offset with
seconds cannot be stored exactly. Check the time written into the JPEG
instead of the date your computer assigns to the download. Photo apps may
sort files differently.

## CSV batch

If you started in One marker, **Column names & inheritance** shows a
sample with your settings. Choose **Copy sample CSV** to reuse the header
and row. This leaves the batch defaults and imported list unchanged.

Use **Download CSV template** or try **Paste CSV instead** with these rows,
then choose **Review pasted CSV**.

```csv
title,date,time,timezone,occurrence,shape,filename
Arrival,2026-10-22,09:00,America/Guayaquil,,star,arrival
"Day 2, Quito",2026-10-23,,America/Guayaquil,,donut,
Night walk,2026-11-01,01:30,America/Los_Angeles,later,solid,
```

Use a UTF-8 file up to 1 MiB with 1–100 data records. Include only the
columns you need. Use the exact lower-case names once each.

| Columns | What to enter |
| --- | --- |
| `title` | A single line. A blank title gives a marker without text. |
| `date`, `time`, `timezone`, `occurrence` | Use the rules above. All rows with blank date and time share one capture instant. |
| `shape`, `size` | `donut`, `star` or `solid` and an integer side in pixels. |
| `background_color`, `shape_color`, `center_color`, `text_color`, `outline_color` | Opaque RGB hex, such as `#b6d7a8`, or a supported name such as `red`. Center applies to the donut. |
| `font`, `outline_width` | `noto-bold` or a loaded font key, and `auto` or 0–64 pixels. |
| `filename` | Optional name before the date, time and four-digit record number. |

Nonblank CSV values replace shared defaults. Row edits take priority.
Choose **Restore inheritance** to undo a row edit. A blank title, date or
time stays blank. Select a record that needs correction, choose its field
and apply the edit, or exclude that record. You can restore it later.
For a custom font, load a local TTF or OTF up to 16 MiB and use its displayed
key. If a glyph or title fails, change the font or shorten the title.
**Export batch settings** saves a JSON reference with your edits. Keep the CSV
and font files too. Only CSV imports directly. Reload local fonts and check
their assigned keys in a new tab.

## Retrieve every file

Choose **Generate batch**. If you cancel, completed files remain available.
Check the records you still want and choose **Resume frozen run / retry
selected**. Start a new run for changes to the settings.

- Choose **Download ZIP** for each part. Each contains verified JPEGs and
  a manifest. You can also download individual JPEGs. If packaging fails,
  save those files or try **Package available JPEGs**.
- A part holds up to 25 MiB of JPEGs. Larger files download individually.
  At the 50 MiB compressed-output limit, save the available parts and check
  the files in Downloads. Only then choose **I saved this part** to release
  the page's copies, including its individual JPEGs. Resume to continue.
  Discard removes copies without saving them.
- **Download final run report** lists each record and its outcome. If a large
  export fails for lack of memory, save existing results first and try
  smaller images or fewer rows.

Desktop tests covered 4096-pixel single images and 100 records at 2000
pixels. Physical iOS downloads and memory limits remain unverified.

## Credits

This software is based in part on the work of the Independent JPEG Group.
The `notices` folder contains the font, codec and library notices.

Photo imports use [ExifReader 4.58.0 source](https://registry.npmjs.org/exifreader/-/exifreader-4.58.0.tgz)
under [MPL 2.0](notices/exifreader/LICENSE). Country lookup uses
[Country Coder](https://github.com/rapideditor/country-coder) under the ISC license.
