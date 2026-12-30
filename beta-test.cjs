const { chromium } = require("./.build/node_modules/playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    let p = await browser.newPage({
      offline: true,
      viewport: { width: 390, height: 844 },
      timezoneId: "Asia/Tashkent",
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 1,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    p.setDefaultTimeout(4000);
    await p.addInitScript(() => {
      window.TypeAndroid = {
        store: (x) => {
          sessionStorage.db = x;
          return true;
        },
        read: () =>
          sessionStorage.db ||
          JSON.stringify({
            days: { "2026-02-12": { prayers: {}, habits: {}, rounds: 3 } },
            notes: [],
            qazo: { bomdod: 6 },
            tasbeh: { count: 10, target: 33 },
          }),
        drive: (x) => (window.upload = x),
        pulse: () => {},
      };
    });
    await p.goto(
      require("url").pathToFileURL(process.cwd() + "/type_chance.html").href,
    );
    await p.evaluate(() => document.fonts.ready);
    assert(
      await p.evaluate(
        () =>
          s.days["2026-02-12"].oldRounds === 3 &&
          dhikrCount(s.days["2026-02-12"]) === 0,
      ),
    );
    const tap = (selector) => p.locator(selector).first().tap();
    const page = (i) => tap("nav button:nth-child(" + i + ")");
    await page(2);
    await tap("#bead");
    await tap("#tasbeh .stretch");
    assert(
      await p.evaluate(() => dhikrCount(day) === 1 && s.tasbeh.count === 0),
    );
    await p.evaluate(() => {
      changeZikr(3);
      changeGoal(1000);
      for (let i = 0; i < 34; i++) tap();
      changeGoal(7);
      for (let i = 0; i < 7; i++) tap();
    });
    await page(3);
    await tap(".debt button");
    await p.getByText("Bittasini qaytarish").tap();
    assert(await p.evaluate(() => day.paid[0] === 0 && s.qazo.bomdod === 6));
    await tap(".debt button");
    await p.reload();
    assert(
      await p.evaluate(
        () =>
          s.tasbeh.kind === 3 &&
          day.dhikr[3] === 41 &&
          day.rounds === 1 &&
          day.paid[0] === 1 &&
          s.qazo.bomdod === 5,
      ),
    );
    await page(5);
    await p.getByText("Tasbeh", { exact: true }).first().tap();
    await tap(".plot button");
    await tap(".weekNav button");
    assert(await p.evaluate(() => weekEnd === -7 && selectedDay === -7));
    await p.fill("#summary input", "2026-02-12");
    assert(
      await p.evaluate(() => $("summary").textContent.includes("3 davra")),
    );
    await tap(".avatar");
    await p.getByText("Google Drive’ga yuklash").tap();
    await p.fill("#pass", "mock-only-12345");
    await p.fill("#again", "mock-only-12345");
    await p.getByText("Davom etish").tap();
    await p.waitForFunction(() => window.upload);
    assert(
      await p.evaluate(
        () => !upload.includes("dhikr") && JSON.parse(upload).type === 1,
      ),
    );
    await p.evaluate(() => {
      s = fresh();
      daily();
      loadBackup(upload);
    });
    await p.fill("#pass", "mock-only-12345");
    await p.getByText("Davom etish").tap();
    await p.waitForFunction(() => day.dhikr[3] === 41);
    await p.evaluate(() => {
      let clock = Date.now(),
        old = today;
      Date.now = () => clock + 86400000;
      go(1);
      tap();
      if (dhikrCount(day) !== 1 || dhikrCount(s.days[old]) !== 42)
        throw Error("date split");
    });
    await p.reload();
    for (let w of [320, 360, 390, 430, 820]) {
      await p.setViewportSize({ width: w, height: 844 });
      for (let i = 0; i <= 5; i++) {
        let width = await p.evaluate((i) => {
          s.size = 3;
          go(i);
          return document.documentElement.scrollWidth;
        }, i);
        assert.equal(width, w, "overflow " + i + " at " + w);
      }
    }
    fs.mkdirSync(".build/preview", { recursive: true });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => {
      s = fresh();
      daily();
      for (let i = -6; i <= 0; i++) {
        let d = (s.days[date(i)] = JSON.parse(JSON.stringify(day)));
        d.dhikr[0] = [33, 60, 0, 99, 42, 132, 72][i + 6];
        d.rounds = Math.floor(d.dhikr[0] / 33);
        for (let id of ids.slice(0, [5, 6, 3, 4, 5, 6, 4][i + 6]))
          d.prayers[id] = "done";
      }
      daily();
      day.prayers.xufton = "qazo";
      s.qazo = { bomdod: 14, peshin: 9, asr: 12, shom: 7, xufton: 4, vitr: 3 };
      day.paid[1] = 2;
      s.tasbeh.count = 19;
      s.metric = 1;
      day.dhikr = [19, 20, 33, 0, 0];
      day.habits = { night_plan: true, deep_work: true };
    });
    for (let [i, name] of [
      "bugun",
      "tasbeh",
      "qazo",
      "kundalik",
      "sozlamalar",
      "tahlil",
    ].entries()) {
      await p.evaluate((i) => {
        s.mode = i === 1 ? 2 : 1;
        go(i);
        if (i === 1) $("tasbeh").scrollIntoView();
      }, i);
      await p.waitForTimeout(370);
      await p.screenshot({ path: ".build/preview/" + name + ".png" });
    }
    assert.deepEqual(errors, []);
    console.log("Beta checks OK");
  } finally {
    await browser.close();
  }
})();
