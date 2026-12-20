#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
OUTPUT_DIR="$ROOT_DIR/gh-pages"
DEMO_METADATA_SCRIPT="$ROOT_DIR/scripts/demo_metadata.mjs"

# Get version info from environment or defaults
BRANCH_NAME="${BRANCH_NAME:-$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo 'unknown')}"
PR_NUMBER="${PR_NUMBER:-}"
VERSION_NAME="${VERSION_NAME:-$BRANCH_NAME}"

# Function to read deck metadata from deck.json
get_deck_metadata() {
  local deck_dir="$1"
  local deck_name="$2"
  local field="$3"

  local json_file="$deck_dir/deck.json"

  # If deck.json doesn't exist, return deck name as default
  if [ ! -f "$json_file" ]; then
    echo "$deck_name"
    return
  fi

  # Try to extract field from JSON using grep/sed (avoiding jq dependency)
  local value=$(grep -o "\"$field\"[[:space:]]*:[[:space:]]*\"[^\"]*\"" "$json_file" 2>/dev/null | sed 's/.*:.*"\(.*\)".*/\1/')

  # If field not found or empty, return deck name as default
  if [ -z "$value" ]; then
    echo "$deck_name"
  else
    echo "$value"
  fi
}

# Convert a directory slug into title case for display.
titleize_slug() {
  local slug="$1"
  echo "$slug" | tr '_-' '  ' | awk '{ for (i=1; i<=NF; i++) { $i=toupper(substr($i,1,1)) substr($i,2) } print }'
}

# Percent-encode the minimal characters needed for demo directory URLs.
url_path_segment() {
  local segment="$1"
  segment="${segment//%/%25}"
  segment="${segment// /%20}"
  echo "$segment"
}

# Read the first HTML <title> value from a file, falling back to a titleized slug.
get_html_title() {
  local html_file="$1"
  local fallback_slug="$2"

  if [ -f "$html_file" ]; then
    local title
    title=$(sed -n 's/.*<title>\(.*\)<\/title>.*/\1/p' "$html_file" | head -n 1)
    if [ -n "$title" ]; then
      echo "$title"
      return
    fi
  fi

  titleize_slug "$fallback_slug"
}

# Build a concise description for a demo from README.md, the page title, or the slug.
get_demo_description() {
  local demo_dir="$1"
  local demo_name="$2"
  local demo_title="$3"

  if [ "$demo_name" = "world_migration_atlas" ]; then
    echo 'Open the World Migration Atlas demo. <a href="https://docs.google.com/presentation/d/1vz00gVdnHLOoDSidRLFgxo-UEWw4NLPZ/edit?usp=drivesdk&amp;ouid=111064312747417346604&amp;rtpof=true&amp;sd=true">Tutorial Slideshow</a> · <a href="https://drive.google.com/file/d/1PYjSLdRR1BZqGvhX4xSr-tbhfGU4liV6/view?usp=drivesdk">Tutorial as PDF</a>.'
    return
  fi

  if [ "$demo_name" = "SBDC Night Sky" ]; then
    echo 'Interactive, physics-based SBDC Night-Sky Simulator for exploring how space-based data centers would appear in the night sky · <a href="https://docs.google.com/presentation/d/1s5RMg8Ek9pe_ytUlJmQ_ldRwIZpm_apK7Mjhm_pCsC8/edit?usp=sharing">Slideshow tutorial</a> · <a href="https://drive.google.com/drive/folders/16PhbeOYaiJ0jW0xzjBQepQEtJHVmfPRc">Documentation and code folder</a>.'
    return
  fi

  if [ -f "$demo_dir/README.md" ]; then
    local readme_line
    readme_line=$(awk 'NF && $0 !~ /^#/ { print; exit }' "$demo_dir/README.md")
    if [ -n "$readme_line" ]; then
      echo "$readme_line"
      return
    fi
  fi

  if [ -f "$demo_dir/index.html" ]; then
    echo "Open the ${demo_title} demo."
  else
    echo "Browse files for the ${demo_title} demo."
  fi
}

