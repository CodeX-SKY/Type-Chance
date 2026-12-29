const $ = (id) => document.getElementById(id),
  I = (id) => icons[id] || "",
  esc = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
const native = window.TypeAndroid,
  legacy = "namoz_codex_ai_v3_ios",
  key = "type.chance.1";
const names = ["Bomdod", "Peshin", "Asr", "Shom", "Xufton", "Vitr", "Tahajjud"],
  ids = names.map((n) => n.toLowerCase()),
  symbols = [
    "cloud-moon",
    "sun",
    "sunset",
    "moon",
    "moon-star",
    "stars",
    "sparkles",
  ];
const habits = {
  codex_am: "Codex → English → Codex",
  podcast_quran: "Podkast yoki Qur’on tinglash",
  qazo_goal: "Qazo namoz o‘qish",
  cold_shower: "Sovuq dush yoki mashq",
  dopamine: "Impulslarni nazorat qilish",
  deep_work: "Diqqat bilan ishlash",
  night_plan: "Ertangi reja va telefonsiz vaqt",
};
const cats = [
  "Namoz",
  "Quran / Podcast",
  "Qazo",
  "Codex",
  "Xato",
  "Maqsad",
  "Duo",
];
const cities = {
  Toshkent: [41.31, 69.28],
  Andijon: [40.78, 72.34],
  Buxoro: [39.77, 64.42],
  Guliston: [40.49, 68.78],
  Jizzax: [40.12, 67.84],
  Namangan: [41, 71.67],
  Navoiy: [40.1, 65.38],
  Nukus: [42.46, 59.61],
  Qarshi: [38.86, 65.8],
  Samarqand: [39.65, 66.96],
  Termiz: [37.22, 67.28],
  Urganch: [41.55, 60.63],
  "Farg‘ona": [40.38, 71.78],
  "Qo‘qon": [40.53, 70.94],
  Xiva: [41.38, 60.36],
  Chirchiq: [41.47, 69.58],
};
let s,
  day,
  today,
  tab = 0,
  offset = 0,
  timer;
function normalize(o) {
  if (!o || !o.days || !Array.isArray(o.notes) || !o.qazo || !o.tasbeh)
    throw Error();
  const num = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0);
  const days = {};
  for (const [k, d] of Object.entries(o.days)) {
    if (!/^\d{4}-\d\d-\d\d$/.test(k) || !d.prayers || !d.habits) throw Error();
    days[k] = {
      prayers: Object.fromEntries(
        ids.map((id) => [
          id,
          ["done", "miss", "qazo"].includes(d.prayers[id]) ? d.prayers[id] : "",
        ]),
      ),
      habits: Object.fromEntries(
        Object.keys(habits).map((id) => [id, !!d.habits[id]]),
      ),
      sleep: {
        night: d.sleep?.night == null ? undefined : +d.sleep.night || 0,
        nap: d.sleep?.nap == null ? undefined : +d.sleep.nap || 0,
      },
      reflection: String(d.reflection || ""),
      rounds: num(d.rounds),
      oldRounds: num(d.oldRounds ?? d.rounds),
      dhikr: phrases.map((_, i) => num(d.dhikr?.[i])),
      paid: ids.slice(0, 6).map((_, i) => num(d.paid?.[i])),
    };
  }
  return {
    days,
    notes: o.notes.map((n) => ({
      text: String(n.text),
      date: String(n.date),
      cat: String(n.cat),
    })),
    qazo: Object.fromEntries(
      ids.slice(0, 6).map((id) => [id, num(o.qazo[id])]),
    ),
    tasbeh: {
      target: (num(o.tasbeh.target) <= 99999 && num(o.tasbeh.target)) || 33,
      kind:
        Number.isInteger(o.tasbeh.kind) && phrases[o.tasbeh.kind]
          ? o.tasbeh.kind
          : -1,
      turn: num(o.tasbeh.turn) % 3,
      count: num(o.tasbeh.count),
    },
    metric: num(o.metric) % 4,
    haptic: o.haptic !== false,
    roomy: !!o.roomy,
    city: Object.keys(cities).includes(o.city) ? o.city : "Toshkent",
    gps: valid(o.gps) ? o.gps : null,
    mode: [1, 2].includes(o.mode) ? o.mode : 0,
    size: [0, 2, 3].includes(o.size) ? o.size : 1,
    name: String(o.name || "").slice(0, 30),
  };
}
const valid = (g) =>
  Array.isArray(g) &&
  g.length === 2 &&
  g.every(Number.isFinite) &&
  g[0] >= 37 &&
  g[0] <= 46 &&
  g[1] >= 55 &&
  g[1] <= 74;
