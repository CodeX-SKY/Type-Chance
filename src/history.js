let selectedDay = 0,
  weekEnd = 0;
const labels = ["Namoz", "Tasbeh", "Odatlar", "Qazo"];
const weekdays = ["Ya", "Du", "Se", "Ch", "Pa", "Ju", "Sh"];
const months =
  "yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr".split(
    " ",
  );
function dateLabel(k) {
  return Number(k.slice(8)) + "-" + months[Number(k.slice(5, 7)) - 1];
}
const sum = (list) => list.reduce((x, y) => x + y, 0);
const done = (d) => ids.filter((k) => d?.prayers[k] === "done").length;
const dhikrCount = (d) => sum(d?.dhikr || []);
const activity = (d) => [
  done(d),
  dhikrCount(d),
  Object.values(d?.habits || {}).filter(Boolean).length,
  sum(d?.paid || []),
];
function streak() {
  let i = dhikrCount(day) ? 0 : -1,
    n = 0;
  while (dhikrCount(s.days[date(i--)])) n++;
  return n;
}
function selectMetric(i) {
  s.metric = i;
  save();
  refreshChart();
}
function selectDay(i) {
  selectedDay = i;
  refreshChart();
  if (matchMedia("(max-width:799px)").matches)
    $("summary").scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
}
function shiftWeek(delta) {
  if (weekEnd + delta > 0) return;
  weekEnd += delta;
  selectedDay = weekEnd;
  refreshChart();
}
function jumpTo(val) {
  if (!/^\d{4}-\d\d-\d\d$/.test(val) || val > today) return;
  selectedDay = (Date.parse(val) - Date.parse(today)) / 86400000;
  weekEnd = 7 * Math.ceil(selectedDay / 7);
  refreshChart();
}
function refreshChart() {
  $("chart").innerHTML = chart(tab === 5);
  if ($("summary")) $("summary").innerHTML = detail();
}
function comparison(vals, end, metric) {
  const prior = Array.from({ length: 7 }, (_, i) => s.days[date(end - 13 + i)]);
  const high = Math.max(...vals);
  if (!high)
    return '<p class="trend">Hozircha qayd yo‘q. Yozuvlar sanalar bo‘yicha shu yerda ko‘rinadi.</p>';
  const previous = sum(prior.map((d) => activity(d)[metric]));
  const change = sum(vals) - previous;
  const delta =
    change === 0
      ? "bir xil"
      : Math.abs(change) + (change > 0 ? " ta ko‘p" : " ta kam");
  const best = vals
    .map((n, i) => (n === high ? dateLabel(date(end - 6 + i)) : ""))
    .filter(Boolean);
  const record = best.length === 1 ? best[0] : best.length + " kun";
  return `<div class="trend">Eng yuqori natija · <b>${high}</b> (${record})<span>Kunlik o‘rtacha · ${(sum(vals) / 7).toFixed(1).replace(".", ",")}${previous ? " &nbsp; / &nbsp; Oldingi 7 kundan " + delta : ""}</span></div>`;
}
function chart(full) {
  const m = s.metric,
    end = full ? weekEnd : 0,
    focus = full ? selectedDay : 0;
  let days = Array.from({ length: 7 }, (_, i) => date(end - 6 + i));
  let vals = days.map((k) => activity(s.days[k])[m]),
    max = Math.max(...vals, [7, 1, 7, 1][m]);
  let stats = ["ta namoz", "ta zikr", "ta odat", "ta qazo o‘qildi"];
  return `<div class="between flex"><h2>${full ? "Haftalik tahlil" : "Oxirgi 7 kun"}</h2>${full ? "" : B("Batafsil " + I("chevron-right"), "go(5)", "link")}</div>
${full ? `<div class="weekNav">${B(I("chevron-left"), "shiftWeek(-7)")}<b>${dateLabel(days[0])} – ${dateLabel(days[6])}</b><button aria-label="Keyingi hafta" onclick="shiftWeek(7)" ${end === 0 ? "disabled" : ""}>${I("chevron-right")}</button></div>` : ""}
${group(labels, m, "selectMetric")}
<div class="chartTop"><div><strong>${sum(vals)}</strong> ${stats[m]}</div><small>${vals.filter(Boolean).length} faol kun</small></div>
<div class="plot">${days
    .map((k, i) => {
      let delta = end - 6 + i,
        focusDay = delta === focus;
      return `<button aria-label="${dateLabel(k)}, ${vals[i]} ${stats[m]}" class="${focusDay ? "focusDay" : ""}" onclick="${full ? "selectDay(" + delta + ")" : "openHistory(" + delta + ")"}"><strong>${vals[i] || "–"}</strong><i><u style="height:${vals[i] ? Math.max(5, (vals[i] * 100) / max) : 0}%"></u></i><span>${weekdays[new Date(k + "T12:00:00").getDay()]}</span><b>${+k.slice(8)}</b></button>`;
    })
    .join("")}</div>
${comparison(vals, end, m)}<p class="hint">${["Vitr va tahajjud ham hisobga olinadi.", "Har bosish saqlanadi, davra tugamasa ham.", "Bajarilgan odatlar sanaladi.", "Faqat «−» orqali o‘qilgan qazolar sanaladi."][m]}</p>`;
}
function openHistory(n = 0) {
  weekEnd = 0;
  selectedDay = n;
  go(5, true);
}
function detail() {
  let k = date(selectedDay),
    d = s.days[k],
    a = activity(d);
  let list = (d?.dhikr || [])
    .map((n, i) =>
      n ? `<div class="row">${phrases[i][0]}<b>${n}</b></div>` : "",
    )
    .join("");
  const records = s.notes.filter((n) => n.date.slice(0, 10) === k);
  return `<div class="flex between"><h2>${selectedDay === 0 ? "Bugun" : dateLabel(k)}</h2>${selectedDay !== 0 ? B("Bugunga qaytish", "openHistory()", "link") : I("book-open")}</div>
<label>Sanani tanlang<input type="date" value="${k}" max="${today}" onchange="jumpTo(this.value)"></label>
${
  !d && !records.length
    ? "<p>Bu sana uchun yozuv yo‘q.</p>"
    : `
<div class="summaryTiles">${["Namoz", "Zikr", "Odat", "Qazo o‘qildi"].map((l, i) => `<div><small>${l}</small><strong>${a[i]}${i === 0 || i === 2 ? " / 7" : ""}</strong></div>`).join("")}</div>
<h3>Tasbeh · ${d?.rounds || 0} davra</h3>${list || "<p>Bu sanada alohida zikrlar qayd etilmagan.</p>"}
${d?.oldRounds ? `<p>Eski versiyadagi ${d.oldRounds} davra uchun bosishlar soni noma’lum.</p>` : ""}
<details><summary>Namoz va o‘qilgan qazolar</summary>${ids.map((id, i) => `<div class="row">${names[i]}<b>${{ done: "O‘qildi", miss: "Yo‘q", qazo: "Qazo" }[d?.prayers[id]] || "—"}${d?.paid[i] ? " · " + d.paid[i] + " qazo o‘qildi" : ""}</b></div>`).join("")}</details>
<details><summary>Odatlar va uyqu</summary>${Object.entries(habits)
        .map(
          ([id, l]) =>
            `<div class="row">${l}${d?.habits[id] ? I("check") : "—"}</div>`,
        )
        .join(
          "",
        )}<p>Tungi uyqu · ${d?.sleep.night ?? "—"} soat<br>Kunduzgi uyqu · ${d?.sleep.nap ?? "—"} daqiqa</p></details>
${d?.reflection ? `<h3>Kun xulosasi</h3><article>${esc(d.reflection)}</article>` : ""}
${records.map((n) => `<article><small>${esc(n.cat)}</small><br>${esc(n.text)}</article>`).join("")}`
}`;
}
function historyPage() {
  return (
    col(
      `<section id="chart">${chart(true)}</section>` +
        `<section class="run"><div>${I("flower-2")} <b>${streak()} kun ketma-ket zikr</b></div><p>${dhikrCount(day) ? "Bugun " + dhikrCount(day) + " ta zikr qayd etildi." : "Bugun hali zikr qayd etilmadi."}</p></section>`,
    ) + col(`<section id="summary">${detail()}</section>`)
  );
}