# Return the best entry point for a demo directory.
get_demo_href() {
  local demo_dir="$1"
  local demo_name="$2"

  local encoded_demo_name
  encoded_demo_name=$(url_path_segment "$demo_name")

  if [ -f "$demo_dir/index.html" ]; then
    echo "./${encoded_demo_name}/"
  elif [ -f "$demo_dir/README.md" ]; then
    echo "./${encoded_demo_name}/README.md"
  else
    local first_file
    first_file=$(find "$demo_dir" -maxdepth 1 -type f -print | sort | head -n 1)
    if [ -n "$first_file" ]; then
      local encoded_file_name
      encoded_file_name=$(url_path_segment "$(basename "$first_file")")
      echo "./${encoded_demo_name}/${encoded_file_name}"
    else
      echo "./${encoded_demo_name}/"
    fi
  fi
}

rm -rf "$OUTPUT_DIR"
mkdir -p "$OUTPUT_DIR"

# Copy source assets and decks
cp -r "$ROOT_DIR/decks" "$OUTPUT_DIR/decks"
# Keep the Festival Calendar map and its data on the same origin as the page.
festival="$OUTPUT_DIR/decks/festival-calendar"
leaflet="$ROOT_DIR/node_modules/leaflet"
python3 "$ROOT_DIR/scripts/festival_calendar.py" --output "$festival/calendar.json"
mkdir -p "$festival/assets/leaflet"
cp -R "$leaflet/dist/images" "$leaflet/dist/leaflet.css" "$leaflet/dist/leaflet.js" \
  "$leaflet/LICENSE" "$festival/assets/leaflet/"
node "$ROOT_DIR/scripts/render_eclipse_research.mjs"
node "$ROOT_DIR/scripts/render_machu_picchu_packages.mjs"
if [ -d "$ROOT_DIR/demos" ]; then
  cp -r "$ROOT_DIR/demos" "$OUTPUT_DIR/demos"
fi
if [ -d "$ROOT_DIR/shared" ]; then
  cp -r "$ROOT_DIR/shared" "$OUTPUT_DIR/shared"
fi
if [ -d "$ROOT_DIR/shared_assets" ]; then
  cp -r "$ROOT_DIR/shared_assets" "$OUTPUT_DIR/shared_assets"
fi
cp "$ROOT_DIR/manifest.webmanifest" "$OUTPUT_DIR/manifest.webmanifest"

# Publish the beta of each demo that has one, and label both copies.
#
# A demo deployment may declare a beta: a second line of the same demo, with its
# own code in its own folder. demos/<destination>/ in the repository holds the
# release and changes only when someone releases; the beta is built here, on
# every build, into demos/<destination>/beta/ - so merging to main publishes it
# and nothing done to it reaches the released files.
#
# Both entry pages then get a channel stamp ("Released · changed <date>",
# "Beta · changed <date>"). The label comes from the path being written and the
# date from git, so neither is typed by hand or stored in the demo's source.
# See "Beta" in INITIATIVES_TECHDOC.md and scripts/channel_stamp.mjs.
declare -A DEMO_BETA_HREF
declare -A DEMO_BETA_CHANGED
declare -A DEMO_RELEASED_CHANGED
if [ -d "$ROOT_DIR/initiatives" ] && [ -d "$ROOT_DIR/demos" ]; then
  while IFS=$'\t' read -r channel_slug channel_name channel_destination channel_path channel_root channel_build channel_anchor channel_changed; do
    [ -n "$channel_slug" ] || continue
    channel_page="$OUTPUT_DIR/$channel_path/$channel_root"

    if [ "$channel_name" = "beta" ]; then
      if [ -e "$OUTPUT_DIR/$channel_path" ]; then
        echo "BUILD FAIL: $channel_path is where the beta of $channel_slug is published, but the released demo already has that path" >&2
        exit 1
      fi
      mkdir -p "$OUTPUT_DIR/$channel_path"
      if ! node "$ROOT_DIR/$channel_build" "$OUTPUT_DIR/$channel_path"; then
        echo "BUILD FAIL: the beta of $channel_slug did not build ($channel_build)" >&2
        exit 1
      fi
      if [ ! -f "$channel_page" ]; then
        echo "BUILD FAIL: the beta of $channel_slug built no $channel_root" >&2
        exit 1
      fi
      beta_href="./$(url_path_segment "$channel_destination")/beta/"
      [ "$channel_root" = "index.html" ] || beta_href="${beta_href}$(url_path_segment "$channel_root")"
      DEMO_BETA_HREF[$channel_destination]="$beta_href"
      DEMO_BETA_CHANGED[$channel_destination]="$channel_changed"
    else
      DEMO_RELEASED_CHANGED[$channel_destination]="$channel_changed"
    fi

    stamp_args=("$channel_name")
    [ "$channel_changed" = "-" ] || stamp_args+=(--changed "$channel_changed")
    [ "$channel_anchor" = "-" ] || stamp_args+=(--anchor "$channel_anchor")
    if ! node "$ROOT_DIR/scripts/channel_stamp.mjs" apply "$channel_page" "${stamp_args[@]}"; then
      echo "BUILD FAIL: could not label the $channel_name copy of $channel_slug" >&2
      exit 1
    fi
    echo "Published the $channel_name copy of $channel_slug at $channel_path/$channel_root"
  done < <(node "$ROOT_DIR/scripts/initiatives.mjs" channels)
