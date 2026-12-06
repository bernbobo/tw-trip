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

  const CATS = [
    ["eat", "吃"],
    ["drink", "喝"],
    ["shop", "逛"],
    ["bar", "酒吧"],
    ["sight", "景点"],
    ["hotel", "酒店"],
  ];
  const CAT_LABEL = Object.fromEntries(CATS);

  const state = {
    day: 0,
    day3Mode: "tainan",
    cats: new Set(CATS.map(function (c) { return c[0]; })),
    showOptional: true,
    showWish: false,
    selected: null,
    forceHeads: false,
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
  const PEEK = 196;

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
  function openHeight() {
    return Math.round(window.innerHeight * 0.66);
  }
  function setSheetHeight(h) {
    if (!mobile()) return;
    const max = Math.round(window.innerHeight * 0.78);
    const next = Math.max(132, Math.min(max, Math.round(h)));
    sheet.style.height = next + "px";
    document.documentElement.style.setProperty("--sheet-h", next + "px");
  }
  function bumpSheet() {
    if (!mobile()) return;
    const want = Math.min(Math.round(window.innerHeight * 0.5), 460);
    if (sheet.offsetHeight < want) setSheetHeight(want);
  }

  const map = L.map(mapEl, {
    zoomControl: true,
    attributionControl: true,
    minZoom: 6,
    maxZoom: 19,
    zoomSnap: 0,
    zoomDelta: 1,
    wheelPxPerZoomLevel: 70,
  });
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    subdomains: "abc",
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  map.attributionControl.setPrefix(false);
  map.getContainer().setAttribute("aria-label", "台湾行程地图");

  const routeLayer = L.layerGroup().addTo(map);
  const cluster = L.markerClusterGroup({
    maxClusterRadius: 36,
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    zoomToBoundsOnClick: true,
    disableClusteringAtZoom: 17,
    spiderfyDistanceMultiplier: 1.35,
    removeOutsideVisibleBounds: false,
    iconCreateFunction: function (group) {
      return L.divIcon({
        className: "cluster-wrap",
        html: '<div class="cluster-bubble">' + group.getChildCount() + "</div>",
        iconSize: [34, 34],
        iconAnchor: [17, 17],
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
      const label = spec.num ? String(spec.num) : "";
      return L.divIcon({
        className: "pin-wrap",
        html: '<div class="' + cls.join(" ") + '">' + label + "</div>",
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
    }
    if (spec.type === "hotel") {
      return L.divIcon({
        className: "pin-wrap",
        html: '<div class="hotel-pin' + (on ? " is-on" : "") + '"><span>住</span></div>',
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });
    }
    if (spec.type === "wish") {
      return L.divIcon({
        className: "pin-wrap",
        html: '<div class="wish-pin' + (on ? " is-on" : "") + '"><span>草</span></div>',
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      });
    }
    const city = spec.city;
    const anchor = city.float === "above" ? [42, 48] : city.float === "below" ? [42, -4] : [42, 22];
    return L.divIcon({
      className: "city-wrap",
      html: '<div class="city-pin' + (city.opt ? " is-opt" : "") + (on ? " is-on" : "") + '"><b>' +
        esc(city.n) + "</b><small>" + esc(city.sub) + "</small></div>",
      iconSize: [84, 44],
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
      marker.bindTooltip(esc(spec.title), { direction: "top", offset: [0, -14], opacity: 0.95, className: "tip" });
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

  function drawLine(latlngs, style, casing) {
    if (latlngs.length < 2) return;
    routeLayer.addLayer(L.polyline(latlngs, Object.assign({ interactive: false, lineCap: "round", lineJoin: "round" }, casing)));
    routeLayer.addLayer(L.polyline(latlngs, Object.assign({ interactive: false, lineCap: "round", lineJoin: "round" }, style)));
  }

  function renderOverview() {
    const cities = TRIP.cities;
    const byId = {};
    cities.forEach(function (c) { byId[c.id] = c; });
    const ll = function (id) { return [byId[id].lat, byId[id].lng]; };
    drawLine([ll("tpe"), ll("tnn1"), ll("khh"), ll("tnn2")],
      { color: "#c4472c", weight: 3.5, opacity: 0.95 },
      { color: "#fff", weight: 7, opacity: 0.9 });
    drawLine([ll("tpe"), ll("txg"), ll("tnn1")],
      { color: "#1b3a4b", weight: 3, opacity: 0.9, dashArray: "2 9" },
      { color: "#fff", weight: 7, opacity: 0.75, dashArray: "2 9" });
    cities.forEach(function (city) {
      routeLayer.addLayer(L.circleMarker([city.lat, city.lng], {
        radius: 4, color: "#fff", weight: 2, fillColor: city.opt ? "#1b3a4b" : "#c4472c", fillOpacity: 1, interactive: false,
      }));
      addMarker(city.id, [city.lat, city.lng], { type: "city", city: city, title: city.n, z: 400 }, cityLayer, false);
    });
    const wishPts = addWishes(null) || [];
    const placed = spread(wishPts);
    wishPts.forEach(function (item) {
      const at = placed.get(item.id) || L.latLng(item.lat, item.lng);
      addMarker(item.id, at, { type: "wish", wish: item.wish, title: item.wish.n, z: 900 }, wishLayer, false);
    });
  }

  function addWishes(cities) {
    if (!state.showWish) return;
    const pts = [];
    TRIP.wishlist.forEach(function (w) {
      if (cities && !cities.has(w.ct)) return;
      if (!state.cats.has(w.c)) return;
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
    const wishPts = addWishes(activeCities()) || [];
    const placed = spread(points.concat(wishPts));
    const line = [];
    day.slots.forEach(function (slot) {
      if (!slotOn(slot)) return;
      slot.places.forEach(function (p) {
        if (!onRoute(p) || !state.cats.has(p.c)) return;
        line.push([p.lat, p.lng]);
      });
    });
    drawLine(line,
      { color: "#1b3a4b", weight: 3, opacity: 0.9, dashArray: "7 8" },
      { color: "#ffffff", weight: 7, opacity: 0.88 });
    points.forEach(function (item) {
      const at = placed.get(item.id) || L.latLng(item.lat, item.lng);
      addMarker(item.id, at, {
        type: "place",
        place: item.place,
        num: item.num,
        title: item.place.n,
        z: 200,
      }, cluster, true);
    });
    wishPts.forEach(function (item) {
      const at = placed.get(item.id) || L.latLng(item.lat, item.lng);
      addMarker(item.id, at, { type: "wish", wish: item.wish, title: item.wish.n, z: 900 }, wishLayer, false);
    });
    if (state.cats.has("hotel")) {
      const hotel = TRIP.hotels[day.hotel];
      addMarker("hotel-" + hotel.k, [hotel.lat, hotel.lng], {
        type: "hotel",
        hotel: hotel,
        title: hotel.n,
        z: 700,
      }, hotelLayer, false);
    }
  }

  function fitBounds(bounds, animate, maxZoom) {
    if (!bounds || !bounds.isValid || !bounds.isValid()) return;
    map.invalidateSize(false);
    const bottom = mobile() ? 236 : 28;
    map.fitBounds(bounds, {
      paddingTopLeft: [20, 16],
      paddingBottomRight: [20, bottom],
      maxZoom: maxZoom,
      animate: !!animate && !reduceMotion,
    });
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
      const ll = rec.marker.getLatLng();
      bounds.extend(ll);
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

  function headsFor(dayId) {
    if (state.forceHeads || dayId === 0) return TRIP.heads;
    return TRIP.heads.filter(function (item) { return item.days.indexOf(dayId) !== -1; });
  }

  function headsHtml(items) {
    if (!items.length) return "";
    return '<div class="heads" id="heads"><h2>行前注意</h2><ul>' +
      items.map(function (item) { return "<li>" + esc(item.text) + "</li>"; }).join("") +
      "</ul></div>";
  }

  function badges(p) {
    let html = "";
    const optional = isOptionalPin(p);
    if (optional) html += '<span class="badge opt">备选</span>';
    if (p.closed) html += '<span class="badge shut">休息</span>';
    return html;
  }

  function placeButton(p, num) {
    const dim = !state.cats.has(p.c);
    const numCls = num ? (isOptionalPin(p) ? "opt" : "") : "none";
    const numTxt = num ? String(num) : "·";
    const hours = p.hours ? '<span class="hrs' + (p.closed ? " shut" : "") + '">' + esc(p.hours) + "</span>" : '<span class="meta">未录营业时间</span>';
    const note = p.note ? '<span class="meta">' + esc(p.note) + "</span>" : "";
    const links = (p.links && p.links.length) ? '<div class="row-links">' + linkHtml(p.links) + "</div>" : "";
    return '<div class="row' + (dim ? " dim" : "") + (state.selected === p.id ? " sel" : "") + '">' +
      '<button type="button" data-act="place" data-id="' + esc(p.id) + '">' +
      '<span class="num ' + numCls + '">' + numTxt + "</span>" +
      '<span class="txt"><span class="nm">' + esc(p.n) + badges(p) + "</span>" +
      '<span class="meta">' + hours + "</span>" + note + "</span></button>" + links + "</div>";
  }

  function renderPlan() {
    if (state.day === 0) {
      const days = TRIP.days.map(function (day) {
        return '<li><button type="button" data-act="day" data-day="' + day.id + '">' +
          "<b>D" + day.id + "</b><span class=\"when\">" + esc(day.date + " " + day.wd) + "</span>" +
          '<span class="area">' + esc(day.area) + "</span></button></li>";
      }).join("");
      const stays = [
        ["tango", 1],
        ["provintia", 3],
        ["chateau", 4],
        ["uij", 5],
      ].map(function (pair) {
        const hotel = TRIP.hotels[pair[0]];
        return '<li><button type="button" data-act="stay" data-day="' + pair[1] + '" data-hotel="' + hotel.k + '">' +
          '<span class="stay-when">' + esc(hotel.stay + " · " + hotel.ct) + "</span>" +
          '<span class="stay-name">' + esc(hotel.n) + "</span></button></li>";
      }).join("");
      sheetBody.innerHTML =
        '<p class="depart">' + esc(TRIP.depart) + "</p>" +
        '<p class="blurb">实线：臺北 → 臺南 → 高雄 → 臺南。虚线：臺北 → 臺中（备选）→ 臺南。点城市进入当天。</p>' +
        headsHtml(headsFor(0)) +
        '<div class="section-label">六天</div><ol class="daylist">' + days + "</ol>" +
        '<div class="section-label">住宿</div><ul class="stays">' + stays + "</ul>" +
        wishSection();
      return;
    }
    const day = currentDay();
    const nums = numberMap(day);
    let html = "";
    if (day.people) html += '<p class="people"><b>同伴 </b>' + esc(day.people) + "</p>";
    html += headsHtml(headsFor(day.id));
    if (day.id === 3) {
      html += '<p class="blurb">' + (state.day3Mode === "taichung"
        ? "这一天走臺中，再进臺南。看臺中 / 看臺南可以把地图拉近。"
        : "这一天直达臺南。要改走臺中，打开上面的「臺中速通」。") + "</p>";
    }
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
    const hotel = TRIP.hotels[day.hotel];
    const hotelId = "hotel-" + hotel.k;
    html += '<div class="section-label">今晚住</div>' +
      '<div class="row' + (state.cats.has("hotel") ? "" : " dim") + (state.selected === hotelId ? " sel" : "") + '">' +
      '<button type="button" data-act="place" data-id="' + hotelId + '">' +
      '<span class="num hotel">住</span><span class="txt"><span class="nm">' + esc(hotel.n) + "</span>" +
      '<span class="meta">' + esc(hotel.stay + " · " + hotel.ct) + "</span>" +
      '<span class="addr">' + esc(hotel.a) + "</span></span></button></div>";
    html += wishSection();
    sheetBody.innerHTML = html;
  }

  function wishSection() {
    if (!state.showWish) return "";
    const cities = activeCities();
    const list = TRIP.wishlist.filter(function (w) { return !cities || cities.has(w.ct); });
    if (!list.length) return '<p class="blurb">这个范围没有种草点。</p>';
    const order = ["臺北", "臺中", "臺南", "高雄"];
    let html = '<div class="wish-block"><div class="section-label">种草</div>';
    order.forEach(function (ct) {
      const rows = list.filter(function (w) { return w.ct === ct; });
      if (!rows.length) return;
      if (!cities) html += '<div class="wish-city">' + esc(ct) + "</div>";
      rows.forEach(function (w) {
        const hours = (w.hoursList.find(function (h) { return h.day === state.day; }) || {}).hours || "";
        html += '<div class="row' + (state.cats.has(w.c) ? "" : " dim") + '">' +
          '<button type="button" class="wish-row" data-act="place" data-id="' + esc(w.id) + '">' +
          '<span class="num wish">草</span><span class="txt"><span class="nm">' + esc(w.n) +
          ' <span class="badge">' + esc(CAT_LABEL[w.c] || "") + "</span></span>" +
          (hours ? '<span class="meta">' + esc(hours) + "</span>" : "") +
          "</span></button></div>";
      });
    });
    return html + "</div>";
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
        esc(CAT_LABEL[p.c] || "") + badges(p) + "</div>" +
        "<h3>" + esc(p.n) + "</h3>" +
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
        '<div class="detail"><div class="detail-kicker">酒店 · 住宿</div><h3>' + esc(h.n) + "</h3>" +
        '<p class="kv"><b>哪几晚</b>' + esc(h.stay + " · " + h.ct) + "</p>" +
        '<p class="kv"><b>地址</b>' + esc(h.a) + "</p>" +
        '<a class="maps" href="' + esc(mapsHref(h.n, h.a, h.ct)) + '" target="_blank" rel="noopener noreferrer">在 Google 地图中打开</a></div>';
      return;
    }
    const w = item.wish;
    const hours = w.hoursList.map(function (h) {
      return '<li class="' + (h.day === state.day ? "now" : "") + '">' + esc(h.label) + " · " + esc(h.hours) + "</li>";
    }).join("");
    sheetBody.innerHTML =
      '<div class="detail"><div class="detail-kicker"><i class="dot ' + esc(w.c) + '"></i>种草 · ' + esc(w.ct) + "</div>" +
      "<h3>" + esc(w.n) + "</h3>" +
      (w.tip ? '<p class="kv"><b>备注</b>' + esc(w.tip) + "</p>" : "") +
      '<p class="kv"><b>行程里的营业时间</b></p><ul class="hours-list">' + hours + "</ul>" +
      (w.a ? '<p class="kv"><b>地址</b>' + esc(w.a) + "</p>" : "") +
      '<a class="maps" href="' + esc(mapsHref(w.n, w.a, w.ct)) + '" target="_blank" rel="noopener noreferrer">在 Google 地图中打开</a></div>';
  }

  function renderSheet() {
    const day = currentDay();
    let title = "总览";
    let sub = "12/16–12/21 · 两人";
    if (state.selected && catalog.has(state.selected)) {
      const item = catalog.get(state.selected);
      title = item.kind === "place" ? item.place.n : item.kind === "hotel" ? item.hotel.n : item.wish.n;
      sub = item.kind === "place" ? (item.place.slotLabel || "") : item.kind === "hotel" ? "今晚住" : "种草";
      sheetHead.innerHTML =
        '<button type="button" class="back" data-act="back">返回行程</button>' +
        '<div class="titles"><strong>' + esc(title) + '</strong><span class="sub">' + esc(sub) + "</span></div>";
      renderDetail();
      return;
    }
    if (day) {
      title = "D" + day.id + " · " + day.date + " " + day.wd;
      sub = day.area + (day.id === 3 ? (state.day3Mode === "taichung" ? " · 经臺中" : " · 直达臺南") : "");
    }
    const tall = mobile() && sheet.offsetHeight > (PEEK + openHeight()) / 2;
    sheetHead.innerHTML =
      '<div class="titles"><strong>' + esc(title) + '</strong><span class="sub">' + esc(sub) + "</span></div>" +
      '<button type="button" class="texty" data-act="sheet">' + (tall ? "收起" : "展开") + "</button>";
    renderPlan();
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
        '" aria-pressed="' + on + '"><i class="dot ' + pair[0] + '"></i>' + pair[1] + "</button>";
    }).join("");
    const allOn = CATS.every(function (pair) { return state.cats.has(pair[0]); });
    const extra = (allOn ? "" : '<button type="button" class="zoomchip" data-act="allcats">全部显示</button>') +
      '<button type="button" class="chip toggle' + (state.showOptional ? " on" : "") + '" data-act="opt" aria-pressed="' + state.showOptional + '">显示备选</button>' +
      '<button type="button" class="chip toggle' + (state.showWish ? " on" : "") + '" data-act="wish" aria-pressed="' + state.showWish + '">种草层</button>';
    let mode = "";
    if (state.day === 3) {
      mode = '<div class="seg" role="group" aria-label="第3天路线">' +
        '<button type="button" data-act="mode" data-mode="tainan" aria-pressed="' + (state.day3Mode === "tainan") + '" class="' + (state.day3Mode === "tainan" ? "on" : "") + '">直达臺南</button>' +
        '<button type="button" data-act="mode" data-mode="taichung" aria-pressed="' + (state.day3Mode === "taichung") + '" class="' + (state.day3Mode === "taichung" ? "on" : "") + '">臺中速通</button>' +
        "</div>";
      if (state.day3Mode === "taichung") {
        mode += '<button type="button" class="zoomchip" data-act="zoomcity" data-city="臺中">看臺中</button>' +
          '<button type="button" class="zoomchip" data-act="zoomcity" data-city="臺南">看臺南</button>';
      }
    }
    topEl.innerHTML =
      '<div class="brand"><span class="seal" aria-hidden="true">台</span><div class="brand-text"><strong>台湾行程</strong><span>12/16–12/21 · 两人</span></div>' +
      '<button type="button" class="ghost" data-act="heads">提醒</button></div>' +
      '<div class="tabs" role="tablist">' + tabs + "</div>" +
      '<div class="filters">' + chips + extra + mode + "</div>";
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
    if (opts.collapse && mobile()) setSheetHeight(PEEK);
    renderChrome();
    renderMap(!!opts.fit, !!opts.animate);
    renderSheet();
    document.title = state.day === 0 ? "台湾行程 · 总览" : "台湾行程 · D" + state.day;
  }

  function openDay(day, mode) {
    state.day = day;
    state.selected = null;
    state.forceHeads = false;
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
      if (mobile()) pt.y += sheet.offsetHeight * 0.32;
      const center = map.unproject(pt, z);
      map.flyTo(center, z, { animate: !reduceMotion, duration: 0.45 });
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

  function select(id) {
    const item = catalog.get(id);
    if (!item) return;
    if (item.kind === "place" && !state.cats.has(item.place.c)) {
      state.cats.add(item.place.c);
      state.selected = id;
      renderAll({ fit: false });
      bumpSheet();
      focusMarker(id);
      return;
    }
    if (item.kind === "hotel" && !state.cats.has("hotel")) {
      state.cats.add("hotel");
      state.selected = id;
      renderAll({ fit: false });
      bumpSheet();
      focusMarker(id);
      return;
    }
    if (item.kind === "wish" && !state.showWish) {
      state.showWish = true;
      state.selected = id;
      renderAll({ fit: false });
      bumpSheet();
      focusMarker(id);
      return;
    }
    state.selected = id;
    paintIcons();
    renderSheet();
    bumpSheet();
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
    } else if (act === "wish") {
      state.showWish = !state.showWish;
      state.selected = null;
      renderAll({ fit: true, animate: true });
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
      const tall = sheet.offsetHeight > (PEEK + openHeight()) / 2;
      setSheetHeight(tall ? PEEK : openHeight());
      renderSheet();
    } else if (act === "heads") {
      state.forceHeads = true;
      if (state.selected) state.selected = null;
      renderSheet();
      if (mobile()) setSheetHeight(Math.min(window.innerHeight * 0.62, 560));
      const box = document.getElementById("heads");
      if (box) box.scrollIntoView({ block: "nearest" });
    } else if (act === "stay") {
      state.day = Number(t.dataset.day);
      state.selected = "hotel-" + t.dataset.hotel;
      state.forceHeads = false;
      writeHash();
      renderAll({ fit: false });
      bumpSheet();
      focusMarker(state.selected);
    }
  });

  let drag = null;
  handle.addEventListener("pointerdown", function (e) {
    if (!mobile()) return;
    drag = { y: e.clientY, h: sheet.offsetHeight, moved: false };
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
    const moved = drag.moved;
    const h = sheet.offsetHeight;
    drag = null;
    if (!moved) setSheetHeight(h > (PEEK + openHeight()) / 2 ? PEEK : openHeight());
    else setSheetHeight(h > (PEEK + openHeight()) / 2 ? openHeight() : PEEK);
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
      document.getElementById("stage").style.height = Math.max(240, window.innerHeight - topEl.offsetHeight) + "px";
      map.invalidateSize();
      renderMap(true, false);
    }
  });
})();
