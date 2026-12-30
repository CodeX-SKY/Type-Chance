let journalDay,
  journalRows,
  journalRequest = 0;
const pendingArchive = new Map();
const isoDay = /^\d{4}-\d\d-\d\d$/;
function noteDate(raw) {
  const text = String(raw);
  if (isoDay.test(text.slice(0, 10))) return text.slice(0, 10);
  const parts = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (parts)
    return (
      parts[3] +
      "-" +
      parts[2].padStart(2, "0") +
      "-" +
      parts[1].padStart(2, "0")
    );
  return date();
}
function archiveIndex(input = {}) {
  const index = {};
  for (const [k, v] of Object.entries(input)) {
    if (
      !isoDay.test(k) ||
      !/^[a-f0-9]{32}$/.test(v.id) ||
      !Number.isSafeInteger(v.count) ||
      v.count < 1
    )
      throw Error();
    index[k] = { id: v.id, count: v.count };
  }
  return index;
}
function noteCount(k) {
  return (
    (s.archive[k]?.count || 0) + s.notes.filter((n) => n.date === k).length
  );
}
// Write the new day before publishing its index. The old version remains valid if a write fails.
function storeDay(rows) {
  const data = JSON.stringify(rows);
  let id;
  if (native?.archiveWrite) {
    id = native.archiveWrite(data);
    if (!id) throw Error();
  } else {
    id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
    localStorage.setItem(key + ".day." + id, data);
  }
  return { id, count: rows.length };
}
function discardDay(ref) {
  if (!ref) return;
  if (native?.archiveDelete) native.archiveDelete(ref.id);
  else localStorage.removeItem(key + ".day." + ref.id);
}
function forgetJournal(profile = s) {
  for (const ref of Object.values(profile.archive)) discardDay(ref);
  journalRows = null;
  journalDay = date();
  journalRequest++;
  expanded.clear();
}
function rollJournal() {
  const old = s.notes;
  const previous = s.archive;
  const grouped = new Map();
  const keep = [];
  const cutoff = date(-6);
  for (const [k, d] of Object.entries(s.days)) {
    if (d.reflection?.trim()) {
      old.push({ date: k, text: d.reflection, cat: "Kun xulosasi" });
      d.reflection = "";
    }
  }
  for (const n of old) {
    if (n.date >= cutoff || previous[n.date]) keep.push(n);
    else {
      if (!grouped.has(n.date)) grouped.set(n.date, []);
      grouped.get(n.date).push(n);
    }
  }
  if (!grouped.size) return;
  const added = {};
  try {
    // Migrate a small batch at a time on first upgrade. Each batch commits independently.
    for (const [k, rows] of grouped) {
      if (Object.keys(added).length >= 12) break;
      added[k] = storeDay(rows);
    }
    s.archive = { ...previous, ...added };
    s.notes = grouped.size > 12 ? old.filter((n) => !added[n.date]) : keep;
    if (!save()) throw Error();
    if (grouped.size > 12) {
      const owner = s;
      setTimeout(() => {
        if (owner === s) rollJournal();
      }, 80);
    }
  } catch {
    s.notes = old;
    s.archive = previous;
    for (const ref of Object.values(added)) discardDay(ref);
    toast("Arxivlash kechiktirildi. Qaydlar saqlandi.");
  }
}
function archiveResult(id, raw) {
  pendingArchive.get(id)?.(raw);
  pendingArchive.delete(id);
}
async function readDay(k, ref) {
  if (!ref) return [];
  let raw = native?.archiveRead
    ? native.archiveRead(ref.id)
    : localStorage.getItem(key + ".day." + ref.id);
  if (!raw && native?.archiveFetch) {
    const request = ++readDay.serial;
    raw = await new Promise((resolve) => {
      pendingArchive.set(request, resolve);
      native.archiveFetch(ref.id, request);
    });
  }
  const rows = JSON.parse(raw);
  if (
    !Array.isArray(rows) ||
    rows.length !== ref.count ||
    rows.some((n) => n.date !== k || typeof n.text !== "string")
  )
    throw Error();
  return rows;
}
readDay.serial = 0;
async function fullJournal() {
  const snapshot = JSON.parse(JSON.stringify(s));
  for (const [k, ref] of Object.entries(snapshot.archive))
    snapshot.notes = snapshot.notes.concat(await readDay(k, ref));
  delete snapshot.archive;
  return snapshot;
}
function pickJournal(k) {
  if (!isoDay.test(k) || k > today) return;
  journalDay = k;
  draw();
}
function moveJournal(n) {
  pickJournal(
    new Date(Date.parse(journalDay) + n * 86400000).toISOString().slice(0, 10),
  );
}
function notes() {
  journalDay ||= today;
  const k = journalDay;
  const end = 7 * Math.ceil((Date.parse(k) - Date.parse(today)) / 604800000);
  const days = Array.from({ length: 7 }, (_, i) => date(end - 6 + i));
  return (
    col(`<section class="journal">
    <div class="flex between"><h2>Kundalik</h2><button id="newNote" class="primary" aria-label="Yangi qayd" disabled onclick="editNote()">${I("plus")}</button></div>
    <div class="weekNav"><button aria-label="Oldingi hafta" onclick="moveJournal(-7)">${I("chevron-left")}</button>
    <b>${dateLabel(days[0])} – ${dateLabel(days[6])}</b>
    <button aria-label="Keyingi hafta" onclick="moveJournal(7)" ${!end ? "disabled" : ""}>${I("chevron-right")}</button></div>
    <div class="strip">${days.map((d) => `<button aria-pressed="${k === d}" class="${k === d ? "primary" : ""}" onclick="pickJournal('${d}')"><span>${weekdays[new Date(d).getUTCDay()]}</span>${+d.slice(8)}<i class="${noteCount(d) ? "filled" : ""}"></i></button>`).join("")}</div>
    <div class="flex"><input aria-label="Sanani tanlang" type="date" value="${k}" max="${today}" onchange="pickJournal(this.value)">${B("Bugun", "pickJournal(today)", "active")}</div>
    </section>`) +
    col(`<section><div class="flex between"><h2>${dateLabel(k)}</h2><small>${s.archive[k] ? "Arxiv · " : ""}${noteCount(k)} ta qayd</small></div>
    <div id="filters" hidden><input id="search" placeholder="Shu kundan qidirish" type="search" oninput="filterNotes()"><select aria-label="Toifa" id="filter" onchange="filterNotes()"></select></div>
    <div id="list" aria-live="polite">Yuklanmoqda…</div></section>`)
  );
}
async function showJournal() {
  const ticket = ++journalRequest,
    k = journalDay;
  journalRows = null;
  try {
    const archived = s.archive[k] ? await readDay(k, s.archive[k]) : [];
    if (ticket !== journalRequest || tab !== 3) return;
    journalRows = s.notes.filter((n) => n.date === k).concat(archived);
    $("newNote").disabled = false;
    $("filters").hidden = journalRows.length < 2;
    $("filter").innerHTML = opts([
      "Hammasi",
      ...new Set(journalRows.map((n) => esc(n.cat))),
    ]);
    filterNotes();
  } catch {
    if (ticket === journalRequest && tab === 3)
      $("list").innerHTML =
        "<p>Arxiv ochilmadi. Drive ulanishini tekshiring.</p>" +
        B("Qayta urinish", "showJournal()", "stretch");
  }
}
function filterNotes() {
  const term = $("search").value.toLowerCase();
  $("list").innerHTML =
    journalRows
      .map((n, i) =>
        (!$("filter").selectedIndex || $("filter").value === n.cat) &&
        (n.text + " " + n.cat).toLowerCase().includes(term)
          ? `<article class="entry"><div class="flex between"><small>${esc(n.cat)}</small><button aria-label="Qaydni tahrirlash" onclick="editNote(${i})">${I("notebook-pen")}</button></div>${esc(n.text)}</article>`
          : "",
      )
      .join("") ||
    (journalRows.length
      ? "<p>Qayd topilmadi.</p>"
      : `<div class="empty">${I("book-open")}<p>Bu kun uchun qayd yo‘q.</p>${B("Qayd qo‘shish", "editNote()", "active")}</div>`);
}
function editNote(i = -1) {
  if (!journalRows) return;
  const n = journalRows[i];
  modal(
    `<form onsubmit="event.preventDefault();add(${i})"><h3>${n ? "Qaydni tahrirlash" : "Yangi qayd"} · ${dateLabel(journalDay)}</h3>
    <select id="cat" aria-label="Toifa">${opts(n && !cats.includes(n.cat) ? [esc(n.cat), ...cats] : cats, esc(n?.cat))}</select>
    <textarea id="note" rows="6" required autofocus placeholder="Fikr, saboq yoki duo…">${esc(n?.text)}</textarea>
    <button class="primary stretch">Saqlash</button></form>` +
      (n ? B("O‘chirish", `add(${i},true)`, "danger stretch") : "") +
      B("Bekor qilish", "$('dlg').close()", "stretch"),
  );
}
function add(i = -1, remove = false) {
  const k = journalDay,
    rows = [...journalRows];
  if (remove) {
    if (!confirm("Qayd o‘chirilsinmi?")) return;
    rows.splice(i, 1);
  } else {
    const text = $("note").value.trim();
    if (!text) return;
    const n = { date: k, text, cat: $("cat").value };
    if (i < 0) rows.unshift(n);
    else rows[i] = n;
  }
  const before = s.notes,
    ref = s.archive[k];
  let replacement;
  try {
    if (rows.length && k < date(-6)) replacement = storeDay(rows);
    s.notes = before.filter((n) => n.date !== k);
    if (replacement) s.archive[k] = replacement;
    else {
      delete s.archive[k];
      s.notes = rows.concat(s.notes);
    }
    if (!save()) throw Error();
  } catch {
    s.notes = before;
    if (ref) s.archive[k] = ref;
    else delete s.archive[k];
    discardDay(replacement);
    $("note").setCustomValidity("Saqlanmadi. Xotirani tekshiring.");
    $("note").reportValidity();
    $("note").oninput = () => $("note").setCustomValidity("");
    return;
  }
  discardDay(ref);
  $("dlg").close();
  draw();
}