fi

# Generate cache version and inject into service worker
CACHE_VERSION="v$(date +%s)"
sed "s/__CACHE_VERSION__/$CACHE_VERSION/g" "$ROOT_DIR/sw.js" > "$OUTPUT_DIR/sw.js"
if [ -d "$ROOT_DIR/pwa" ]; then
  cp -r "$ROOT_DIR/pwa" "$OUTPUT_DIR/pwa"
fi

# Discover decks and build metadata arrays
declare -A DECK_TITLES
declare -A DECK_SORT_ORDERS
declare -A DECK_DESCRIPTIONS
declare -A DECK_GROUPS

mapfile -t DECK_NAMES < <(find "$ROOT_DIR/decks" -maxdepth 1 -mindepth 1 -type d -print | while read -r path; do basename "$path"; done)

if [ "${#DECK_NAMES[@]}" -eq 0 ]; then
  echo "No decks found in $ROOT_DIR/decks"
  exit 1
fi

# Read metadata for each deck
for deck_name in "${DECK_NAMES[@]}"; do
  deck_dir="$ROOT_DIR/decks/$deck_name"
  DECK_TITLES[$deck_name]=$(get_deck_metadata "$deck_dir" "$deck_name" "title")
  DECK_SORT_ORDERS[$deck_name]=$(get_deck_metadata "$deck_dir" "$deck_name" "sort_order")
  DECK_DESCRIPTIONS[$deck_name]=$(get_deck_metadata "$deck_dir" "$deck_name" "description")
  group=$(get_deck_metadata "$deck_dir" "$deck_name" "group")
  # Default to "Current" if group is not set or equals deck_name (fallback case)
  if [ "$group" = "$deck_name" ] || [ -z "$group" ]; then
    group="Current"
  fi
  DECK_GROUPS[$deck_name]="$group"
done

# Sort decks by sort_order within each group
get_sorted_decks_for_group() {
  local target_group="$1"
  for deck_name in "${DECK_NAMES[@]}"; do
    if [ "${DECK_GROUPS[$deck_name]}" = "$target_group" ]; then
      echo "${DECK_SORT_ORDERS[$deck_name]}|$deck_name"
    fi
  done | sort | cut -d'|' -f2
}

# Get sorted decks for each group
mapfile -t CURRENT_DECKS < <(get_sorted_decks_for_group "Current")
mapfile -t FUTURE_DECKS < <(get_sorted_decks_for_group "Future")
mapfile -t OPTION_DECKS < <(get_sorted_decks_for_group "Option")
mapfile -t PAST_DECKS < <(get_sorted_decks_for_group "Past")