const fresh = () => normalize({ days: {}, notes: [], qazo: {}, tasbeh: {} });
function toast(t) {
  $("toast").textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").textContent = ""), 3400);
}
function save() {
  try {
    let data = JSON.stringify(s);
    if (native) {
      if (!native.store(data)) throw Error();
    } else localStorage.setItem(key, data);
    return true;
  } catch {
    toast("Saqlanmadi. Xotirani tekshiring va zaxira oling.");
    return false;
  }
}
const uz = (n = 0) =>
    new Date(Date.now() + 18000000 + n * 86400000).toISOString(),
  date = (n) => uz(n).slice(0, 10);
function daily() {
  today = date();
  day = s.days[today] ??= {
    prayers: {},
    habits: {},
    sleep: {},
    reflection: "",
    rounds: 0,
    oldRounds: 0,
    dhikr: phrases.map(() => 0),
    paid: Array(6).fill(0),
  };
}
function times(n = 0) {
  const p = adhan.CalculationMethod.Karachi();
  p.madhab = adhan.Madhab.Hanafi;
  let t = new adhan.PrayerTimes(
    new adhan.Coordinates(...(s.gps || cities[s.city])),
    new Date(date(n) + "T12:00:00"),
    p,
  );
  return ["fajr", "dhuhr", "asr", "maghrib", "isha", "sunrise"].map((k) =>
    new Date(t[k].getTime() + 18000000).toISOString().slice(11, 16),
  );
}
const place = () => (s.gps ? "GPS · O‘zbekiston" : s.city);
function next() {
  let now = uz().slice(11, 16),
    a = times().slice(0, 5),
    i = a.findIndex((x) => x > now),
    v = i < 0 ? times(1)[0] : a[i],
    mins = (x) => +x.slice(0, 2) * 60 + +x.slice(3),
    left = mins(v) - mins(now) + (i < 0 ? 1440 : 0);
  return `<span>${I("map-pin")}${place()} ${I("chevron-right")}</span><h3>${names[Math.max(i, 0)]}</h3><strong>${v}</strong><small>${Math.floor(left / 60)} soat ${left % 60} daqiqa qoldi</small><small>Taxminiy vaqt · UTC+5</small>`;
}
const B = (label, act, cls = "") =>
    `<button class="${cls}" onclick="${act}">${label}</button>`,
  group = (arr, i, fn) =>
    `<div class="group">${arr.map((n, j) => B(n, fn + "(" + j + ")", i === j ? "active" : "")).join("")}</div>`,
  opts = (arr, x) =>
    arr
      .map((v) => `<option ${v === x ? "selected" : ""}>${v}</option>`)
      .join(""),
  card = (title, html) => `<section><h2>${title}</h2>${html}</section>`,
  col = (h) => `<div class="col">${h}</div>`;
