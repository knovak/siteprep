#!/usr/bin/env bash
# Shared by the site build and isolated catalog tests.
# Emit the <head> and header shared by every site-level TOC page.
#   $1 output file   $2 <title>   $3 tag label   $4 prefix to the output root
#   $5 nav button to mark as current   $6 intro paragraphs (HTML)
toc_page_open() {
  local out_file="$1" page_title="$2" tag_label="$3" prefix="$4" nav_current="$5" intro="$6"

  local body_attrs=""
  if [[ "$nav_current" == skills ]]; then body_attrs=' class="skills-page"'; fi
  cat > "$out_file" <<EOF_TOC_OPEN
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="siteprep-version-root" content="${prefix}">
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
<body${body_attrs}>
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

skills_template() {
  toc_page_open "$1" '{{TITLE}}' 'Skills' '{{ROOT}}' 'skills' '{{INTRO}}'
  echo '{{CONTENT}}' >> "$1"
  toc_page_close "$1"
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  set -euo pipefail
  skills_template "${1:?usage: bash scripts/toc_page.sh TEMPLATE}"
fi