# All sorted decks (for backwards compatibility - used for default styles)
mapfile -t SORTED_DECKS < <(
  for deck_name in "${DECK_NAMES[@]}"; do
    echo "${DECK_SORT_ORDERS[$deck_name]}|$deck_name"
  done | sort | cut -d'|' -f2
)

# Site-level pages - the deck index, the demos index, and the version browser -
# use their own assets from shared/site_base/. They previously borrowed from
# "${SORTED_DECKS[0]}", whichever deck sorted first alphabetically, so adding or
# renaming a deck could silently change how those pages looked.
DEFAULT_STYLE="./shared/site_base/site_base.css"
DEFAULT_SCRIPT="./shared/site_base/site_base.js"

# Emit the <head> and header shared by every site-level TOC page.
#   $1 output file   $2 <title>   $3 tag label   $4 prefix to the output root
#   $5 nav button to mark as current   $6 intro paragraphs (HTML)
toc_page_open() {
  local out_file="$1" page_title="$2" tag_label="$3" prefix="$4" nav_current="$5" intro="$6"

  cat > "$out_file" <<EOF_TOC_OPEN
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${page_title}</title>
  <link rel="stylesheet" href="${prefix}shared/site_base/site_base.css">
  <link rel="manifest" href="${prefix}manifest.webmanifest">
  <link rel="icon" href="${prefix}shared_assets/favicon.png" type="image/png">
  <link rel="apple-touch-icon" href="${prefix}shared_assets/icon-192.png">
  <meta name="theme-color" content="#1e3a8a">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <meta name="apple-mobile-web-app-title" content="SitePrep">
  <script defer src="${prefix}shared/site_base/site_base.js" data-nav-current="${nav_current}"></script>
</head>
<body>
  <header class="card">
    <div class="card-header">
      <p class="tag">${tag_label}</p>
      <h1>${page_title}</h1>
    </div>
    <div class="card-content">
${intro}
    </div>
  </header>
EOF_TOC_OPEN
}

# Close a site-level TOC page opened by toc_page_open.
toc_page_close() {
  cat >> "$1" <<'EOF_TOC_CLOSE'
</body>
</html>
EOF_TOC_CLOSE
}

# Function to render a deck group section
render_deck_group() {
  local group_name="$1"
  shift
  local decks=("$@")

  # Only render if there are decks in this group
  if [ "${#decks[@]}" -eq 0 ]; then
    return
  fi

  cat >> "$OUTPUT_DIR/index.html" <<EOF_HTML
  <main class="card" aria-labelledby="deck-list-${group_name,,}">
    <div class="card-header">
      <h2 id="deck-list-${group_name,,}">${group_name}</h2>
    </div>
    <div class="card-content">
      <ul class="toc-grid">
EOF_HTML

  for deck in "${decks[@]}"; do
    title="${DECK_TITLES[$deck]}"
    description="${DECK_DESCRIPTIONS[$deck]}"

    cat >> "$OUTPUT_DIR/index.html" <<EOF_HTML
        <li class="toc-item">
          <a href="./decks/${deck}/index.html" class="toc-link">
            <h3>${title}</h3>
            <p>${description}</p>
          </a>
        </li>
EOF_HTML
  done

  cat >> "$OUTPUT_DIR/index.html" <<'EOF_HTML'
      </ul>
    </div>
  </main>
EOF_HTML
}

toc_page_open "$OUTPUT_DIR/index.html" "SitePrep Decks" "Root Index" "./" "home" \
'      <p>Browse available decks generated by the SitePrep experiment. Content is organized by deck, section, and individual pages.</p>
      <p style="margin-top: 1rem;"><a href="./index-versions.html">View all versions (including PR previews)</a></p>'

# Render each group in order: Current, Future, Option, Past
render_deck_group "Current" "${CURRENT_DECKS[@]}"
render_deck_group "Future" "${FUTURE_DECKS[@]}"
render_deck_group "Option" "${OPTION_DECKS[@]}"
render_deck_group "Past" "${PAST_DECKS[@]}"