const total = () => Object.values(s.qazo).reduce((a, b) => a + b, 0);
function mark(i, v) {
  if (today !== date()) daily();
  let id = ids[i],
    old = day.prayers[id];
  if (i < 6)
    s.qazo[id] = Math.max(
      0,
      s.qazo[id] + Number(v === "qazo" && old !== v) - Number(old === "qazo"),
    );
  day.prayers[id] = old === v ? "" : v;
  update();
}
function update() {
  save();
  draw();
}
function toggle(id) {
  if (today !== date()) daily();
  day.habits[id] = !day.habits[id];
  update();
}
function home() {
  let a = times();
  return (
    col(
      `<button class="hero" onclick="go(1)">SCENE<div id="next">${next()}</div></button>` +
        card(
          `Kunlik namozlar <small class="score">${done(day)} / 7</small>`,
          ids
            .map(
              (id, i) =>
                `<div class="row prayer"><div><b>${names[i]}</b><br><em>${i < 5 ? a[i] : i === 5 ? "Vojib" : "Nafl"}</em></div><div class="flex status">${["done", "qazo", "miss"].map((v, j) => (i === 6 && j === 1 ? "" : B(["O‘qildi", "Qazo", "Yo‘q"][j], `mark(${i},'${v}')`, day.prayers[id] === v ? "active" : ""))).join("")}</div></div>`,
            )
            .join(""),
        ),
    ) +
    col(
      `<section id="chart">${chart(false)}</section>` +
        card(
          `Kunlik odatlar <small>${Object.values(day.habits).filter(Boolean).length} / 7</small>`,
          Object.entries(habits)
            .map(([id, n]) =>
              B(
                n + I(day.habits[id] ? "circle-check" : "circle"),
                `toggle('${id}')`,
                "row " + (day.habits[id] ? "accent" : ""),
              ),
            )
            .join(""),
        ) +
        card(
          "Uyqu",
          `<div class="flex">${["night", "nap"].map((id, i) => `<label>${i ? "Kunduz (daqiqa)" : "Tunda (soat)"}<input type="number" min="0" max="${i ? 1440 : 24}" step="${i ? 1 : 0.1}" value="${day.sleep[id] ?? ""}" onchange="if(this.reportValidity()){day.sleep['${id}']=+this.value;save()}"></label>`).join("")}</div>`,
        ),
    )
  );
}
function scrollBead() {
  $("tasbeh").scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
  });
}
function locate() {
  toast("Joylashuv aniqlanmoqda…");
  if (native) return native.locate();
  navigator.geolocation?.getCurrentPosition(
    (p) => located(p.coords.latitude, p.coords.longitude),
    () => located(),
    { timeout: 18000 },
  );
}
function located(x, y) {
  if (!valid([x, y]))
    return toast(
      "Joylashuv topilmadi yoki hududdan tashqarida. Shaharni tanlang.",
    );
  s.gps = [+x.toFixed(2), +y.toFixed(2)];
  update();
}
function faith() {
  let a = times(offset);
  return (
    col(
      B(I("flower-2") + " Tasbehga o‘tish", "scrollBead()", "active stretch") +
        card(
          "Namoz vaqti",
          `<div class="flex"><select aria-label="Shahar" onchange="if(this.value in cities){s.city=this.value;s.gps=null;update()}">${opts(s.gps ? [place(), ...Object.keys(cities)] : Object.keys(cities), place())}</select>${B(I("locate-fixed") + " GPS", "locate()", "active")}</div>
<div class="flex between">${B(I("chevron-left"), "offset--;draw()")}${B(offset === 0 ? "Bugun · " + dateLabel(today) : dateLabel(date(offset)) + " " + date(offset).slice(0, 4), "offset=0;draw()")}${B(I("chevron-right"), "offset++;draw()")}</div>
${[0, 5, 1, 2, 3, 4].map((i) => `<div class="row"><div class="flex">${I(i === 5 ? "sunrise" : symbols[i])}${i === 5 ? "Quyosh chiqishi" : names[i]}</div><b>${a[i]}</b></div>`).join("")}
<p>Taxminiy vaqtlar · UTC+5. Adhan, Karachi (18°/18°), hanafiy asr. Rasmiy taqvimdan farq qilishi mumkin.</p>
<a href="https://t.me/fatvouz_taqvim_bot">Fatvo markazi taqvimi ↗</a><p>GPS bir marta aniqlanadi. Safarda qayta bosing. Shahar tanlansa koordinatalar o‘chadi.</p>`,
        ),
    ) +
    col(
      zikrCard() +
        card(
          "Qazo namozlar",
          B(`Jami ${total()} ta ${I("chevron-right")}`, "go(2)", "row"),
        ),
    )
  );
}
function undoPaid(i) {
  if (today !== date()) daily();
  if (!day.paid[i]) return;
  day.paid[i]--;
  s.qazo[ids[i]]++;
  update();
}
function adjust(i, v, paid = false) {
  if (today !== date()) daily();
  let id = ids[i],
    prev = s.qazo[id],
    next = Math.max(0, Math.floor(+v || 0));
  if (paid && prev > next) {
    day.paid[i] += prev - next;
    toast(names[i] + " qazosi o‘qildi");
  }
  s.qazo[id] = next;
  update();
}
function bulk() {
  let n = ["y", "m", "d"].map((id) => +$(id).value);
  if (n.some((v) => !Number.isInteger(v) || v < 0 || v > 50000))
    return toast("Butun musbat son kiriting");
  let k = n[0] * 365 + n[1] * 30 + n[2];
  if (k && confirm("Har biriga " + k + " tadan qo‘shilsinmi?")) {
    for (let id in s.qazo) s.qazo[id] += k;
    update();
  }
}
function debt() {
  return (
    col(
      `<div class="debtHead"><span>Qolgan qazolar</span><strong>${total()} <small>ta</small></strong><span>Bugun ${sum(day.paid)} ta o‘qildi</span></div>` +
        card(
          "Qazo hisobi",
          `<p>O‘qilgan qazo uchun «−» ni bosing. Faqat qoldiqni tuzatish uchun sonni tahrirlang.</p>` +
            ids
              .slice(0, 6)
              .map(
                (id, i) =>
                  `<div class="row debt"><b>${names[i]}</b><div class="flex"><button aria-label="${names[i]} qazosi o‘qildi" onclick="adjust(${i},s.qazo['${id}']-1,true)" ${s.qazo[id] === 0 ? "disabled" : ""}>${I("minus")}</button><input class="num" type="number" min="0" max="99999999" aria-label="${names[i]}" value="${s.qazo[id]}" onchange="if(this.reportValidity())adjust(${i},this.value)"><button aria-label="${names[i]} qazosi qo‘shish" onclick="adjust(${i},s.qazo['${id}']+1)">${I("plus")}</button></div></div>`,
              )
              .join(""),
        ),
    ) +
    col(
      card(
        "Bugun o‘qilgan qazolar",
        day.paid
          .map((n, i) =>
            n
              ? `<div class="row">${names[i]} · ${n}${B("Bittasini qaytarish", "undoPaid(" + i + ")", "link")}</div>`
              : "",
          )
          .join("") || "<p>Bugun hali qazo o‘qilgani qayd etilmadi.</p>",
      ) +
        card(
          "Qazo kalkulyatori",
          `<p>1 yil 365 kun, 1 oy 30 kun deb hisoblanadi. Natija besh vaqt va vitrning har biriga qo‘shiladi.</p><div class="flex">${["Yil", "Oy", "Kun"].map((l, i) => `<label>${l}<input type="number" min="0" id="${"ymd"[i]}"></label>`).join("")}</div>${B("Hisobga qo‘shish", "bulk()", "primary stretch")}`,
        ),
    )
  );
}
function notes() {
  return (
    col(
      card(
        "Shaxsiy qoidalar",
        `<p>Reality → Truth → Logic → Values → Execution</p><label>Bugungi ishlarim kelajakdagi o‘zimni kuchaytiryaptimi?<textarea oninput="day.reflection=this.value;save()" placeholder="Bugungi xulosa…">${esc(day.reflection)}</textarea></label>`,
      ) +
        card(
          "Yangi yozuv",
          `<select id="cat">${opts(cats)}</select><textarea id="note" placeholder="Fikr, saboq yoki duo…"></textarea>${B("Saqlash", "add()", "stretch primary")}`,
        ),
    ) +
    col(
      card(
        "Kundalik",
        `<input id="search" type="search" placeholder="Qidirish…" oninput="filterNotes()"><select id="filter" onchange="filterNotes()">${opts(["Hammasi", ...cats])}</select><div id="list"></div>`,
      ),
    )
  );
}
function add() {
  let text = $("note").value.trim();
  if (!text) return toast("Matn kiriting");
  s.notes.unshift({ text, cat: $("cat").value, date: today });
  update();
}
function removeNote(i) {
  if (confirm("Yozuv o‘chirilsinmi?")) {
    s.notes.splice(i, 1);
    save();
    filterNotes();
  }
}
function filterNotes() {
  $("list").innerHTML =
    s.notes
      .map((n, i) =>
        (!$("filter").selectedIndex || $("filter").value === n.cat) &&
        (n.text + n.cat).toLowerCase().includes($("search").value.toLowerCase())
          ? `<div class="row"><article><small>${esc(n.cat)} · ${esc(n.date)}</small><br>${esc(n.text)}</article>${B(I("trash-2"), `removeNote(${i})`, "danger")}</div>`
          : "",
      )
      .join("") || "<p>Yozuv topilmadi.</p>";
}
const developer = "https://github.com/CodeX-SKY",
  repo = "Type-Chance";
