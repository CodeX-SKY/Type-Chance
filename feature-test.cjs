const { chromium } = require("./.build/node_modules/playwright-core");
const assert = require("node:assert/strict");
const url = require("node:url").pathToFileURL(
  process.cwd() + "/type_chance.html",
).href;
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({
      offline: true,
      viewport: { width: 360, height: 820 },
      timezoneId: "Asia/Tashkent",
      hasTouch: true,
      isMobile: true,
    });
    p.setDefaultTimeout(4500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    await p.goto(url);
    assert.equal(
      await p
        .locator(
          "#open-habits[aria-expanded=false], #open-week[aria-expanded=false]",
        )
        .count(),
      2,
    );
    await p.tap("#open-habits");
    await p.evaluate(() =>
      Promise.all(
        $("habits")
          .getAnimations()
          .map((a) => a.finished),
      ),
    );
    assert.equal(await p.locator(".habit").count(), 2);
    await p.locator(".habit").first().scrollIntoViewIfNeeded();
    await p.locator(".habit").first().click({ delay: 650 });
    await p.getByText("Bajarildi", { exact: true }).tap();
    assert.equal(await p.locator(".habit[aria-pressed=true]").count(), 1);
    await p.locator(".habit").first().click({ delay: 650 });
    await p.getByText("Bajarilmadi", { exact: true }).tap();
    assert.equal(await p.locator(".habit[aria-pressed=true]").count(), 0);
    await p.locator(".habit").first().click({ delay: 650 });
    await p.fill("#habitName", "<img> O‘qish");
    await p.tap("#dlg .primary");
    assert.equal(await p.locator(".habit img").count(), 0);
    assert.match(await p.locator(".habit").first().innerText(), /O‘qish/);
    await p.locator(".habit").first().click({ delay: 650 });
    await p.getByText("O‘chirish", { exact: true }).tap();
    assert.equal(await p.locator(".habit").count(), 1);
    await p.evaluate(() => {
      changeHabit("night_plan", true);
    });
    assert.equal(await p.locator(".habit").count(), 1);
    for (let i = 1; i < 7; i++) {
      await p.getByText("Odat qo‘shish").tap();
      await p.fill("#habitName", "Odat " + i);
      await p.tap("#dlg .primary");
    }
    assert.equal(await p.locator(".habit").count(), 7);
    assert.equal(await p.getByText("Odat qo‘shish").count(), 0);
    await p.tap("#open-week");
    await p.screenshot({ path: ".build/folds.png", fullPage: true });
    await p.reload();
    assert.equal(
      await p
        .locator(
          "#open-habits[aria-expanded=false], #open-week[aria-expanded=false]",
        )
        .count(),
      2,
    );
    assert.equal(await p.locator(".habit").count(), 7);
    await p.evaluate(() => go(3));
    await p.tap("#newNote");
    await p.fill("#note", "<i>kundalik</i>");
    await p.tap("#dlg .primary");
    await p.tap("#newNote");
    await p.fill("#note", "Yana bir qayd");
    await p.tap("#dlg .primary");
    await p.fill("#search", "yana");
    assert.equal(await p.locator(".entry").count(), 1);
    await p.evaluate(() => {
      go(5);
    });
    assert.match(await p.locator(".weekNotes").innerText(), /2 ta/);
    assert.doesNotMatch(await p.locator("main").innerText(), /Yana bir qayd/);
    await p.evaluate(() => {
      day.reflection = "Eski xulosa";
      s.notes.push(
        { date: date(-7), text: "Arxiv", cat: "Duo" },
        { date: date(-6), text: "Yaqin", cat: "Qayd" },
      );
      save();
    });
    await p.reload();
    assert.deepEqual(
      await p.evaluate(() => [
        s.notes.length,
        s.archive[date(-7)].count,
        s.notes.some((n) => n.text === "Eski xulosa"),
        localStorage.getItem(key).includes("Arxiv"),
      ]),
      [4, 1, true, false],
    );
    await p.evaluate(() => {
      go(3);
      pickJournal(date(-7));
    });
    await p.locator(".entry").waitFor();
    assert.match(await p.locator(".entry").innerText(), /Arxiv/);
    await p.tap(".entry button");
    await p.fill("#note", "Yangilandi");
    await p.tap("#dlg .primary");
    await p.locator(".entry").waitFor();
    assert.equal(
      await p.evaluate(
        async () =>
          (await fullJournal()).notes.find((n) => n.date === date(-7)).text,
      ),
      "Yangilandi",
    );
    await p.evaluate(() => {
      go(5);
      shiftWeek(-7);
    });
    assert.match(await p.locator(".weekNotes").innerText(), /1 ta/);
    await p.evaluate(() => go(4));
    await p.locator("#version").click({ clickCount: 6 });
    await p.locator("#pin").waitFor();
    assert.match(await p.locator("#adminStatus").innerText(), /sozlanmagan/);
    await p.evaluate(() => {
      $("dlg").close();
      clearData();
    });
    assert.equal(
      await p.evaluate(() =>
        Object.keys(localStorage).some((x) => x.includes(".day.")),
      ),
      false,
    );
    await p.addInitScript(() => {
      let enabled = false;
      window.TypeAndroid = {
        read: () => "",
        store: () => true,
        reminders: () => enabled,
        setReminders: (on) => (enabled = on),
        schedule: (t) => (window.plan = JSON.parse(t)),
        reportsReady: () => true,
        sharing: () => false,
        admin: (pin, id) => adminResult(id, "Test"),
      };
    });
    await p.reload();
    await p.evaluate(() => {
      go(4);
      changeReminders();
    });
    await p.waitForFunction(
      () => window.plan && Object.keys(plan).length >= 365,
    );
    assert(
      await p.evaluate(
        () =>
          plan[today.slice(5)][0] === times()[0] &&
          plan[today.slice(5)][1] === times()[4],
      ),
    );
    await p.evaluate(() => {
      for (let i = 0; i < 6; i++) versionTap();
    });
    await p.fill("#pin", "123456");
    await p.tap("#dlg .primary");
    assert.equal(await p.locator("#adminStatus").innerText(), "Test");
    await p.evaluate(async () => {
      $("dlg").close();
      const cache = new Map();
      native.archiveRead = (id) => cache.get(id) || "";
      native.archiveFetch = (id, request) => {
        window.fetchCount = (window.fetchCount || 0) + 1;
        const rows = JSON.stringify([
          { date: date(-11), cat: "Duo", text: "Drive arxivi" },
        ]);
        cache.set(id, rows);
        archiveResult(request, rows);
      };
      native.applyCloud = () => true;
      native.archiveDelete = (id) => cache.delete(id);
      window.testCloud = () => {
        const incoming = fresh();
        incoming.archive[date(-11)] = { id: "a".repeat(32), count: 1 };
        return receiveCloud(
          JSON.stringify(incoming),
          "drive",
          1,
          "demo@example.com",
          false,
        );
      };
    });
    assert(await p.evaluate(() => testCloud()));
    assert.equal(await p.evaluate(() => window.fetchCount || 0), 0);
    await p.evaluate(() => {
      go(3);
      pickJournal(date(-11));
    });
    await p.locator(".entry").waitFor();
    assert.match(await p.locator(".entry").innerText(), /Drive arxivi/);
    assert.equal(
      await p.evaluate(async () => {
        await fullJournal();
        return window.fetchCount;
      }),
      1,
    );
    await p.evaluate(() => {
      native.archiveWrite = () => "";
      s.notes.push({ date: date(-90), cat: "Qayd", text: "Saqlanadi" });
      rollJournal();
      if (!s.notes.find((n) => n.text === "Saqlanadi"))
        throw Error("archive fallback");
    });
    assert.deepEqual(errors, []);
    console.log("Habit, journal, archive, reminder and admin UI checks passed");
  } finally {
    await browser.close();
  }
})();
