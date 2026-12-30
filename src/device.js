let scheduleKey = "",
  versionClicks = 0,
  versionTime = 0;
function deviceSettings() {
  let html = "";
  if (native?.reminders) {
    const on = native.reminders();
    html += card(
      "Eslatmalar",
      B(
        "Bomdod, xufton va haftalik tahlil" + I(on ? "circle-check" : "circle"),
        "changeReminders()",
        "row",
      ) + "<p>Haftalik tahlil · yakshanba 21:00</p>",
    );
  }
  if (native?.reportsReady?.())
    html += card(
      "Maxfiylik",
      B(
        "Faollikni ulashish" + I(native.sharing() ? "circle-check" : "circle"),
        "changeSharing()",
        "row",
      ) + "<p>Ixtiyoriy. Istalgan vaqtda o‘chiring.</p>",
    );
  return html;
}
function changeReminders() {
  native.setReminders(!native.reminders());
  scheduleKey = "";
  draw();
}
function refreshReminders() {
  if (!native?.reminders?.()) return;
  const tag = JSON.stringify([today, s.gps, s.city]);
  if (tag === scheduleKey) return;
  scheduleKey = tag;
  if (native.ios) {
    const days = Array.from({ length: 30 }, (_, n) => {
      const t = times(n);
      return [date(n), t[0], t[4]];
    });
    native.schedule(days);
    return;
  }
  const schedule = {};
  // Build a rolling month/day table in short batches without blocking the first frame.
  let n = 0;
  function batch() {
    if (tag !== scheduleKey || !native.reminders()) return;
    const end = Math.min(370, n + 12);
    for (; n < end; n++) {
      const t = times(n);
      schedule[date(n).slice(5)] ||= [t[0], t[4]];
    }
    if (n === 12 || n === 370) native.schedule(JSON.stringify(schedule));
    if (n < 370) setTimeout(batch, 15);
  }
  setTimeout(batch, 0);
}
function changeSharing() {
  const on = !native.sharing();
  if (
    on &&
    !confirm(
      "Ismingiz, birinchi kirish sanasi, kunlik foydalanish vaqti, ilova identifikatori va Drive ulangan bo‘lsa Google ismi va pochtangiz Firebase orqali administratorga hamda uning Telegram botiga yuboriladi. Qaydlar va ibodat ma’lumotlari yuborilmaydi. Rozimisiz?",
    )
  )
    return;
  native.setSharing(on, s.name);
  draw();
}
function resetDevice() {
  if (native?.reminders) native.setReminders(false);
  native?.setSharing?.(false, "");
  scheduleKey = "";
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden && $("adminStatus")) {
    adminTicket++;
    $("dlg").close();
  }
});
function deviceReady() {
  if (native?.sharing?.()) native.profileName(s.name);
  if (native?.openWeekly?.()) openHistory();
}
function versionTap() {
  const now = Date.now();
  if (now - versionTime > 1400) versionClicks = 0;
  versionTime = now;
  if (++versionClicks < 6) return;
  versionClicks = 0;
  adminPanel();
}
function adminPanel() {
  adminTicket++;
  modal(`<form onsubmit="event.preventDefault();adminLogin()"><h3>Admin</h3>
    <input id="pin" type="password" inputmode="numeric" autocomplete="off" aria-label="PIN" placeholder="PIN" required pattern="[0-9]{6,12}">
    <button class="stretch primary">Kirish</button></form>
    <p id="adminStatus" role="status">${native?.reportsReady?.() ? "" : "Server sozlanmagan."}</p>
    ${B("Yopish", "$('dlg').close()", "stretch")}`);
}
let adminTicket = 0;
function adminLogin() {
  const pin = $("pin").value;
  $("pin").value = "";
  if (!native?.reportsReady?.()) return;
  $("adminStatus").textContent = "Tekshirilmoqda…";
  native.admin(pin, ++adminTicket);
}
function adminResult(ticket, result) {
  if (ticket !== adminTicket || !$("adminStatus") || !$("dlg").open) return;
  $("adminStatus").textContent = result;
}