function settings() {
  return (
    col(
      cloudCard() +
        card(
          "Sozlamalar",
          `<label>Profil nomi<input maxlength="30" value="${esc(s.name)}" placeholder="Ismingiz" onchange="s.name=this.value.trim();save();header()"></label><p>Ko‘rinish</p>${group(["Tizim", "Yorug‘", "Tungi"], s.mode, "mode")}<p>Matn o‘lchami</p>${group(["Kichik", "Oddiy", "Yirik", "XL"], s.size, "size")}${B("Keng satr oralig‘i" + I(s.roomy ? "circle-check" : "circle"), "s.roomy=!s.roomy;update()", "row")}
${native ? B("Tasbeh tebranishi" + I(s.haptic ? "circle-check" : "circle"), "s.haptic=!s.haptic;update()", "row") : ""}
${B("Shaxsiy tahlil va tarix" + I("chevron-right"), "openHistory()", "row")}`,
        ) +
        card(
          "Qo‘lda parolli zaxira",
          `<p>${native ? "Yozuvlar qurilmada Android Keystore va AES-GCM bilan shifrlanadi. Ilovani o‘chirishdan avval zaxira oling." : "Brauzer xotirasidagi yozuvlar ochiq saqlanadi. Shifrlangan saqlash uchun APK’dan foydalaning."}</p>
<p>Parolli fayl barcha sanalar, zikrlar, yozuvlar, qazo, joylashuv va sozlamalarni o‘z ichiga oladi.</p>
${native ? B(I("upload") + " Google Drive’ga yuklash", "backup(true)", "primary stretch") + "<p>Drive ilovasida Google hisobingizga kiring yoki hisobni tanlang. Papkani tanlab saqlashni tasdiqlang. Internet kerak.</p>" : ""}
${B(I("download") + " Zaxira olish", "backup()", "stretch")}<p>Faylni qurilmada saqlang. Tiklash uchun telefondan yoki Drive’dan JSON faylini tanlang.</p>
${B(I("upload") + " Fayldan tiklash", "restore()", "stretch")}<input hidden style="display:none" type="file" id="file" onchange="readBackup(this.files[0])">
${B("Ma’lumotlarni o‘chirish", "clearData()", "row danger")}`,
        ),
    ) +
    col(
      card(
        "APK versiyasi",
        `<div class="row">Type: 机会 <b>1.2.1 · Beta 3</b></div><p>Hali nashr qilinmagan. Yangilanishlar GitHub Releases’da e’lon qilingach yangi APK’ni yuklab, mavjud ilova ustiga o‘rnating.</p><a class="active" href="${repo ? developer + "/" + repo + "/releases/latest" : developer}">${repo ? "GitHub Releases" : "Dasturchining GitHub sahifasi"} ↗</a>
${native ? "<p>APK faylini tanlab, paket nomi, imzo va versiyani solishtiring. Keyin uni telefonning Fayllar ilovasidan oching.</p>" + B("Yangi APK’ni tekshirish", "native.checkUpdate()", "stretch primary") : ""}`,
      ) +
        card(
          "Ilova haqida",
          `<p>Type: 机会 — namozlarni belgilash, zikr qilish va kunlik odatlarni kuzatish uchun shaxsiy kundalik. 机会 so‘zi “imkoniyat” degan ma’noni anglatadi.</p>
<a class="row" href="${developer}">Dasturchi <b>CodeX-SKY ↗</b></a><a class="row" href="https://t.me/abu4x">Telegram orqali yordam <b>@abu4x ↗</b></a>
<p>© 2026 CodeX-SKY. Barcha huquqlar himoyalangan. Uchinchi tomon komponentlari o‘z litsenziyalariga muvofiq ishlatiladi.</p><details><summary>Kutubxonalar va shriftlar litsenziyalari</summary><article>LICENSES</article></details>`,
        ),
    )
  );
}
function clearData() {
  if (
    confirm(
      "Joriy profilning telefondagi yozuvlari o‘chiriladi va sinxronlash uziladi. Drive nusxasi qoladi. Davom etasizmi?",
    ) &&
    confirm("Bu amalni ortga qaytarib bo‘lmaydi. O‘chirilsinmi?")
  ) {
    if (native?.clearProfile && !native.clearProfile())
      return toast("Profilni tozalab bo‘lmadi.");
    s = fresh();
    native?.clearExports?.();
    daily();
    if (native?.clearProfile) draw();
    else update();
  }
}
function mode(i) {
  s.mode = i;
  update();
}
function size(i) {
  s.size = i;
  update();
}
const system = matchMedia("(prefers-color-scheme: dark)");
function theme() {
  document.body.classList.toggle("large", s.size >= 2);
  document.body.classList.toggle("roomy", s.roomy);
  document.documentElement.classList.toggle(
    "dark",
    s.mode === 2 || (!s.mode && system.matches),
  );
  document.documentElement.style.fontSize = [14, 16, 18, 20][s.size] + "px";
}
system.addEventListener("change", theme);
function header() {
  let d = new Date(today + "T12:00:00");
  $("top").innerHTML =
    `<div class="brandline">APP_MARK<div><h1>${["Yakshanba", "Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba"][d.getDay()]}</h1><small>${d.getDate()}-${"yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr".split(" ")[d.getMonth()]} · ${d.getFullYear()}</small></div></div><button aria-label="Sozlamalar" class="avatar" onclick="go(4)">${s.name ? esc(Array.from(s.name)[0].toUpperCase()) : I("user-round")}</button>`;
}
function draw() {
  theme();
  header();
  $("main").innerHTML = [home, faith, debt, notes, settings, historyPage][
    tab
  ]();
  $("nav").innerHTML = ["Bugun", "Ibodat", "Qazo", "Kundalik", "Tahlil"]
    .map((l, i) =>
      B(
        I(
          [
            "house",
            "moon-star",
            "history",
            "notebook-pen",
            "chart-no-axes-column",
          ][i],
        ) + l,
        `go(${i === 4 ? 5 : i})`,
        tab === (i === 4 ? 5 : i) ? "active" : "",
      ),
    )
    .join("");
  if (tab === 1) bead();
  if (tab === 3) filterNotes();
}
function go(i, keep = false) {
  if (!keep) {
    selectedDay = 0;
    weekEnd = 0;
  }
  tab = i;
  offset = 0;
  draw();
  scrollTo(0, 0);
  $("main")
    .getAnimations?.()
    .forEach((a) => a.cancel());
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    $("main").animate(
      [
        { opacity: 0.45, transform: "translateY(5px)" },
        { opacity: 1, transform: "none" },
      ],
      180,
    );
}
function tick() {
  if (today !== date()) {
    daily();
    draw();
  } else if ($("next")) $("next").innerHTML = next();
}
function password(create) {
  return new Promise((resolve) => {
    let dlg = $("dlg");
    dlg.innerHTML = `<form method="dialog"><h3>Zaxira paroli</h3><p>${create ? "Kamida 10 belgi kiriting. Parolni tiklab bo‘lmaydi." : "Faylni ochish uchun parolni kiriting."}</p><input id="pass" type="password" required minlength="10">${create ? '<input type="password" placeholder="Parolni takrorlang" required id="again">' : ""}<div class="flex"><button type="button" onclick="$('dlg').close('cancel')">Bekor qilish</button><button class="primary" value="ok">Davom etish</button></div></form>`;
    dlg.returnValue = "";
    dlg.onclose = () => {
      let p = $("pass").value;
      if (create && dlg.returnValue === "ok" && p !== $("again").value) {
        toast("Parollar mos emas");
        p = null;
      }
      dlg.innerHTML = "";
      resolve(dlg.returnValue === "ok" ? p : null);
    };
    dlg.showModal();
  });
}
const enc = new TextEncoder(),
  rnd = (n) => crypto.getRandomValues(new Uint8Array(n)),
  un64 = (v) => Uint8Array.from(atob(v), (c) => c.charCodeAt(0));