cat >> "$OUTPUT_DIR/index.html" <<'EOF_HTML'
  <main class="card" aria-labelledby="demo-list-title">
    <div class="card-header">
      <h2 id="demo-list-title">Demos</h2>
      <p class="meta">Standalone demo sites are published in parallel with decks.</p>
    </div>
    <div class="card-content">
      <p><a href="./demos/index.html">Browse all demos</a></p>
    </div>
  </main>
EOF_HTML

if [ -d "$ROOT_DIR/initiatives" ]; then
  cat >> "$OUTPUT_DIR/index.html" <<'EOF_HTML'
  <main class="card" aria-labelledby="initiative-list-title">
    <div class="card-header">
      <h2 id="initiative-list-title">Initiatives</h2>
      <p class="meta">Explore releases, work in progress, and past initiatives.</p>
    </div>
    <div class="card-content">
      <p><a href="./initiatives/index.html">Browse all initiatives</a></p>
    </div>
  </main>
EOF_HTML
fi

toc_page_close "$OUTPUT_DIR/index.html"

# Generate demos index without modifying copied demo files.
if [ -d "$ROOT_DIR/demos" ]; then
  mapfile -t DEMO_NAMES < <(node "$DEMO_METADATA_SCRIPT" order "$ROOT_DIR/demos" "$ROOT_DIR")
  mkdir -p "$OUTPUT_DIR/demos"

  toc_page_open "$OUTPUT_DIR/demos/index.html" "SitePrep Demos" "Demos Index" "../" "demos" \
'      <p>Browse standalone demo directories published alongside SitePrep decks.</p>
      <p><a href="../index.html">Return to SitePrep home</a></p>'

  if [[ "$BRANCH_NAME" != main && -d "$ROOT_DIR/initiatives" ]]; then
    preview_cards=$(node "$DEMO_METADATA_SCRIPT" preview-cards "$ROOT_DIR")
    if [ -n "$preview_cards" ]; then
      cat >> "$OUTPUT_DIR/demos/index.html" <<EOF_PREVIEWS
  <main class="card" aria-labelledby="demo-previews">
    <div class="card-header">
      <h2 id="demo-previews">Demo previews</h2>
    </div>
    <div class="card-content">
      <ul class="toc-grid">
${preview_cards}
      </ul>
    </div>
  </main>
EOF_PREVIEWS
    fi
  fi

  cat >> "$OUTPUT_DIR/demos/index.html" <<'EOF_DEMOS'
  <main class="card" aria-labelledby="demo-list">
    <div class="card-header">
      <h2 id="demo-list">Demos</h2>
    </div>
    <div class="card-content">
      <ul class="toc-grid">
