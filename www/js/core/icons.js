// Modul ikon SVG inline kustom (gaya konsisten: garis tebal, sudut membulat, tanpa emoji)
(function (global) {
  'use strict';

  const SUD = (global.SUD = global.SUD || {});

  const SVG_PATHS = {
    starCoin:
      '<circle cx="12" cy="12" r="9.5"/>' +
      '<path d="M12 6.8l1.55 3.14 3.46.5-2.5 2.44.59 3.45L12 14.7l-3.1 1.63.59-3.45-2.5-2.44 3.46-.5z"/>',
    leaf:
      '<path d="M19 4C11 4 6 8.5 6 15.5c0 1.8.6 3.2 1.5 4.5"/>' +
      '<path d="M7.5 20c6.5 0 11.5-4.5 11.5-12V4"/>' +
      '<path d="M7.5 16.5c2.8-2.8 5.5-5 9.5-7"/>',
    missionCheck:
      '<rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/>' +
      '<path d="M8 12.2l2.7 2.8 5.3-5.6"/>',
    shopBag:
      '<path d="M6 8h12l1 12.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20.5L6 8z"/>' +
      '<path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    wallet:
      '<rect x="3" y="5.5" width="18" height="13" rx="3"/>' +
      '<path d="M16 12h5"/>' +
      '<circle cx="16.5" cy="12" r="1"/>',
    profile:
      '<circle cx="12" cy="8.5" r="3.8"/>' +
      '<path d="M5 19.5c.8-3.2 3.6-5 7-5s6.2 1.8 7 5"/>',
    calendar:
      '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/>' +
      '<path d="M3.5 9.5h17"/>' +
      '<path d="M8 3.2v3.2M16 3.2v3.2"/>',
    settings:
      '<circle cx="12" cy="12" r="3"/>' +
      '<path d="M12 3.5v2M12 18.5v2M4.9 7.1l1.7 1M17.4 15.9l1.7 1M3.5 12h2M18.5 12h2M4.9 16.9l1.7-1M17.4 8.1l1.7-1"/>',
    trophy:
      '<path d="M7 4.5h10v5a5 5 0 0 1-10 0v-5z"/>' +
      '<path d="M7 6.5H4.5a1.5 1.5 0 0 0 0 3H7M17 6.5h2.5a1.5 1.5 0 0 1 0 3H17"/>' +
      '<path d="M12 14.5v4M8.5 19.5h7"/>',
    plus:
      '<path d="M12 5v14M5 12h14"/>',
    edit:
      '<path d="M15.5 4.5l4 4L9 19H5v-4L15.5 4.5z"/>',
    trash:
      '<path d="M4.5 7h15"/>' +
      '<path d="M9.5 4h5v3h-5z"/>' +
      '<path d="M6.5 7l1 13h9l1-13"/>',
    camera:
      '<rect x="3.5" y="6.5" width="17" height="13" rx="3"/>' +
      '<path d="M8.5 6.5l1.3-2h4.4l1.3 2"/>' +
      '<circle cx="12" cy="13" r="3"/>',
    close:
      '<path d="M6 6l12 12M18 6L6 18"/>',
    info:
      '<circle cx="12" cy="12" r="9"/>' +
      '<path d="M12 11v5M12 8h.01"/>',
    refresh:
      '<path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5"/>' +
      '<path d="M20 4.5v4h-4"/>' +
      '<path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5"/>' +
      '<path d="M4 19.5v-4h4"/>',
    arrowUp:
      '<path d="M12 18V6M7 11l5-5 5 5"/>',
    arrowDown:
      '<path d="M12 6v12M7 13l5 5 5-5"/>',
    chevronRight:
      '<path d="M9.5 6.5L15 12l-5.5 5.5"/>',
    chevronLeft:
      '<path d="M14.5 6.5L9 12l5.5 5.5"/>',
    check:
      '<path d="M5.5 12.5l4.2 4.2L18.5 8"/>',
    flame:
      '<path d="M12 3.5c2.2 2.4 4.8 4.9 4.8 8.2a4.8 4.8 0 1 1-9.6 0c0-1.6.6-3 1.5-4.3.2 1.4 1.1 2.2 2 2.5-.2-2.2.3-4.3 1.3-6.4z"/>',
    bolt:
      '<path d="M13 3L5.5 13.5h5.5l-1 7.5L18.5 10.5H13L13 3z"/>',
    target:
      '<circle cx="12" cy="12" r="8.5"/>' +
      '<circle cx="12" cy="12" r="4.5"/>' +
      '<circle cx="12" cy="12" r="1.2"/>',
    bell:
      '<path d="M6.5 16.5h11l-1.2-2.2V10a4.3 4.3 0 0 0-8.6 0v4.3l-1.2 2.2z"/>' +
      '<path d="M10.2 19a2 2 0 0 0 3.6 0"/>',
    speaker:
      '<path d="M5 10v4h3.5l4.5 3.5V6.5L8.5 10H5z"/>' +
      '<path d="M16.5 9a4.5 4.5 0 0 1 0 6"/>' +
      '<path d="M18.8 6.8a7.5 7.5 0 0 1 0 10.4"/>',
    levelStar:
      '<path d="M12 3.5l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15.8l-4.8 2.6.9-5.4-3.9-3.8 5.4-.8z"/>',
    // Ikon baru Tahap 3
    tag:
      '<path d="M12.5 3.5H6a2.5 2.5 0 0 0-2.5 2.5v6.5l8.8 8.8a2 2 0 0 0 2.8 0l5.2-5.2a2 2 0 0 0 0-2.8l-7.8-9.8z"/>' +
      '<circle cx="8" cy="8" r="1.2"/>',
    award:
      '<circle cx="12" cy="9" r="5.5"/>' +
      '<path d="M8.5 13.8L7 21l5-2.5L17 21l-1.5-7.2"/>',
    chart:
      '<path d="M4 19.5h16"/>' +
      '<rect x="5.5" y="12" width="3" height="7.5" rx="1"/>' +
      '<rect x="10.5" y="8" width="3" height="11.5" rx="1"/>' +
      '<rect x="15.5" y="4.5" width="3" height="15" rx="1"/>',
    download:
      '<path d="M12 4v11M7.5 11.5L12 16l4.5-4.5"/>' +
      '<path d="M4.5 19.5h15"/>',
    upload:
      '<path d="M12 16V5M7.5 9.5L12 5l4.5 4.5"/>' +
      '<path d="M4.5 19.5h15"/>',
    copy:
      '<rect x="9" y="9" width="11" height="11" rx="2"/>' +
      '<path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>'
  };

  function render(name, extraClass) {
    const inner = SVG_PATHS[name] || SVG_PATHS.info;
    const cls = extraClass ? `svg-icon ${extraClass}` : 'svg-icon';
    return (
      `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
      `stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
      `${inner}</svg>`
    );
  }

  SUD.Icons = { render };
})(window);