function b64(a) {
  let t = "";
  for (let i = 0; i < a.length; i += 8192)
    t += String.fromCharCode(...a.subarray(i, i + 8192));
  return btoa(t);
}
async function derive(pass, salt) {
  let k = await crypto.subtle.importKey(
    "raw",
    enc.encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000 },
    k,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function backup(drive = false) {
  let p = await password(true);
  if (!p) return;
  try {
    let salt = rnd(16),
      iv = rnd(12),
      cipher = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        await derive(p, salt),
        enc.encode(JSON.stringify(s)),
      ),
      data = JSON.stringify({
        type: 1,
        salt: b64(salt),
        iv: b64(iv),
        data: b64(new Uint8Array(cipher)),
      });
    if (data.length > 16000000) return toast("Zaxira hajmi 16 MB dan oshdi");
    if (native) return drive ? native.drive(data) : native.exportFile(data);
    let a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([data], { type: "application/json" }),
    );
    a.download = "Type-" + today + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  } catch {
    toast("Zaxira olinmadi");
  }
}
function restore() {
  if (native) native.importFile();
  else {
    $("file").value = "";
    $("file").click();
  }
}
async function readBackup(f) {
  if (!f) return;
  if (f.size > 16000000) return toast("Fayl 16 MB dan katta");
  loadBackup(await f.text());
}
async function loadBackup(raw) {
  try {
    let o = JSON.parse(raw);
    if (o.type === 1) {
      let p = await password(false);
      if (!p) return;
      o = JSON.parse(
        new TextDecoder().decode(
          await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: un64(o.iv) },
            await derive(p, un64(o.salt)),
            un64(o.data),
          ),
        ),
      );
    }
    let clean = normalize(o);
    if (
      confirm("Hozirgi ma’lumotlar fayldagi yozuvlar bilan almashtirilsinmi?")
    ) {
      let old = s;
      s = clean;
      if (!save()) s = old;
      else toast("Tiklandi");
      daily();
      draw();
    }
  } catch {
    toast("Parol xato yoki fayl yaroqsiz");
  }
}
try {
  let raw = native
    ? native.read()
    : (localStorage.getItem(key) ?? localStorage.getItem(legacy));
  s = raw ? normalize(JSON.parse(raw)) : fresh();
  daily();
  draw();
  if (!native && raw && save()) localStorage.removeItem(legacy);
  setInterval(tick, 15000);
  document.addEventListener("visibilitychange", tick);
} catch (e) {
  console.error(e);
  $("main").textContent =
    "Xotirani ochib bo‘lmadi. Ma’lumotlar ustiga yozilmadi.";
}
