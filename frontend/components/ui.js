(function () {
  "use strict";

  var paths = {
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.4"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.4"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.4"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.4"/>',
    spark: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z"/>',
    leaf: '<path d="M20.5 3.5C12 3.5 5.4 5.9 4.1 12.1c-.8 3.6 1.5 6.4 4.7 6.8 5.1.6 11-5.5 11.7-15.4Z"/><path d="M3 21c3.2-7 8-11 14-14"/>',
    bug: '<path d="M8 9h8a3 3 0 0 1 3 3v5a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5v-5a3 3 0 0 1 3-3Z"/><path d="M9 9V7a3 3 0 0 1 6 0v2M3 13h4m12 0h3M4 19h4m11 0h2M6 5l3 3m9-3-3 3M12 12v8"/>',
    flask: '<path d="M9 3h6m-5 0v6.3L4.5 18a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.3V3"/><path d="M7 16h10M10 12h4"/>',
    landmark: '<path d="m3 9 9-6 9 6M4 10h16M5 10v9m4-9v9m6-9v9m4-9v9M3 21h18"/>',
    search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/>',
    history: '<path d="M3 12a9 9 0 1 0 2.6-6.4L3 8"/><path d="M3 3v5h5m4-1v5l3.5 2"/>',
    message: '<path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H7l-4 2v-7.5A7.5 7.5 0 0 1 10.5 6H12"/><path d="M15 3h6m-3-3v6m-1 5h4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
    headset: '<path d="M3 13v-2a9 9 0 0 1 18 0v2"/><path d="M3 13h4v7H5a2 2 0 0 1-2-2v-5Zm18 0h-4v7h2a2 2 0 0 0 2-2v-5ZM12 21h3"/>',
    "arrow-right": '<path d="M5 12h14m-6-6 6 6-6 6"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18m-13 4h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>',
    "chevron-down": '<path d="m6 9 6 6 6-6"/>',
    more: '<circle cx="5" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1" fill="currentColor" stroke="none"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    trash: '<path d="M4 7h16m-10 4v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
    send: '<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>',
    mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/>',
    volume: '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13"/>',
    pause: '<path d="M8 5h3v14H8zM15 5h3v14h-3z"/>',
    play: '<path d="m7 4 13 8-13 8V4Z"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
    book: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v18H6.5A2.5 2.5 0 0 0 4 22V4.5Z"/><path d="M4 17a2.5 2.5 0 0 1 2.5-2.5H20M8 6h7"/>',
    shield: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
    external: '<path d="M14 3h7v7m-1-6-9 9"/><path d="M19 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
    droplet: '<path d="M12 22a7 7 0 0 0 7-7c0-4-7-13-7-13S5 11 5 15a7 7 0 0 0 7 7Z"/><path d="M9 16a3 3 0 0 0 3 3"/>',
    seed: '<path d="M12 21v-9"/><path d="M12 12C5 12 4 6 4 4c5 0 8 2 8 8Zm0 2c0-6 5-8 8-8 0 4-1 9-8 9"/>',
    sprout: '<path d="M12 22v-9"/><path d="M12 13c0-6-4-9-9-9 0 5 3 9 9 9Zm0-2c0-5 3-8 9-8 0 5-3 8-9 8Z"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>'
  };

  function icon(name, size) {
    return '<svg class="icon" width="' + (size || 18) + '" height="' + (size || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[name] || paths.info) + '</svg>';
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, function (character) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
    });
  }

  function toast(message, kind) {
    var region = document.getElementById("toastRegion");
    if (!region) return;
    var item = document.createElement("div");
    item.className = "toast" + (kind === "error" ? " toast-error" : "");
    item.innerHTML = icon(kind === "error" ? "info" : "check", 17) + "<span>" + escapeHTML(message) + "</span>";
    region.appendChild(item);
    requestAnimationFrame(function () { item.classList.add("toast-visible"); });
    window.setTimeout(function () {
      item.classList.remove("toast-visible");
      window.setTimeout(function () { item.remove(); }, 220);
    }, 3200);
  }

  function relativeDate(value) {
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Recently";
    var elapsed = Date.now() - date.getTime();
    if (elapsed < 60000) return "Just now";
    if (elapsed < 3600000) return Math.floor(elapsed / 60000) + " min ago";
    if (elapsed < 86400000) return Math.floor(elapsed / 3600000) + " hr ago";
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  window.KisanUI = { icon: icon, escapeHTML: escapeHTML, toast: toast, relativeDate: relativeDate };
})();