EOF_DEMOS

  for demo in "${DEMO_NAMES[@]}"; do
    demo_dir="$ROOT_DIR/demos/$demo"
    additional_links=""
    if [ -f "$demo_dir/demo.json" ]; then
      node "$DEMO_METADATA_SCRIPT" validate "$demo_dir" "$demo" > /dev/null
      title=$(node "$DEMO_METADATA_SCRIPT" html-field "$demo_dir" "$demo" title)
      description=$(node "$DEMO_METADATA_SCRIPT" description "$demo_dir" "$demo")
      href=$(node "$DEMO_METADATA_SCRIPT" href "$demo_dir" "$demo")
      additional_links=$(node "$DEMO_METADATA_SCRIPT" links "$demo_dir" "$demo")
    else
      title=$(get_html_title "$demo_dir/index.html" "$demo")
      description=$(get_demo_description "$demo_dir" "$demo" "$title")
      href=$(get_demo_href "$demo_dir" "$demo")
    fi

    prompts_link=""
    if [ -f "$demo_dir/prompts.txt" ]; then
      encoded_demo=$(url_path_segment "$demo")
      if [ -f "$demo_dir/prompts.html" ]; then
        prompts_link="          <p class=\"meta\"><a href=\"./${encoded_demo}/prompts.html\">Prompt history</a> (<a href=\"./${encoded_demo}/prompts.txt\">text</a>)</p>"
      else
        prompts_link="          <p class=\"meta\"><a href=\"./${encoded_demo}/prompts.txt\">Prompt history</a></p>"
      fi
    fi

    # A demo with a beta says so here, with a link: the title opens the
    # release, and this line is how a reader reaches the other copy.
    beta_link=""
    if [ -n "${DEMO_BETA_HREF[$demo]:-}" ]; then
      beta_changed="${DEMO_BETA_CHANGED[$demo]:--}"
      released_changed="${DEMO_RELEASED_CHANGED[$demo]:--}"
      beta_note=""
      [ "$beta_changed" = "-" ] || beta_note=", changed ${beta_changed}"
      released_note=""
      [ "$released_changed" = "-" ] || released_note=", changed ${released_changed}"
      beta_resources=""
      if [ "$demo" = "SBDC Night Sky" ]; then
        beta_resources=' · <a href="https://docs.google.com/presentation/d/1aKs2W20J9ixJlvAotCNw85hKo_v_U1MPxK2g_xvOCt4/edit?usp=sharing">Beta slideshow tutorial</a> · <a href="https://drive.google.com/drive/folders/1x0nnagEYqlsBVhjR4IMs3tkTjnjSChgU">Beta documentation folder</a>'
      fi
      beta_link="          <p class=\"meta\"><a href=\"${DEMO_BETA_HREF[$demo]}\">Beta version</a>${beta_note} · the title opens the released version${released_note}${beta_resources}</p>"
    fi

    cat >> "$OUTPUT_DIR/demos/index.html" <<EOF_DEMO_ITEM
        <li class="toc-item">
          <a href="${href}" class="toc-link">
            <h3>${title}</h3>
          </a>
          <p>${description}</p>
${additional_links}
${beta_link}
${prompts_link}
        </li>
EOF_DEMO_ITEM
  done

  cat >> "$OUTPUT_DIR/demos/index.html" <<'EOF_DEMOS'
      </ul>
    </div>
  </main>
EOF_DEMOS
  toc_page_close "$OUTPUT_DIR/demos/index.html"
fi

# Publish each demo deployment's source as its test environment.
#
# demos/<destination>/ holds what was last released, and only a release changes
# it - so a demo's work in progress had nowhere to be looked at. Copying the
# source here on every build gives it one, at a path that is never the released
# copy, on main as well as in a branch preview. See INITIATIVES_TECHDOC.md.
if [ -d "$ROOT_DIR/initiatives" ]; then
  while IFS=$'\t' read -r preview_slug preview_source preview_path preview_root; do
    [ -n "$preview_slug" ] || continue
    mkdir -p "$OUTPUT_DIR/$preview_path"
    cp -r "$ROOT_DIR/$preview_source/." "$OUTPUT_DIR/$preview_path/"
    if [ ! -f "$OUTPUT_DIR/$preview_path/$preview_root" ]; then
      echo "BUILD FAIL: preview for $preview_slug has no $preview_root" >&2
      exit 1
    fi
    echo "Published test preview for $preview_slug at $preview_path/$preview_root"
  done < <(node "$ROOT_DIR/scripts/initiatives.mjs" previews)
fi

# Generate the initiatives TOC, one overview page per initiative, and a rendered
# page per initiative document. The bodies come from scripts/initiatives.mjs -
# nested todo[] and outputs[] are not something to pattern-match out of JSON with
# grep - while the page shell stays here, shared with the other TOC pages.
if [ -d "$ROOT_DIR/initiatives" ]; then
  mkdir -p "$OUTPUT_DIR/initiatives"

  toc_page_open "$OUTPUT_DIR/initiatives/index.html" "SitePrep Initiatives" "Initiatives Index" "../" "initiatives" \
