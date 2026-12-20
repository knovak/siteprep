# Gemini web trial · December 19, 2026, Pacific time

**Omit Gemini from the supported clients for this pilot.** The upload
failed before installation. This result applies to the tested ZIP on
Gemini web. It says nothing about a different package or a desktop app.

After [Claude passed and its temporary copy was removed](claude-trial-20261219.md),
I used Chrome 159 on macOS 27.3 and the signed-in Gemini web app. At
SitePrep `ebcf4e92a` I ran `python3 initiatives/skills-library/lib/web_trial.py prepare`
with a fresh destination outside the checkout. The helper checked the
[0.1.0 pilot](portable-pilot-20261219.md) and created a new name absent
from the inventory. The Node helper and vocabulary were unchanged.

In **Customize → Skills → Create → Upload → files**, I selected the ZIP.
Gemini opened the archive and reported “Couldn’t upload ‘tag-bookmarks.mjs’.
Try a different file type.” Continue was disabled. The module runs both
worksheet preparation and import generation. Omitting it would prevent
the required test of the bundled script.

I canceled and refreshed Skills. The six original entries and their
visible states matched the inventory. No temporary entry appeared.
No chat prompt or separate fixture was sent. None of the six chat cases
ran. No paid API was used.
