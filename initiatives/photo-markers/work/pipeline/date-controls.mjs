// Keep text as the form value, including incomplete dates and IANA aliases.
// Only accepted picker changes should reset an ambiguous-hour choice.
function choose(input, value) {
  if (input.value === value) return;
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

export function setupDateControls(detectedZone) {
  const date = document.getElementById("date");
  const calendar = document.getElementById("calendar");
  function syncDate() {
    calendar.value = date.value >= calendar.min && date.value <= calendar.max ? date.value : "";
  }
  syncDate();
  date.addEventListener("input", syncDate);
  calendar.addEventListener("input", event => {
    event.stopPropagation();
    if (calendar.validity.valid) choose(date, calendar.value);
  });
  // A native click still works where showPicker is unavailable or restricted.
  function openCalendar() {
    try { calendar.showPicker?.(); } catch { /* Native picker owns the gesture. */ }
  }
  calendar.addEventListener("click", openCalendar);
  calendar.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openCalendar();
    }
  });
  setupTimezone(document.getElementById("timezone"), detectedZone);
}

function availableZones() {
  try { return Intl.supportedValuesOf("timeZone"); }
  catch {
    // Older browsers can still resolve typed IANA names.
    return [
      "Africa/Johannesburg", "America/Chicago", "America/Denver", "America/Guayaquil",
      "America/Los_Angeles", "America/New_York", "Asia/Kolkata", "Asia/Tokyo",
      "Australia/Brisbane", "Australia/Sydney", "Europe/London", "Europe/Paris",
      "Pacific/Auckland"
    ];
  }
}

// A datalist filters on the existing value even when the user clicks its
// caret. Only filter on typing. The explicit button always offers all zones.
export function setupTimezone(input, detectedZone) {
  const prefix = input.id === "timezone" ? "" : "batch-";
  const wrapper = document.createElement("div");
  wrapper.className = "picker";
  const toggle = document.createElement("button");
  toggle.id = prefix + "zone-toggle";
  toggle.type = "button";
  toggle.className = "zone-toggle";
  toggle.setAttribute("aria-label", "Browse all timezones");
  toggle.setAttribute("aria-haspopup", "listbox");
  const list = document.createElement("div");
  list.id = prefix + "zones";
  list.className = "zone-options";
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", "Timezones");
  input.before(wrapper);
  wrapper.append(input, toggle, list);
  input.autocomplete = "off";
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  for (const control of [input, toggle]) control.setAttribute("aria-controls", list.id);

  const zones = [...new Set(["UTC", detectedZone, ...availableZones()].filter(Boolean))];
  let index = -1;
  let filtered = false;
  function expand(open) {
    list.hidden = !open;
    for (const control of [input, toggle]) control.setAttribute("aria-expanded", String(open));
    if (!open) {
      index = -1;
      input.removeAttribute("aria-activedescendant");
    }
  }
  function highlight(next) {
    list.children[index]?.setAttribute("aria-selected", "false");
    index = next;
    const option = list.children[index];
    if (!option) return;
    option.setAttribute("aria-selected", "true");
    input.setAttribute("aria-activedescendant", option.id);
    list.scrollTop = option.offsetTop - (list.clientHeight - option.offsetHeight) / 2;
  }
  function show(query = "") {
    filtered = Boolean(query);
    const matches = zones.filter(zone => zone.toLowerCase().includes(query));
    expand(false);
    list.replaceChildren(...matches.map((zone, i) => {
      const option = document.createElement("div");
      option.id = list.id + "-" + i;
      option.textContent = zone;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      return option;
    }));
    if (matches.length) {
      // Keep the list on screen when the field is near the bottom, including
      // when the on-screen keyboard has reduced the visible viewport.
      const rect = input.getBoundingClientRect();
      const top = window.visualViewport?.offsetTop ?? 0;
      const above = rect.top - top;
      const below = top + (window.visualViewport?.height ?? window.innerHeight) - rect.bottom;
      const upward = below < 270 && above > below;
      list.classList.toggle("opens-up", upward);
      list.style.maxHeight = `min(16rem, ${Math.max(46, (upward ? above : below) - 12)}px)`;
      expand(true);
      list.scrollTop = 0;
      highlight(matches.indexOf(input.value));
    }
  }
  function select(option) {
    choose(input, option.textContent);
    expand(false);
    input.focus();
  }
  expand(false);
  input.addEventListener("input", () => {
    const query = input.value.trim().toLowerCase().replaceAll(" ", "_");
    if (zones.includes(input.value)) expand(false);
    else show(query);
  });
  input.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (list.hidden) show();
      const count = list.children.length;
      highlight(event.key === "ArrowDown" ? (index + 1) % count : index <= 0 ? count - 1 : index - 1);
    } else if (!list.hidden && event.key === "Escape") {
      event.preventDefault();
      expand(false);
    } else if (!list.hidden && event.key === "Enter" && (index >= 0 || filtered)) {
      event.preventDefault();
      select(list.children[Math.max(0, index)]);
    }
  });
  // Safari otherwise blurs the input before this button's click.
  toggle.addEventListener("mousedown", event => event.preventDefault());
  toggle.addEventListener("click", () => {
    input.focus();
    if (list.hidden || filtered) {
      input.select();
      show();
    } else expand(false);
  });
  list.addEventListener("mousedown", event => event.preventDefault());
  list.addEventListener("click", event => {
    if (event.target.parentNode === list) select(event.target);
  });
  wrapper.addEventListener("focusout", event => {
    if (!wrapper.contains(event.relatedTarget)) expand(false);
  });
}
