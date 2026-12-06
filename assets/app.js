/* Mobile map for the 16–21 Dec 2026 Taiwan itinerary. */
(function () {
  "use strict";

  const TRIP = window.TRIP;
  const app = document.getElementById("app");
  const topEl = document.getElementById("top");
  const sheet = document.getElementById("sheet");
  const sheetHead = document.getElementById("sheet-head");
  const sheetBody = document.getElementById("sheet-body");
  const handle = document.getElementById("handle");
  const mapEl = document.getElementById("map");

  if (!TRIP || typeof L === "undefined") {
    app.textContent = "地图没有载入。请联网后刷新。";
    return;
  }

  const ACCENT = "#2f6a64";
  const CATS = [
    ["eat", "吃"],
    ["drink", "喝"],
    ["shop", "逛"],
    ["bar", "酒吧"],
    ["sight", "景点"],
    ["hotel", "酒店"],
  ];
  const CAT_LABEL = Object.fromEntries(CATS);
  const ICONS = {
    eat: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 2.2v3.4M3.3 2.2v2.4c0 .8.5 1.3 1.7 1.3S6.7 5.4 6.7 4.6V2.2M5 6.1V13.5M10.2 2.4c.9 1.5 1.3 2.7 1.3 4.2 0 1.1-.7 1.9-1.7 2.1V13.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    drink: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 3.2h7.2v4.2a3.6 3.6 0 0 1-7.2 0V3.2zM11.2 4.4h1.1a1.7 1.7 0 0 1 0 3.4h-1.1" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    shop: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6.2h8l-.7 7H4.7L4 6.2zM6.1 6.2V4.7a1.9 1.9 0 0 1 3.8 0v1.5" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    bar: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.6 2.4h6.8L10 8.2a2.2 2.2 0 0 1-4 0L4.6 2.4zM8 8.4V13M6.1 13.4h3.8" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    sight: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.4 12.6 6.2 6.4 8.4 9.3 10.3 6.8 13.6 12.6z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
    hotel: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.6 7.2 8 2.8l5.4 4.4V13H9.6V9.2H6.4V13H2.6V7.2z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
    wish: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.2 9.1 6.2 13.2 8 9.1 9.8 8 13.8 6.9 9.8 2.8 8 6.9 6.2z" fill="currentColor"/></svg>',
  };

  const state = {
    day: 0,
    day3Mode: "tainan",
    cats: new Set(CATS.map(function (c) { return c[0]; })),
    showOptional: true,
    showWish: false,
    wishView: false,
    wishCities: new Set(["臺北", "臺南", "高雄"]),
    wishCats: new Set(["eat", "drink", "shop"]),
    wishCityTouched: false,
    selected: null,
    filtersOpen: false,
    headsDismissed: false,
    headsOpen: false,
    sheetLevel: 0,
    peekH: 172,
  };

  const catalog = new Map();
  TRIP.days.forEach(function (day) {
    day.slots.forEach(function (slot) {
      slot.places.forEach(function (p) {
        catalog.set(p.id, { kind: "place", dayId: day.id, place: p });
      });
    });
  });
  Object.keys(TRIP.hotels).forEach(function (key) {
    catalog.set("hotel-" + key, { kind: "hotel", hotel: TRIP.hotels[key] });
  });
  TRIP.wishlist.forEach(function (w) {
    catalog.set(w.id, { kind: "wish", wish: w });
  });

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function mobile() {
    return window.matchMedia("(max-width: 859px)").matches;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function safeHref(url) {
    try {
      const u = new URL(url);
      if (u.protocol === "https:") return u.href;
    } catch (e) { /* ignore */ }
    return "";
  }
  function mapsHref(name, address, city) {
    const q = [name, address || city || ""].filter(Boolean).join(" ");
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
  }
  function currentDay() {
    return TRIP.days.find(function (d) { return d.id === state.day; }) || null;
  }
  function activeCities() {
    if (state.day === 0) return null;
    const day = currentDay();
    const set = new Set(day.cities);
    if (day.id === 3 && state.day3Mode === "taichung") set.add("臺中");
    return set;
  }
  function slotOn(slot) {
    if (slot.when === "taichung") return state.day3Mode === "taichung";
    if (slot.when === "direct") return state.day3Mode !== "taichung";
    return true;
  }
  function shown(p) {
    if (p.branch === "taichung") return state.day3Mode === "taichung";
    if (p.o) return state.showOptional;
    return true;
  }
  function onRoute(p) {
    if (p.lat == null || p.lng == null) return false;
    if (p.branch === "taichung") return state.day3Mode === "taichung";
    return !p.o;
  }
  function onMap(p) {
    return shown(p) && p.lat != null && p.lng != null && state.cats.has(p.c);
  }
  function slotText(slot) {
    let text = slot.note || "";
    if (slot.notePlus && state.day3Mode === "taichung") {
      text = text ? text + "。" + slot.notePlus : slot.notePlus;
    }
    return text;
  }
  function promoted(p) {
    return p.branch === "taichung" && state.day3Mode === "taichung";
  }
  function isOptionalPin(p) {
    return !!p.o && !promoted(p);
  }
  function numberMap(day) {
    const map = new Map();
    let n = 0;
    day.slots.forEach(function (slot) {
      if (!slotOn(slot)) return;
      slot.places.forEach(function (p) {
        if (!shown(p) || p.lat == null || p.lng == null) return;
        map.set(p.id, ++n);
      });
    });
    return map;
  }
  function sheetStops() {
    const h = window.innerHeight;
    return [state.peekH || 172, Math.round(h * 0.5), Math.round(h * 0.9)];
  }
  function setSheetHeight(h) {
    if (!mobile()) return;
    const max = Math.round(window.innerHeight * 0.92);
    const next = Math.max(132, Math.min(max, Math.round(h)));
    sheet.style.height = next + "px";
    document.documentElement.style.setProperty("--sheet-h", next + "px");
  }
  function setSheetLevel(level) {
    state.sheetLevel = level;
    setSheetHeight(sheetStops()[level]);
  }
  function fitPeek() {
    if (!mobile() || state.sheetLevel !== 0) return;
    const needed = handle.offsetHeight + sheetHead.offsetHeight + 4;
    state.peekH = Math.min(Math.max(needed, 148), Math.round(window.innerHeight * 0.42));
    setSheetHeight(state.peekH);
  }

  const map = L.map(mapEl, {
    zoomControl: false,
    attributionControl: true,
    minZoom: 6,
    maxZoom: 19,
    zoomSnap: 0,
    zoomDelta: 1,
    wheelPxPerZoomLevel: 70,
  });
  /* CARTO Positron/Voyager currently return an API-key watermark, so this stays on OSM. */
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    subdomains: "abc",
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  L.control.zoom({ position: "bottomright" }).addTo(map);
  map.attributionControl.setPrefix(false);
  map.getContainer().setAttribute("aria-label", "台湾行程地图");

  const routeLayer = L.layerGroup().addTo(map);
  const cluster = L.markerClusterGroup({
    maxClusterRadius: 40,
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    polygonOptions: { stroke: false, color: "transparent", opacity: 0, fillOpacity: 0, weight: 0 },
    zoomToBoundsOnClick: true,
    disableClusteringAtZoom: 17,
    spiderfyDistanceMultiplier: 1.4,
    removeOutsideVisibleBounds: false,
    iconCreateFunction: function (group) {
      return L.divIcon({
        className: "cluster-wrap",
        html: '<div class="cluster-bubble">' + group.getChildCount() + "</div>",
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });
    },
  }).addTo(map);
  const hotelLayer = L.layerGroup().addTo(map);
  const wishLayer = L.layerGroup().addTo(map);
  const cityLayer = L.layerGroup().addTo(map);
  const registry = new Map();
  let focusToken = 0;

  function spread(points) {
    const parent = points.map(function (_, i) { return i; });
    function find(i) {
      if (parent[i] !== i) parent[i] = find(parent[i]);
      return parent[i];
    }
    function near(a, b) {
      return Math.abs(a.lat - b.lat) < 0.00032 && Math.abs(a.lng - b.lng) < 0.00032;
    }
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        if (near(points[i], points[j])) parent[find(j)] = find(i);
      }
    }
    const groups = new Map();
    points.forEach(function (p, i) {
      const root = find(i);
      if (!groups.has(root)) groups.set(root, []);
      groups.get(root).push(p);
    });
    const pos = new Map();
    groups.forEach(function (group) {
      if (group.length === 1) {
        pos.set(group[0].id, L.latLng(group[0].lat, group[0].lng));
        return;
      }
      const lat0 = group.reduce(function (s, p) { return s + p.lat; }, 0) / group.length;
      const lng0 = group.reduce(function (s, p) { return s + p.lng; }, 0) / group.length;
      const sep = 40 / 90000;
      const radius = sep / (2 * Math.sin(Math.PI / group.length));
      group.forEach(function (p, i) {
        const ang = -Math.PI / 2 + (2 * Math.PI * i) / group.length;
        pos.set(p.id, L.latLng(
          lat0 + radius * Math.cos(ang),
          lng0 + (radius * Math.sin(ang)) / Math.cos((lat0 * Math.PI) / 180)
        ));
      });
    });
    return pos;
  }

  function iconFrom(spec, on) {
    if (spec.type === "place") {
      const p = spec.place;
      const cls = ["pin", "c-" + p.c];
      if (isOptionalPin(p)) cls.push("is-opt");
      if (p.closed) cls.push("is-closed");
      if (on) cls.push("is-on");
      const num = spec.num ? '<span class="pin-no">' + spec.num + "</span>" : "";
      return L.divIcon({
        className: "pin-wrap",
        html: '<div class="' + cls.join(" ") + '">' + (ICONS[p.c] || "") + num + "</div>",
        iconSize: [44, 26],
        iconAnchor: [22, 13],
      });
    }
    if (spec.type === "hotel") {
      return L.divIcon({
        className: "pin-wrap",
        html: '<div class="hotel-pin' + (on ? " is-on" : "") + '">' + ICONS.hotel + "</div>",
        iconSize: [42, 42],
        iconAnchor: [21, 21],
      });
    }
    if (spec.type === "wish") {
      return L.divIcon({
        className: "pin-wrap",
        html: '<div class="wish-pin' + (on ? " is-on" : "") + '">' + ICONS.wish + "</div>",
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });
    }
    const city = spec.city;
    const anchor = city.float === "above" ? [39, 46] : city.float === "below" ? [39, -4] : [39, 21];
    return L.divIcon({
      className: "city-wrap",
      html: '<div class="city-pin' + (city.opt ? " is-opt" : "") + (on ? " is-on" : "") + '"><b>' +
        esc(city.n) + "</b><small>" + esc(city.sub) + "</small></div>",
      iconSize: [78, 42],
      iconAnchor: anchor,
    });
  }

  function addMarker(id, latlng, spec, layer, inCluster) {
    const marker = L.marker(latlng, {
      icon: iconFrom(spec, id === state.selected),
      zIndexOffset: spec.z || 0,
      keyboard: true,
      title: spec.title || "",
    });
    if (finePointer && spec.title) {
      marker.bindTooltip(esc(spec.title), { direction: "top", offset: [0, -16], opacity: 0.96, className: "tip" });
    }
    marker.on("click", function (e) {
      L.DomEvent.stopPropagation(e);
      if (spec.type === "city") {
        openDay(spec.city.day, spec.city.mode || "");
        return;
      }
      select(id);
    });
    layer.addLayer(marker);
    registry.set(id, { marker: marker, spec: spec, inCluster: inCluster });
  }

  function paintIcons() {
    registry.forEach(function (rec, id) {
      rec.marker.setIcon(iconFrom(rec.spec, id === state.selected));
      rec.marker.setZIndexOffset(id === state.selected ? 1600 : (rec.spec.z || 0));
    });
  }

  function clearLayers() {
    routeLayer.clearLayers();
    cluster.clearLayers();
    hotelLayer.clearLayers();
    wishLayer.clearLayers();
    cityLayer.clearLayers();
    registry.clear();
  }

  function drawLine(latlngs, style) {
    if (latlngs.length < 2) return;
    routeLayer.addLayer(L.polyline(latlngs, {
      interactive: false, color: "#ffffff", weight: 6, opacity: 0.7, lineCap: "round", lineJoin: "round",
      dashArray: style.dashArray || null,
    }));
    routeLayer.addLayer(L.polyline(latlngs, Object.assign({
      interactive: false, color: ACCENT, weight: 2.25, opacity: 0.72, lineCap: "round", lineJoin: "round",
    }, style)));
  }

  function renderOverview() {
    const cities = TRIP.cities;
    const byId = {};
    cities.forEach(function (c) { byId[c.id] = c; });
    const ll = function (id) { return [byId[id].lat, byId[id].lng]; };
    drawLine([ll("tpe"), ll("tnn1"), ll("khh"), ll("tnn2")], { dashArray: null, opacity: 0.85, weight: 2.5 });
    drawLine([ll("tpe"), ll("txg"), ll("tnn1")], { dashArray: "2 8", opacity: 0.55, weight: 2 });
    cities.forEach(function (city) {
      routeLayer.addLayer(L.circleMarker([city.lat, city.lng], {
        radius: 3.5, color: "#fff", weight: 2, fillColor: ACCENT, fillOpacity: city.opt ? 0.45 : 1, interactive: false,
      }));
      addMarker(city.id, [city.lat, city.lng], { type: "city", city: city, title: city.n, z: 400 }, cityLayer, false);
    });
    const wishPts = addWishes() || [];
    const placed = spread(wishPts);
    wishPts.forEach(function (item) {
      const at = placed.get(item.id) || L.latLng(item.lat, item.lng);
      addMarker(item.id, at, { type: "wish", wish: item.wish, title: item.wish.n, z: 900 }, wishLayer, false);
    });
  }

  function wishCatLabel(c) {
    if (c === "eat") return "吃";
    if (c === "drink") return "喝";
    if (c === "shop") return "買";
    return CAT_LABEL[c] || "";
  }
  function wishOnMap(w) {
    if (!state.showWish || w.lat == null || w.lng == null) return false;
    if (!state.wishCats.has(w.c) || !state.wishCities.has(w.ct)) return false;
    if ((w.c === "eat" || w.c === "drink" || w.c === "shop") && !state.cats.has(w.c)) return false;
    if (!state.wishView && !state.wishCityTouched && state.day !== 0) {
      const cities = activeCities();
      if (cities && !cities.has(w.ct)) return false;
    }
    return true;
  }
  function addWishes() {
    if (!state.showWish) return;
    const pts = [];
    TRIP.wishlist.forEach(function (w) {
      if (!wishOnMap(w)) return;
      pts.push({ id: w.id, lat: w.lat, lng: w.lng, wish: w });
    });
    return pts;
  }

  function renderDay(day) {
    const nums = numberMap(day);
    const points = [];
    day.slots.forEach(function (slot) {
      if (!slotOn(slot)) return;
      slot.places.forEach(function (p) {
        if (!onMap(p)) return;
        points.push({ id: p.id, lat: p.lat, lng: p.lng, place: p, num: nums.get(p.id) || 0 });
      });
    });
    const wishPts = addWishes() || [];
    const placed = spread(points.concat(wishPts));
    const line = [];
    day.slots.forEach(function (slot) {
      if (!slotOn(slot)) return;
      slot.places.forEach(function (p) {
        if (!onRoute(p) || !state.cats.has(p.c)) return;
        line.push([p.lat, p.lng]);
      });
    });
    drawLine(line, { dashArray: "5 8", opacity: 0.7, weight: 2.25 });
    points.forEach(function (item) {
      const at = placed.get(item.id) || L.latLng(item.lat, item.lng);
      addMarker(item.id, at, {
        type: "place", place: item.place, num: item.num, title: item.place.n, z: 200,
      }, cluster, true);
    });
    wishPts.forEach(function (item) {
      const at = placed.get(item.id) || L.latLng(item.lat, item.lng);
      addMarker(item.id, at, { type: "wish", wish: item.wish, title: item.wish.n, z: 900 }, wishLayer, false);
    });
    if (state.cats.has("hotel")) {
      const hotel = TRIP.hotels[day.hotel];
      addMarker("hotel-" + hotel.k, [hotel.lat, hotel.lng], {
        type: "hotel", hotel: hotel, title: hotel.n, z: 700,
      }, hotelLayer, false);
    }
  }

  function fitBounds(bounds, animate, maxZoom) {
    if (!bounds || !bounds.isValid || !bounds.isValid()) return;
    map.invalidateSize(false);
    const topPad = state.filtersOpen || !mobile() ? 118 : 76;
    const bottom = mobile() ? (parseInt(getComputedStyle(document.documentElement).getPropertyValue("--sheet-h"), 10) || state.peekH) + 18 : 28;
    const opts = {
      paddingTopLeft: [18, topPad],
      paddingBottomRight: [18, bottom],
      maxZoom: maxZoom,
      duration: 0.75,
    };
    if (animate && !reduceMotion && map.flyToBounds) map.flyToBounds(bounds, opts);
    else map.fitBounds(bounds, Object.assign({ animate: false }, opts));
  }

  function renderMap(fit, animate) {
    clearLayers();
    if (state.day === 0) renderOverview();
    else renderDay(currentDay());
    if (!fit) return;
    const bounds = L.latLngBounds([]);
    if (state.day === 0) {
      TRIP.cities.forEach(function (c) { bounds.extend([c.lat, c.lng]); });
      fitBounds(bounds, animate, 8);
      return;
    }
    registry.forEach(function (rec) {
      if (rec.spec.type === "wish") return;
      bounds.extend(rec.marker.getLatLng());
    });
    if (state.showWish) {
      registry.forEach(function (rec) {
        if (rec.spec.type === "wish") bounds.extend(rec.marker.getLatLng());
      });
    }
    fitBounds(bounds, animate, 16);
  }

  function linkHtml(links) {
    return (links || []).map(function (link) {
      const href = safeHref(link.href);
      if (!href) return "";
      return '<a class="link" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(link.label) + "</a>";
    }).join("");
  }

  function headItems(dayId) {
    if (dayId === 0) return TRIP.heads;
    return TRIP.heads.filter(function (item) { return item.days.indexOf(dayId) !== -1; });
  }

  function noteHtml(dayId) {
    if (state.headsDismissed) return "";
    const items = headItems(dayId);
    if (!items.length) return "";
    if (!state.headsOpen) {
      const label = dayId === 0 ? "闭店提醒 · " + TRIP.heads.length : "这天有店休息";
      return '<div class="note" id="heads"><button type="button" class="note-open" data-act="heads-open">' + label +
        '</button><button type="button" class="note-x" data-act="heads-dismiss" aria-label="关闭提醒">×</button></div>';
    }
    return '<div class="note open" id="heads"><div class="note-top"><span>行前注意</span>' +
      '<button type="button" data-act="heads-dismiss" aria-label="关闭提醒">×</button></div><ul>' +
      items.map(function (item) { return "<li>" + esc(item.text) + "</li>"; }).join("") + "</ul></div>";
  }

  function badges(p) {
    let html = "";
    if (isOptionalPin(p)) html += '<span class="badge opt">备选</span>';
    if (p.closed) html += '<span class="badge shut">休息</span>';
    return html;
  }

  function placeButton(p, num) {
    const dim = !state.cats.has(p.c);
    const numCls = "c-" + p.c + (num ? (isOptionalPin(p) ? " opt" : "") : " none");
    const numTxt = num ? String(num) : "·";
    const hours = p.hours
      ? '<span class="hrs' + (p.closed ? " shut" : "") + '">' + esc(p.hours) + "</span>"
      : '<span class="meta">未录营业时间</span>';
    const note = p.note ? '<span class="meta">' + esc(p.note) + "</span>" : "";
    const links = (p.links && p.links.length) ? '<div class="row-links">' + linkHtml(p.links) + "</div>" : "";
    return '<div class="row' + (dim ? " dim" : "") + (state.selected === p.id ? " sel" : "") + '">' +
      '<button type="button" data-act="place" data-id="' + esc(p.id) + '">' +
      '<span class="num ' + numCls + '">' + numTxt + "</span>" +
      '<span class="txt"><span class="nm">' + esc(p.n) + badges(p) + "</span>" +
      '<span class="meta">' + hours + "</span>" + note + "</span></button>" + links + "</div>";
  }

  function modeControl() {
    return '<div class="seg" role="group" aria-label="第3天路线">' +
      '<button type="button" data-act="mode" data-mode="tainan" aria-pressed="' + (state.day3Mode === "tainan") + '" class="' + (state.day3Mode === "tainan" ? "on" : "") + '">直达臺南</button>' +
      '<button type="button" data-act="mode" data-mode="taichung" aria-pressed="' + (state.day3Mode === "taichung") + '" class="' + (state.day3Mode === "taichung" ? "on" : "") + '">臺中速通</button>' +
      "</div>" +
      (state.day3Mode === "taichung"
        ? '<button type="button" class="zoomchip" data-act="zoomcity" data-city="臺中">看臺中</button><button type="button" class="zoomchip" data-act="zoomcity" data-city="臺南">看臺南</button>'
        : "");
  }

  function dayCardHtml(day) {
    if (!day) {
      return '<article class="daycard"><p class="kicker">12/16–12/21 · 两人</p><h2>台湾</h2>' +
        '<p class="quiet">' + esc(TRIP.depart) + "</p></article>";
    }
    const hotel = TRIP.hotels[day.hotel];
    return '<article class="daycard"><p class="kicker">D' + day.id + " · " + esc(day.date + " " + day.wd) + "</p>" +
      "<h2>" + esc(day.area) + "</h2>" +
      '<button type="button" class="hotel-line" data-act="place" data-id="hotel-' + hotel.k + '">' +
      '<span class="hotel-k">今晚 · ' + esc(hotel.stay) + "</span>" +
      '<span class="hotel-n">' + esc(hotel.n) + "</span></button>" +
      (day.id === 3 ? modeControl() : "") +
      "</article>";
  }

  function sheetLabel() {
    if (!mobile()) return "";
    if (state.sheetLevel === 0) return "展开";
    if (state.sheetLevel === 1) return "全屏";
    return "收起";
  }

  function renderPlan() {
    if (state.day === 0) {
      const days = TRIP.days.map(function (day) {
        return '<li><button type="button" data-act="day" data-day="' + day.id + '">' +
          "<b>D" + day.id + '</b><span class="when">' + esc(day.date + " " + day.wd) + "</span>" +
          '<span class="area">' + esc(day.area) + "</span></button></li>";
      }).join("");
      const stays = [["tango", 1], ["provintia", 3], ["chateau", 4], ["uij", 5]].map(function (pair) {
        const hotel = TRIP.hotels[pair[0]];
        return '<li><button type="button" data-act="stay" data-day="' + pair[1] + '" data-hotel="' + hotel.k + '">' +
          '<span class="stay-when">' + esc(hotel.stay + " · " + hotel.ct) + "</span>" +
          '<span class="stay-name">' + esc(hotel.n) + "</span></button></li>";
      }).join("");
      sheetBody.innerHTML =
        '<p class="blurb">臺北 → 臺南 → 高雄 → 臺南。虚线经过臺中，是备选。点城市或下面的一天。</p>' +
        '<div class="section-label">六天</div><ol class="daylist">' + days + "</ol>" +
        '<div class="section-label">住宿</div><ul class="stays">' + stays + "</ul>" +
        wishSection();
      return;
    }
    const day = currentDay();
    const nums = numberMap(day);
    let html = day.people ? '<p class="quiet">' + esc(day.people) + "</p>" : "";
    day.slots.forEach(function (slot) {
      if (!slotOn(slot)) return;
      const vis = slot.places.filter(shown);
      if (slot.places.length && !vis.length) return;
      const text = slotText(slot);
      html += '<section class="slot"><div class="slot-h"><h3>' + esc(slot.label) + "</h3>";
      if (text) html += "<p>" + esc(text) + "</p>";
      const slotLinks = linkHtml(slot.links);
      if (slotLinks) html += '<div class="slot-links">' + slotLinks + "</div>";
      html += "</div>";
      let group = "";
      vis.forEach(function (p) {
        if (p.group && p.group !== group) {
          group = p.group;
          html += '<div class="group-label">' + esc(group) + "</div>";
        }
        html += placeButton(p, nums.get(p.id) || 0);
      });
      html += "</section>";
    });
    html += wishSection();
    sheetBody.innerHTML = html;
  }

  function wishPinRows(list) {
    if (!list.length) return '<p class="blurb">沒有符合的店。</p>';
    const order = ["臺北", "臺南", "高雄"];
    let html = "";
    order.forEach(function (ct) {
      const rows = list.filter(function (w) { return w.ct === ct; });
      if (!rows.length) return;
      html += '<div class="wish-city">' + esc(ct) + "</div>";
      rows.forEach(function (w) {
        html += '<div class="row"><button type="button" class="wish-row" data-act="place" data-id="' + esc(w.id) + '">' +
          '<span class="num wish">草</span><span class="txt"><span class="nm">' + esc(w.n) +
          ' <span class="badge">' + esc(wishCatLabel(w.c)) + "</span></span>" +
          (w.tip ? '<span class="meta">' + esc(w.tip) + "</span>" : "") +
          "</span></button></div>";
      });
    });
    return html;
  }
  function guideItem(item) {
    const href = item.href ? safeHref(item.href) : "";
    return '<article class="guide-item"><div class="nm">' + esc(item.n) + "</div>" +
      (item.order ? '<p class="meta">' + esc(item.order) + "</p>" : "") +
      (item.note ? '<p class="meta">' + esc(item.note) + "</p>" : "") +
      (href ? '<p class="slot-links"><a class="link" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">來源</a></p>' : "") +
      "</article>";
  }
  function wishPageHtml() {
    const guide = TRIP.wishGuide || { teas: [], goods: [], more: [], teaNote: "" };
    const pins = TRIP.wishlist.filter(function (w) {
      return w.lat != null && state.wishCities.has(w.ct) && state.wishCats.has(w.c);
    });
    const cityChips = ["臺北", "臺南", "高雄"].map(function (ct) {
      const on = state.wishCities.has(ct);
      return '<button type="button" class="chip' + (on ? " on" : "") + '" data-act="wishcity" data-city="' + ct + '" aria-pressed="' + on + '">' + ct + "</button>";
    }).join("");
    const catChips = [["eat", "吃"], ["drink", "喝"], ["shop", "買"]].map(function (pair) {
      const on = state.wishCats.has(pair[0]);
      return '<button type="button" class="chip ' + pair[0] + (on ? " on" : "") + '" data-act="wishcat" data-cat="' + pair[0] + '" aria-pressed="' + on + '">' + pair[1] + "</button>";
    }).join("");
    return '<div class="wishpage"><div class="wishfilters">' + cityChips + catChips + "</div>" +
      '<div class="section-label">地圖上的店</div>' + wishPinRows(pins) +
      '<div class="section-label">連鎖茶飲</div><p class="quiet">' + esc(guide.teaNote || "") + "</p>" +
      guide.teas.map(guideItem).join("") +
      '<div class="section-label">購物</div>' + guide.goods.map(guideItem).join("") +
      '<div class="section-label">其他</div>' + guide.more.map(guideItem).join("") +
      "</div>";
  }
  function wishSection() {
    if (!state.showWish || state.wishView) return "";
    const list = TRIP.wishlist.filter(wishOnMap);
    if (!list.length) return "";
    return '<div class="wish-block"><div class="section-label">種草</div>' + wishPinRows(list) +
      '<p class="slot-links"><button type="button" class="link" data-act="wishpage">看完整種草清單</button></p></div>';
  }

  function renderDetail() {
    const item = catalog.get(state.selected);
    if (!item) {
      state.selected = null;
      renderPlan();
      return;
    }
    if (item.kind === "place") {
      const p = item.place;
      const links = (p.links || []).concat(p.showSlotLinks ? (p.slotLinks || []) : []);
      const note = p.note && (p.slotNote || "").indexOf(p.note) === -1 ? p.note : "";
      const slotNote = slotText({ note: p.slotNote, notePlus: p.slotNotePlus });
      sheetBody.innerHTML =
        (p.closed ? '<div class="banner shut">当天休息</div>' : "") +
        (p.warn ? '<div class="banner warn">' + esc(p.warn) + "</div>" : "") +
        '<div class="detail"><div class="detail-kicker"><i class="dot ' + esc(p.c) + '"></i>' +
        esc(CAT_LABEL[p.c] || "") + badges(p) + "</div><h3>" + esc(p.n) + "</h3>" +
        '<p class="kv"><b>时段</b>' + esc(p.slotLabel || "") + "</p>" +
        (slotNote ? '<p class="kv"><b>时段备注</b>' + esc(slotNote) + "</p>" : "") +
        '<p class="kv"><b>当天营业</b>' + esc(p.hours || "未录营业时间") + "</p>" +
        (note ? '<p class="kv"><b>备注</b>' + esc(note) + "</p>" : "") +
        (p.a ? '<p class="kv"><b>地址</b>' + esc(p.a) + "</p>" : '<p class="missing">表里没有地址。</p>') +
        (p.lat == null ? '<p class="missing">这份表没有坐标，地图上不标这个点。</p>' : "") +
        (links.length ? '<div class="slot-links">' + linkHtml(links) + "</div>" : "") +
        '<a class="maps" href="' + esc(mapsHref(p.n, p.a, p.ct)) + '" target="_blank" rel="noopener noreferrer">在 Google 地图中打开</a></div>';
      return;
    }
    if (item.kind === "hotel") {
      const h = item.hotel;
      sheetBody.innerHTML =
        '<div class="detail"><div class="detail-kicker">住宿</div><h3>' + esc(h.n) + "</h3>" +
        '<p class="kv"><b>哪几晚</b>' + esc(h.stay + " · " + h.ct) + "</p>" +
        '<p class="kv"><b>地址</b>' + esc(h.a) + "</p>" +
        '<a class="maps" href="' + esc(mapsHref(h.n, h.a, h.ct)) + '" target="_blank" rel="noopener noreferrer">在 Google 地图中打开</a></div>';
      return;
    }
    const w = item.wish;
    const hours = (w.hoursList || []).filter(function (h) { return h.hours; }).map(function (h) {
      return '<li class="' + (h.day === state.day ? "now" : "") + '">' + esc(h.label) + " · " + esc(h.hours) + "</li>";
    }).join("");
    sheetBody.innerHTML =
      '<div class="detail"><div class="detail-kicker"><i class="dot ' + esc(w.c) + '"></i>種草 · ' + esc(w.ct) + " · " + esc(wishCatLabel(w.c)) + "</div>" +
      "<h3>" + esc(w.n) + "</h3>" +
      (w.tip ? '<p class="kv"><b>備註</b>' + esc(w.tip) + "</p>" : "") +
      (hours ? '<p class="kv"><b>營業</b></p><ul class="hours-list">' + hours + "</ul>" : "") +
      ((w.links && w.links.length) ? '<div class="slot-links">' + linkHtml(w.links) + "</div>" : "") +
      (w.a ? '<p class="kv"><b>地址</b>' + esc(w.a) + "</p>" : "") +
      '<a class="maps" href="' + esc(mapsHref(w.n, w.a, w.ct)) + '" target="_blank" rel="noopener noreferrer">在 Google 地圖中打開</a></div>';
  }

  function renderSheet() {
    const day = currentDay();
    const tool = mobile() ? '<button type="button" class="texty" data-act="sheet">' + sheetLabel() + "</button>" : "";
    if (state.selected && catalog.has(state.selected)) {
      sheetHead.innerHTML =
        '<div class="head-tools"><button type="button" class="back" data-act="back">返回</button>' + tool + "</div>";
      renderDetail();
    } else if (state.wishView) {
      sheetHead.innerHTML =
        '<div class="head-tools">' + tool + "</div>" +
        '<article class="daycard"><p class="kicker">清單</p><h2>種草</h2>' +
        '<p class="quiet">單一門市在地圖上。連鎖和日用品只列在下面。</p></article>';
      sheetBody.innerHTML = wishPageHtml();
    } else {
      sheetHead.innerHTML =
        '<div class="head-tools">' + tool + "</div>" +
        dayCardHtml(day) + noteHtml(state.day);
      renderPlan();
    }
    fitPeek();
  }

  function renderChrome() {
    const tabs = ['<button type="button" class="tab' + (state.day === 0 ? " on" : "") + '" data-act="day" data-day="0" role="tab" aria-selected="' + (state.day === 0) + '">总览</button>']
      .concat(TRIP.days.map(function (day) {
        const on = state.day === day.id;
        return '<button type="button" class="tab' + (on ? " on" : "") + '" data-act="day" data-day="' + day.id +
          '" role="tab" aria-selected="' + on + '" title="' + esc(day.date + " " + day.wd) + '">D' + day.id + "</button>";
      })).join("");
    const chips = CATS.map(function (pair) {
      const on = state.cats.has(pair[0]);
      return '<button type="button" class="chip ' + pair[0] + (on ? " on" : "") + '" data-act="cat" data-cat="' + pair[0] +
        '" aria-pressed="' + on + '"><i class="dot"></i>' + pair[1] + "</button>";
    }).join("");
    const allOn = CATS.every(function (pair) { return state.cats.has(pair[0]); });
    const extra = (allOn ? "" : '<button type="button" class="zoomchip" data-act="allcats">全部</button>') +
      '<button type="button" class="chip toggle' + (state.showOptional ? " on" : "") + '" data-act="opt" aria-pressed="' + state.showOptional + '">显示备选</button>' +
      '<button type="button" class="chip toggle' + (state.showWish ? " on" : "") + '" data-act="wish" aria-pressed="' + state.showWish + '">種草層</button>' +
      '<button type="button" class="zoomchip" data-act="heads">提醒</button>';
    topEl.innerHTML =
      '<div class="floatbar"><div class="pills" role="tablist">' + tabs + "</div>" +
      '<button type="button" class="filter-toggle wish-tab' + (state.wishView ? " on" : "") + '" data-act="wishpage" aria-pressed="' + state.wishView + '">種草</button>' +
      '<button type="button" class="filter-toggle' + (state.filtersOpen ? " on" : "") + '" data-act="filters" aria-expanded="' + state.filtersOpen + '">筛选</button></div>' +
      '<div class="filterrow">' + chips + extra + "</div>";
    app.classList.toggle("filters-open", state.filtersOpen);
    document.title = state.day === 0 ? "台湾行程 · 总览" : "台湾行程 · D" + state.day;
  }

  function writeHash() {
    let hash = "#overview";
    if (state.day > 0) hash = "#d" + state.day + (state.day === 3 && state.day3Mode === "taichung" ? "-taichung" : "");
    if (location.hash !== hash) history.replaceState(null, "", hash);
  }
  function readHash() {
    const m = /^#d([1-6])(?:-(tainan|taichung))?$/.exec(location.hash);
    if (!m) return;
    state.day = Number(m[1]);
    if (m[2]) state.day3Mode = m[2];
  }

  function renderAll(opts) {
    opts = opts || {};
    if (opts.collapse) state.sheetLevel = 0;
    renderChrome();
    renderSheet();
    renderMap(!!opts.fit, !!opts.animate);
  }

  function openDay(day, mode) {
    state.day = day;
    state.selected = null;
    state.wishView = false;
    if (mode) state.day3Mode = mode;
    writeHash();
    renderAll({ fit: true, animate: true, collapse: true });
  }

  function focusMarker(id) {
    const rec = registry.get(id);
    if (!rec) return;
    const token = ++focusToken;
    const apply = function () {
      if (token !== focusToken || state.selected !== id) return;
      const marker = registry.get(id) && registry.get(id).marker;
      if (!marker) return;
      const z = Math.max(map.getZoom(), 17);
      const pt = map.project(marker.getLatLng(), z);
      if (mobile()) pt.y += sheet.offsetHeight * 0.28;
      map.flyTo(map.unproject(pt, z), z, { animate: !reduceMotion, duration: 0.65 });
    };
    if (rec.inCluster && cluster.getVisibleParent) {
      const parent = cluster.getVisibleParent(rec.marker);
      if (parent && parent !== rec.marker) {
        cluster.zoomToShowLayer(rec.marker, apply);
        return;
      }
    }
    apply();
  }

  function ensureHalf() {
    if (mobile() && state.sheetLevel === 0) setSheetLevel(1);
  }

  function select(id) {
    const item = catalog.get(id);
    if (!item) return;
    const enable = function (turnOn) {
      turnOn();
      state.selected = id;
      renderAll({ fit: false });
      ensureHalf();
      focusMarker(id);
    };
    if (item.kind === "place" && !state.cats.has(item.place.c)) {
      enable(function () { state.cats.add(item.place.c); state.filtersOpen = true; });
      return;
    }
    if (item.kind === "hotel" && !state.cats.has("hotel")) {
      enable(function () { state.cats.add("hotel"); });
      return;
    }
    if (item.kind === "wish" && !state.showWish) {
      enable(function () { state.showWish = true; });
      return;
    }
    state.selected = id;
    paintIcons();
    renderSheet();
    ensureHalf();
    focusMarker(id);
  }

  function zoomCity(ct) {
    const day = currentDay();
    if (!day) return;
    const bounds = L.latLngBounds([]);
    day.slots.forEach(function (slot) {
      if (!slotOn(slot)) return;
      slot.places.forEach(function (p) {
        if (!shown(p) || p.lat == null || p.ct !== ct) return;
        bounds.extend([p.lat, p.lng]);
      });
    });
    const hotel = TRIP.hotels[day.hotel];
    if (hotel && hotel.ct === ct && state.cats.has("hotel")) bounds.extend([hotel.lat, hotel.lng]);
    fitBounds(bounds, true, 15);
  }

  app.addEventListener("click", function (e) {
    const t = e.target.closest("[data-act]");
    if (!t || !app.contains(t)) return;
    const act = t.dataset.act;
    if (act === "day") openDay(Number(t.dataset.day), t.dataset.mode || "");
    else if (act === "cat") {
      const cat = t.dataset.cat;
      if (state.cats.has(cat)) state.cats.delete(cat);
      else state.cats.add(cat);
      state.selected = null;
      renderAll({ fit: false });
    } else if (act === "allcats") {
      CATS.forEach(function (pair) { state.cats.add(pair[0]); });
      renderAll({ fit: false });
    } else if (act === "opt") {
      state.showOptional = !state.showOptional;
      state.selected = null;
      renderAll({ fit: true, animate: true });
    }     else if (act === "wish") {
      state.showWish = !state.showWish;
      state.selected = null;
      renderAll({ fit: true, animate: true });
    } else if (act === "wishpage") {
      state.wishView = !state.wishView;
      state.selected = null;
      if (state.wishView) state.showWish = true;
      renderAll({ fit: !!state.wishView, animate: true });
      if (state.wishView && mobile()) setSheetLevel(1);
    } else if (act === "wishcity") {
      const ct = t.dataset.city;
      if (state.wishCities.has(ct)) state.wishCities.delete(ct);
      else state.wishCities.add(ct);
      state.wishCityTouched = true;
      state.showWish = true;
      renderAll({ fit: true, animate: true });
    } else if (act === "wishcat") {
      const cat = t.dataset.cat;
      if (state.wishCats.has(cat)) state.wishCats.delete(cat);
      else state.wishCats.add(cat);
      state.showWish = true;
      renderAll({ fit: false });
    } else if (act === "mode") {
      state.day3Mode = t.dataset.mode;
      state.selected = null;
      writeHash();
      renderAll({ fit: true, animate: true, collapse: true });
    } else if (act === "zoomcity") zoomCity(t.dataset.city);
    else if (act === "place") select(t.dataset.id);
    else if (act === "back") {
      state.selected = null;
      paintIcons();
      renderSheet();
    } else if (act === "sheet") {
      if (!mobile()) return;
      setSheetLevel((state.sheetLevel + 1) % 3);
      renderSheet();
    } else if (act === "filters") {
      state.filtersOpen = !state.filtersOpen;
      renderChrome();
    } else if (act === "heads" || act === "heads-open") {
      state.headsDismissed = false;
      state.headsOpen = true;
      if (state.selected) state.selected = null;
      renderSheet();
      if (mobile() && state.sheetLevel === 0) setSheetLevel(1);
    } else if (act === "heads-dismiss") {
      state.headsDismissed = true;
      state.headsOpen = false;
      renderSheet();
    } else if (act === "stay") {
      state.day = Number(t.dataset.day);
      state.selected = "hotel-" + t.dataset.hotel;
      writeHash();
      renderAll({ fit: false, collapse: true });
      ensureHalf();
      focusMarker(state.selected);
    }
  });

  let drag = null;
  handle.addEventListener("pointerdown", function (e) {
    if (!mobile()) return;
    drag = { y: e.clientY, h: sheet.offsetHeight, moved: false };
    sheet.classList.add("dragging");
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener("pointermove", function (e) {
    if (!drag) return;
    const dy = drag.y - e.clientY;
    if (Math.abs(dy) > 5) drag.moved = true;
    if (drag.moved) setSheetHeight(drag.h + dy);
  });
  handle.addEventListener("pointerup", function () {
    if (!drag) return;
    sheet.classList.remove("dragging");
    const h = sheet.offsetHeight;
    drag = null;
    const stops = sheetStops();
    let best = 0;
    let dist = Infinity;
    stops.forEach(function (stop, i) {
      const d = Math.abs(stop - h);
      if (d < dist) { dist = d; best = i; }
    });
    setSheetLevel(best);
    renderSheet();
  });

  window.addEventListener("resize", function () {
    if (!mobile()) sheet.style.height = "";
    map.invalidateSize();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && state.selected) {
      state.selected = null;
      paintIcons();
      renderSheet();
    }
  });

  readHash();
  requestAnimationFrame(function () {
    map.invalidateSize();
    renderAll({ fit: true, animate: false, collapse: true });
    if (map.getSize().y < 80) {
      map.invalidateSize();
      renderMap(true, false);
    }
  });
})();