'      <p>Explore each initiative’s goals, documents, and results. Read the <a href="https://knovak.github.io/siteprep/demos/Guide%20to%20Initiatives/description.html">overview</a> or <a href="https://knovak.github.io/siteprep/demos/Guide%20to%20Initiatives/deck.html">slideshow</a> for more.</p>
      <p><a href="../index.html">Return to SitePrep home</a></p>'
  node "$ROOT_DIR/scripts/initiatives.mjs" toc >> "$OUTPUT_DIR/initiatives/index.html"
  toc_page_close "$OUTPUT_DIR/initiatives/index.html"

  while IFS= read -r initiative; do
    [ -n "$initiative" ] || continue
    initiative_out="$OUTPUT_DIR/initiatives/$initiative"
    mkdir -p "$initiative_out"
    initiative_title=$(node "$ROOT_DIR/scripts/initiatives.mjs" title "$initiative")

    toc_page_open "$initiative_out/index.html" "$initiative_title" "Initiative" "../../" "initiatives" \
"      <p><a href=\"../index.html\">All initiatives</a></p>"
    node "$ROOT_DIR/scripts/initiatives.mjs" page "$initiative" >> "$initiative_out/index.html"
    toc_page_close "$initiative_out/index.html"

    # Documents are rendered at build time, so the source stays .md - readable on
    # GitHub, diffable, and still the single source of truth.
    while IFS='|' read -r doc_file doc_output doc_title; do
      [ -n "$doc_file" ] || continue
      toc_page_open "$initiative_out/$doc_output" "${doc_title} — ${initiative_title}" "Initiative Document" "../../" "initiatives" \
"      <p><a href=\"./index.html\">Back to ${initiative_title}</a></p>"
      node "$ROOT_DIR/scripts/initiatives.mjs" doc "$initiative" "$doc_file" >> "$initiative_out/$doc_output"
      toc_page_close "$initiative_out/$doc_output"
    done < <(node "$ROOT_DIR/scripts/initiatives.mjs" docs "$initiative")
  done < <(node "$ROOT_DIR/scripts/initiatives.mjs" list)
fi

# Create a placeholder index-versions.html (will be replaced during deployment)
cat > "$OUTPUT_DIR/index-versions.html" <<EOF_VERSIONS
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SitePrep - All Versions</title>
  <link rel="stylesheet" href="$DEFAULT_STYLE">
  <script defer src="$DEFAULT_SCRIPT"></script>
</head>
<body>
  <header class="card">
    <div class="card-header">
      <a href="index-versions.html" class="tag">Version Browser</a>
      <h1>SitePrep - All Versions</h1>
    </div>
    <div class="card-content">
      <p>This page lists all available versions including PR previews.</p>
      <p>The full versions index is generated during deployment to GitHub Pages.</p>
      <p><a href="./index.html">Return to main index</a></p>
    </div>
  </header>
</body>
</html>
EOF_VERSIONS

# Relative path from a page in the build output back to the root of the
# deployment - "" at the root, "../" one level down, and so on. Every page is
# found under $OUTPUT_DIR, so this is one "../" per directory level, worked out
# here rather than with `realpath --relative-to`: that flag is GNU-only, so on
# macOS the call fails, the path comes back empty, and every footer ends up
# loading an absolute /shared/site_footer/site_footer.js that exists only at the
# root (caught by BUILD-14).
page_root_prefix() {
  local file_rel_path="${1#"$OUTPUT_DIR"/}"
  local dir="${file_rel_path%/*}"
  local prefix=""

  # No slash left means the page sits at the root and $dir is the file itself.
  if [ "$dir" != "$file_rel_path" ]; then
    while true; do
      prefix="../$prefix"
      local parent="${dir%/*}"
      [ "$parent" != "$dir" ] || break
      dir="$parent"
    done
  fi

  printf '%s' "$prefix"
}

