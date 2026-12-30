const phrases = [
  ["Subhanalloh", "سُبْحَانَ اللَّهِ", "Alloh barcha nuqsonlardan pok."],
  ["Alhamdulillah", "الْحَمْدُ لِلَّهِ", "Barcha hamd Allohga xos."],
  ["Allohu akbar", "اللَّهُ أَكْبَرُ", "Alloh eng buyukdir."],
  ["Astag‘firulloh", "أَسْتَغْفِرُ اللَّهَ", "Allohdan mag‘firat so‘rayman."],
  ["La ilaha illalloh", "لَا إِلٰهَ إِلَّا اللَّهُ", "Allohdan boshqa iloh yo‘q."],
];
const targets = [33, 99, 100, 1000];
function zikrCard() {
  const z = s.tasbeh;
  return `<section id="tasbeh">
<div class="flex between"><h2>Tasbeh</h2>${B("Tarix " + I("chart-no-axes-column"), "s.metric=1;save();openHistory()", "link")}</div>
<select onchange="changeZikr(this.selectedIndex-1)" aria-label="Zikr turi">${opts(["Navbat bilan", ...phrases.map((p) => p[0])], z.kind === -1 ? "Navbat bilan" : phrases[z.kind][0])}</select>
${group(targets, targets.indexOf(z.target), "target")}
<details><summary>Boshqa maqsad</summary><div class="flex"><input id="goal" aria-label="Maqsad" type="number" min="1" max="99999" value="${z.target}">${B("Tanlash", 'changeGoal(+$("goal").value)'.replaceAll('"', "'"), "active")}</div></details>
<div class="center"><div id="arabic" lang="ar" dir="rtl"></div><h3 id="phrase"></h3><p id="meaning"></p>
<button id="bead" onclick="tap()" aria-label="Zikrni sanash"></button>
<h3 id="reward"></h3><p id="todayCount"></p>
${B(I("rotate-ccw") + " Hisobni yangilash", "resetBead()", "stretch")}</div></section>`;
}
function canChange() {
  let z = s.tasbeh;
  return (
    !z.count ||
    z.count >= z.target ||
    confirm("Joriy hisob yangilansinmi? Tarix saqlanadi.")
  );
}
function changeZikr(id) {
  if (canChange()) {
    s.tasbeh.kind = id;
    s.tasbeh.count = 0;
    update();
  } else draw();
}
function target(i) {
  changeGoal(targets[i]);
}
function changeGoal(n) {
  if (!Number.isInteger(n) || n < 1 || n > 99999)
    return toast("1 dan 99 999 gacha butun son kiriting");
  if (canChange()) {
    s.tasbeh.target = n;
    s.tasbeh.count = 0;
    update();
  }
}
function resetBead() {
  if (confirm("Hisob nolga qaytsinmi? Bugungi zikrlar tarixda qoladi.")) {
    s.tasbeh.count = 0;
    update();
  }
}
function currentKind(z) {
  if (z.kind !== -1) return z.kind;
  if (z.target === 99) return Math.floor((z.count % 99) / 33);
  return z.turn;
}
function bead() {
  const z = s.tasbeh,
    n = z.count,
    t = z.target,
    phrase = phrases[currentKind(z)];
  $("arabic").textContent = phrase[1];
  $("phrase").textContent = phrase[0];
  $("meaning").textContent = phrase[2];
  $("bead").innerHTML =
    `<svg viewBox="0 0 240 240" aria-hidden="true"><circle cx="120" cy="120" r="114" stroke="#ffffff24" fill="none" stroke-width="3"/><circle cx="120" cy="120" r="114" stroke="#ffdb9b" stroke-width="3" fill="none" pathLength="100" stroke-dasharray="${(100 * n) / t} 100" transform="rotate(-90 120 120)"/>${Array.from({ length: 33 }, (_, i) => `<path d="M120 12Q131 25 120 40Q109 25 120 12" transform="rotate(${(360 * i) / 33} 120 120)" fill="${i < Math.floor((n * 33) / t) ? "#ffdfaa" : "#ffffff22"}"/>`).join("")}</svg><b>${n}</b><small>${n >= t ? "Yangi davra" : "/ " + t}</small>`;
  $("reward").textContent = n >= t ? "Davra yakunlandi" : t - n + " ta qoldi";
  $("todayCount").textContent =
    "Bugun " + dhikrCount(day) + " ta zikr · " + day.rounds + " davra";
}
function tap() {
  if (today !== date()) daily();
  let z = s.tasbeh;
  if (z.count >= z.target) z.count = 0;
  day.dhikr[currentKind(z)]++;
  let finished = ++z.count === z.target;
  if (finished) {
    day.rounds++;
    if (z.kind === -1 && z.target !== 99) z.turn = (z.turn + 1) % 3;
    toast("Davra yakunlandi. Bugun " + dhikrCount(day) + " ta zikr.");
  }
  if (s.haptic) native?.pulse?.(finished);
  bead();
  save();
  if(finished)sparkle($("bead"));
}
