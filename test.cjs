const { chromium } = require("./.build/node_modules/playwright-core"),
  assert = require("assert");
(async () => {
  let b = await chromium.launch({ channel: "chrome", headless: true });
  try {
    let p = await b.newPage({
      viewport: { width: 390, height: 840 },
      offline: true,
      timezoneId: "Asia/Tashkent",
    });
    p.setDefaultTimeout(3500);
    p.on("pageerror", console.error);
    p.on("console", (m) => console.log(m.text().slice(0, 160)));
    p.on("dialog", (d) => d.accept());
    await p.goto(
      require("url").pathToFileURL(process.cwd() + "/type_chance.html").href,
    );
    await p.waitForTimeout(400);
    await p.screenshot({ path: ".build/mobile.png" });
    for (let w of [320, 390, 1024]) {
      await p.setViewportSize({ width: w, height: 810 });
      for (let i = 0; i < 5; i++) {
        let v = await p.evaluate((i) => {
          go(i);
          return document.body.scrollWidth;
        }, i);
        if (v > w) console.log("overflow", i, v);
      }
    }
    await p.evaluate(() => {
      go(0);
      mark(1, "qazo");
      if (total() !== 1) throw Error();
      mark(1, "done");
      if (total()) throw Error();
      go(1);
      for (let i = 0; i < 33; i++) tap();
      go(3);
      editNote();
      $("note").value = "<img src=x> test";
      add();
      go(4);
    });
    await p.reload();
    assert(await p.evaluate(() => day.rounds === 1 && s.notes.length === 1));
    await p.evaluate(() => go(4));
    let dl = p.waitForEvent("download");
    await p.getByText("Zaxira olish").click();
    await p.fill("#pass", "test-123456789");
    await p.fill("#again", "test-123456789");
    await p.getByText("Davom etish").click();
    let path = await (await dl).path();
    await p.evaluate(() => {
      s.notes = [];
      save();
    });
    await p.setInputFiles("#file", path);
    await p.fill("#pass", "test-123456789");
    await p.getByText("Davom etish").click();
    await p.waitForFunction(() => s.notes.length === 1);
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem(
        legacy,
        JSON.stringify({ ...s, apiKey: "obsolete" }),
      );
    });
    await p.reload();
    assert(
      await p.evaluate(
        () =>
          s.notes.length === 1 &&
          !localStorage.getItem(legacy) &&
          !localStorage.getItem(key).includes("obsolete"),
      ),
    );
    await p.addInitScript(() => {
      window.TypeAndroid = {
        read: () => sessionStorage.test || "",
        store: (data) => {
          sessionStorage.test = data;
          return true;
        },
        locate: () => located(39.65, 66.96),
      };
    });
    await p.reload();
    await p.evaluate(() => {
      go(1);
      locate();
      target(1);
      for (let i = 0; i < 99; i++) tap();
      mode(2);
      size(3);
    });
    await p.reload();
    assert(
      await p.evaluate(
        () => s.gps[0] === 39.65 && day.rounds === 1 && s.tasbeh.count === 99,
      ),
    );
    await p.setViewportSize({ width: 360, height: 800 });
    for (let i = 0; i < 5; i++) {
      await p.evaluate((i) => go(i), i);
      if (i === 1) {
        await p.waitForTimeout(300);
        await p.screenshot({ path: ".build/faith.png", fullPage: true });
      }
      console.log(i, await p.evaluate(() => document.body.scrollWidth));
    }
    console.log("OK");
  } finally {
    await b.close();
  }
})();
