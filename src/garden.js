// Stable identifiers keep old days readable when the order changes.
const deeds = [
  ["kind", "messages-square", "Yaxshi so‘z aytish"],
  ["family", "heart", "Yaqinlardan hol so‘rash"],
  ["help", "heart-handshake", "Birovga yordam berish"],
  ["give", "hand-heart", "Sadaqa qilish"],
  ["nature", "leaf", "Atrofni toza saqlash"],
];
const deedCount = (d) => deeds.filter(([id]) => d?.deeds?.[id]).length;
function deedWeek(end = 0) {
  const values = Array.from({ length: 7 }, (_, i) =>
    deedCount(s.days[date(end - 6 + i)]),
  );
  return `<div class="deedWeek"><div class="row">${I("sprout")} Oxirgi 7 kun <b>${sum(values)} ta amal</b></div>
    <div class="deedPlot">${values.map((v, i) => `<span><b>${v}</b><i style="--percent:${(100 * v) / deeds.length}%"></i>${weekdays[new Date(date(end - 6 + i)).getUTCDay()]}</span>`).join("")}</div></div>`;
}
function deedPanel() {
  return `<div id="deeds" class="tray" ${expanded.has("deeds") ? "" : "hidden"}>
  <section><h2>Bugungi ezgu amallar</h2>
  ${deeds
    .map(
      ([
        id,
        icon,
        label,
      ]) => `<button class="row deed" id="deed-${id}" aria-pressed="${!!day.deeds[id]}" onclick="markDeed('${id}')">
    ${I(icon)}<span>${label}</span>${I(day.deeds[id] ? "circle-check" : "circle")}</button>`,
    )
    .join("")}
  ${deedWeek()}</section></div>`;
}
function markDeed(id) {
  if (today !== date()) daily();
  const was = !!day.deeds[id];
  day.deeds[id] = !was;
  if (!save()) {
    day.deeds[id] = was;
    return;
  }
  draw();
  pulse(!was && deedCount(day) === deeds.length);
  if (!was) sparkle($("deed-" + id).lastElementChild);
}
function orbit(count, total) {
  return `<svg class="orbit" viewBox="0 0 100 100" aria-hidden="true">
    <defs><linearGradient id="arc" x2="1" y2="1"><stop stop-color="#e2ff67"/><stop offset="1" stop-color="#43edbd"/></linearGradient></defs>
    <g transform="rotate(-90 50 50)" fill="none" stroke-width="9">
    <circle cx="50" cy="50" r="39" stroke="#9ffecc33"/>
    <circle cx="50" cy="50" r="39" stroke="url(#arc)" pathLength="100" stroke-dasharray="${(count / total) * 100} 100" stroke-linecap="round"/>
    </g>
    <path d="m32 50 12 12 24-26" fill="none" stroke="${count ? "#d8ff9c" : "#a8efdb"}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`;
}
function lotus(count) {
  return `<svg class="lotus" viewBox="-10 0 144 104" aria-hidden="true">
    <defs>
    <linearGradient id="petal" x2="0" y2="1"><stop stop-color="#ffeb9d"/><stop offset=".44" stop-color="#ffac68"/><stop offset="1" stop-color="#dd498a"/></linearGradient>
    </defs>
    ${[-72, 72, -38, 38, 0].map((angle, i) => `<path transform="rotate(${angle} 62 83)" d="M62 83Q26 55 62 14Q98 55 62 83Z" fill="url(#petal)" stroke="#ffdeb1" stroke-width="1.6" opacity="${i < count ? 1 : 0.46 + i * 0.08}"/>`).join("")}
    <path d="M62 25Q62 51 62 80" stroke="#ffebce" opacity=".55"/>
    <path d="M22 12Q23 21 31 22Q23 23 22 32Q21 23 13 22Q21 21 22 12M86 3Q87 10 94 11Q87 12 86 19Q85 12 78 11Q85 10 86 3" fill="#fff1b3"/>
    <ellipse cx="62" cy="92" rx="28" ry="2" fill="#ffad8b" opacity=".35"/>
    </svg>`;
}
function tile(id, title, count, total, art) {
  return `<button class="tile" id="open-${id}" aria-controls="${id}" aria-expanded="${expanded.has(id)}" onclick="toggleFold(this)">
    <span>${title}${I("chevron-down")}</span>
    <strong>${count}<small> / ${total}</small></strong>${art}
  </button>`;
}
function dashboard() {
  const ids = Object.keys(s.habits);
  const count = ids.filter((k) => day.habits[k]).length,
    n = deedCount(day);
  return `<div class="tiles">
    ${tile("habits", "Kunlik odatlar", count, ids.length, orbit(count, ids.length))}
    ${tile("deeds", "E-AMALLAR", n, deeds.length, lotus(n))}
  </div>${habitCard()}${deedPanel()}`;
}
const motionAllowed = matchMedia("(prefers-reduced-motion: no-preference)");
function pulse(goal = false) {
  if (s.haptic) native?.pulse?.(goal);
}
function sparkle(el) {
  if (!el || !motionAllowed.matches) return;
  const rect = el.getBoundingClientRect();
  const burst = document.createElement("div");
  burst.className = "burst";
  burst.setAttribute("aria-hidden", "true");
  burst.style.left = rect.left + rect.width / 2 + "px";
  burst.style.top = rect.top + rect.height / 2 + "px";
  for (let j = 0; j < 10; j++) {
    const bit = document.createElement("i");
    const a = (j * Math.PI) / 5,
      r = Math.min(150, rect.width * 0.5 + 26 + (j % 2) * 18);
    bit.style.setProperty("--x", Math.cos(a) * r + "px");
    bit.style.setProperty("--y", Math.sin(a) * r + "px");
    burst.append(bit);
  }
  document.body.append(burst);
  setTimeout(() => burst.remove(), 720);
}
