const { chromium } = require("./.build/node_modules/playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
      offline: true,
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    p.setDefaultTimeout(5000);
    await p.addInitScript(() => {
      window.TypeAndroid = {
        read: () => sessionStorage.data || "",
        store: (x) => {
          sessionStorage.data = x;
          return true;
        },
        pulse: () => {},
        checkUpdate: () => releaseResult("v1.4.0 tayyor"),
        inspectFile: () => (window.fileCheck = true),
      };
    });
    await p.goto(
      require("url").pathToFileURL(process.cwd() + "/type_chance.html").href,
    );
    await p.evaluate(() => document.fonts.ready);
    const shot = async (name) => {
      await p.waitForTimeout(460);
      await p.screenshot({ path: ".build/" + name + ".png" });
    };
    await shot("release");
    await p.tap("#open-deeds");
    await p.tap("#deed-kind");
    await p.tap("#deed-give");
    await p.evaluate(() => scrollTo(0, 287));
    await shot("deeds");
    await p.reload();
    assert.equal(await p.evaluate(() => deedCount(day)), 2);
    await p.evaluate(() => {
      const d = s.days[today];
      Date.now = (() => {
        let after = Date.now() + 86400000;
        return () => after;
      })();
      daily();
      if (deedCount(day) || deedCount(d) !== 2) throw Error("date");
    });
    await p.reload();
    await p.evaluate(() => go(3));
    await p.tap("#newNote");
    assert.deepEqual(await p.locator("#cat option").allTextContents(), [
      "Namoz",
      "Maqsad",
      "Duo",
      "Xato",
    ]);
    await p.fill("#note", "Bugungi qayd");
    await p.tap("#dlg .primary");
    await p.evaluate(() => go(4));
    await p.getByText("Yangi APK’ni tekshirish", { exact: true }).tap();
    assert.match(await p.locator("#releaseStatus").innerText(), /1.4.0/);
    assert.equal(await p.evaluate(() => !!window.fileCheck), false);
    await p.evaluate(() =>
      document
        .querySelector(".backupActions")
        .scrollIntoView({ block: "center" }),
    );
    await shot("options");
    const rects = await p
      .locator(".backupActions")
      .first()
      .locator("button")
      .evaluateAll((nodes) =>
        nodes.map((el) => el.getBoundingClientRect().toJSON()),
      );
    assert.equal(rects.length, 3);
    assert(rects.slice(1).every((r, i) => r.top - rects[i].bottom >= 11));
    await p.evaluate(() => {
      go(1);
      $("tasbeh").scrollIntoView();
    });
    await shot("beads");
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.evaluate(() => {
      go(0);
      $("open-habits").click();
      setHabit("deep_work", true);
    });
    assert.equal(await p.locator(".burst").count(), 0);
    for (let w of [320, 360, 390, 430, 820]) {
      await p.setViewportSize({ width: w, height: 844 });
      for (let i = 0; i <= 5; i++) {
        assert.equal(
          await p.evaluate((i) => {
            s.size = 3;
            go(i);
            return document.documentElement.scrollWidth;
          }, i),
          w,
          "overflow " + i + " " + w,
        );
      }
    }
    assert.deepEqual(errors, []);
    console.log("Release UI OK");
  } finally {
    await b.close();
  }
})();