# Function to inject version footer into HTML files
inject_version_footer() {
  local html_file="$1"

  # Calculate relative path from this HTML file to the root
  local rel_path
  rel_path=$(page_root_prefix "$html_file")

  # Declare where the root of this deployment is - "" at the root, "../../" from
  # a section, and so on. The build knows this exactly; client-side code that
  # tries to work it out from the URL cannot tell a branch preview apart from
  # the main site outside of decks/. See shared/nav_bar/nav_bar.md.
  if ! grep -q 'name="siteprep-version-root"' "$html_file"; then
    local meta_tmp="${html_file}.meta.tmp"
    awk -v root="$rel_path" '
      !done && /<head>/ {
        print
        print "  <meta name=\"siteprep-version-root\" content=\"" root "\">"
        done = 1
        next
      }
      { print }
    ' "$html_file" > "$meta_tmp"
    mv "$meta_tmp" "$html_file"
  fi

  # Determine page context (root, deck, or section)
  local file_rel_path="${html_file#$OUTPUT_DIR/}"
  local page_type="root"
  local deck_path=""
  local section_path=""

  if [[ "$file_rel_path" =~ ^decks/([^/]+)/sections/([^/]+)/ ]]; then
    page_type="section"
    deck_path="../../index.html"
    section_path="overview.html"
  elif [[ "$file_rel_path" =~ ^decks/([^/]+)/index\.html$ ]]; then
    page_type="deck"
    deck_path="index.html"
  fi

  # The footer's markup and link list live in shared/site_footer/, next to the
  # nav bar they mirror - the build supplies only what it alone knows: the
  # version name and where this page sits in the tree. The library is loaded
  # from inside the <footer> element it fills, which keeps the rendering script
  # off the end of <body> (see BUILD-14) and gives it its mount point for free.
  local footer_attrs="data-version=\"$VERSION_NAME\" data-root=\"${rel_path}\""

  # Add deck link if applicable
  if [ "$page_type" = "deck" ] || [ "$page_type" = "section" ]; then
    footer_attrs="${footer_attrs} data-deck=\"${deck_path}\""
  fi

  # Add section link if applicable
  if [ "$page_type" = "section" ]; then
    footer_attrs="${footer_attrs} data-section=\"${section_path}\""
  fi

  local footer_html="  <footer class=\"site-footer\" ${footer_attrs}>\n"
  footer_html="${footer_html}    <script src=\"${rel_path}shared/site_footer/site_footer.js\"></script>\n"
  footer_html="${footer_html}  </footer>"

  # Insert footer immediately before the closing body tag.
  # Split the line at </body> rather than printing the footer above the whole
  # line: pages that close an inline <script> on the same line as </body> would
  # otherwise get the footer markup injected inside that still-open script,
  # which breaks the script with a syntax error.
  if grep -q "</body>" "$html_file"; then
    # Use a temporary file to avoid in-place editing issues
    local tmp_file="${html_file}.tmp"
    awk -v footer="$footer_html" '
      !injected && index($0, "</body>") {
        idx = index($0, "</body>")
        before = substr($0, 1, idx - 1)
        if (before != "") print before
        print footer
        print substr($0, idx)
        injected = 1
        next
      }
      { print }
    ' "$html_file" > "$tmp_file"
    mv "$tmp_file" "$html_file"
  fi
}

# Inject version info into all HTML files
echo "Injecting version info into HTML files..."
while IFS= read -r -d '' html_file; do
  file_rel_path="${html_file#$OUTPUT_DIR/}"
  if [[ "$file_rel_path" == demos/* && "$file_rel_path" != "demos/index.html" ]]; then
    continue
  fi
  # A test preview is the same files the release will be, so it is skipped for
  # the same reason: a footer here and none in demos/ would make the preview
  # render differently from what it is previewing.
  if [[ "$file_rel_path" == preview/* ]]; then
    continue
  fi
  inject_version_footer "$html_file"
done < <(find "$OUTPUT_DIR" -name "*.html" -type f -print0)

# Include standalone demos and previews, which skip the version footer.
cp "$ROOT_DIR/robots.txt" "$OUTPUT_DIR/robots.txt"
find "$OUTPUT_DIR" -type f \( -iname '*.html' -o -iname '*.htm' \) -exec node "$ROOT_DIR/scripts/robots.mjs" apply {} +

"$ROOT_DIR/scripts/build_tests.sh"

# Informational only - reports on shared-library adoption and page navigation
# without ever failing the build (decks are free to diverge from both).
"$ROOT_DIR/scripts/audit_shared_usage.sh"

printf 'Build complete. Output stored in %s\n' "$OUTPUT_DIR"
printf 'Version: %s (Branch: %s)\n' "$VERSION_NAME" "$BRANCH_NAME"
