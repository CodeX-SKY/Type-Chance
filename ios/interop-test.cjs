// Offline contract tests. Chrome emulates the native transports, not iOS or Google.
const { chromium } = require("../.build/node_modules/playwright-core");
const { pathToFileURL } = require("node:url");
const { readFileSync } = require("node:fs");
const assert = require("node:assert/strict");
const bridge = readFileSync("ios/Deeds/Bridge.js", "utf8");

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const errors = [];
  async function device(ios) {
    const p = await browser.newPage({
      offline: true,
      viewport: { width: 390, height: 844 },
    });
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript((ios) => {
      window.confirm = () => true;
      const db = (window.db = {}),
        cloud = (window.cloud = {});
      if (!ios) {
        window.TypeAndroid = {
          read: () => db.state || "",
          store: (raw) => !!(db.state = raw),
          archiveWrite: (raw) => {
            const id = crypto.randomUUID().replaceAll("-", "");
            db[id] = raw;
            return id;
          },
          archiveDelete: (id) => delete db[id],
          archiveRead: (id) => db[id],
          exportFile: (raw) => (window.fileData = raw),
        };
        return;
      }
      window.prompt = (name, raw) => {
        if (name !== "Deeds.v1") throw Error(name);
        const [op, key] = JSON.parse(raw);
        if (op === "get") return db[key] || "";
        if (op === "config")
          return JSON.stringify({
            drive: true,
            reminders: false,
            reports: false,
            sharing: false,
            storeID: "",
          });
        if (op === "commit") {
          if (window.failWrite) return null;
          Object.assign(db, key);
          return "ok";
        }
        if (op === "disconnect") {
          db.account = "";
          return "ok";
        }
        throw Error(op);
      };
      window.webkit = {
        messageHandlers: {
          deeds: {
            postMessage: async ([op, a, b, c, d]) => {
              switch (op) {
                case "appearance":
                case "pulse":
                  return true;
                case "export":
                  window.fileData = a;
                  return true;
                case "authorize":
                  return "test@example.org";
                case "link":
                  Object.assign(db, b);
                  return true;
                case "locate":
                  return [39.65, 66.96];
                case "schedule":
                  window.plan = a;
                  return true;
                case "reminders":
                  return a;
                case "choose":
                  window.conflict = true;
                  return "";
                case "drive":
                  if (b === "heads") return cloud.heads || {};
                  if (b === "download") return structuredClone(cloud[c]);
                  if (b === "day") {
                    cloud.day = c;
                    return "day";
                  }
                  if (b === "publish") {
                    cloud.parents = d;
                    cloud.snapshot = structuredClone(c);
                    cloud.heads = { snapshot: "now" };
                    return "snapshot";
                  }
              }
              throw Error(op);
            },
          },
        },
      };
    }, ios);
    if (ios) await p.addInitScript({ content: bridge });
    await p.goto(pathToFileURL(process.cwd() + "/type_chance.html").href);
    await p.evaluate(() => {
      password = async () => "sinov-123456";
      go(4);
    });
    assert.equal((await p.locator("main").innerText()).includes("APK"), !ios);
    return p;
  }
  try {
    const android = await device(false),
      ios = await device(true);
    const a = await android.evaluate(async () => {
      s.notes = [
        { date: today, cat: "Duo", text: "Bugun 🌿" },
        { date: date(-9), cat: "Xato", text: "Eski kun" },
      ];
      s.name = "Deeds";
      daily();
      save();
      await backup();
      return fileData;
    });
    assert.deepEqual(Object.keys(JSON.parse(a)), [
      "type",
      "salt",
      "iv",
      "data",
    ]);
    assert(!a.includes("Eski kun"));
    const b = await ios.evaluate(async (raw) => {
      await loadBackup(raw);
      if (s.name !== "Deeds" || s.notes.length !== 1 || !s.archive[date(-9)])
        throw Error("restore");
      s.notes[0].text = "iPhone";
      save();
      await backup();
      const previous = db.state;
      const bad = JSON.parse(raw);
      bad.data = bad.data.slice(4);
      await loadBackup(JSON.stringify(bad));
      if (db.state !== previous) throw Error("tamper");
      window.failWrite = true;
      await loadBackup(raw);
      window.failWrite = false;
      if (db.state !== previous || s.notes[0].text !== "iPhone")
        throw Error("rollback");
      await native.setReminders(true);
      if (plan.length !== 30 || plan[0][0] !== date()) throw Error("reminders");
      await native.locate();
      await native.signIn();
      await native.sync();
      return fileData;
    }, a);
    assert.deepEqual(
      await android.evaluate(async (raw) => {
        await loadBackup(raw);
        return (await fullJournal()).notes.map((n) => n.text);
      }, b),
      ["iPhone", "Eski kun"],
    );
    await ios.evaluate(async () => {
      if (
        cloud.snapshot.schema !== 2 ||
        cloud.snapshot.state.archive[date(-9)].id !== "day"
      )
        throw Error("publish");
      cloud.heads = { remote: "next" };
      cloud.remote = structuredClone(cloud.snapshot);
      cloud.remote.state.name = "Drive";
      await native.sync();
      if (s.name !== "Drive" || (await fullJournal()).notes.length !== 2)
        throw Error("pull");
      s.name = "Local";
      save();
      cloud.heads = { other: "another" };
      await native.sync();
      if (!window.conflict || s.name !== "Local") throw Error("conflict");
      for (let i = 0; i < 6; i++) versionTap();
      if (!$("adminStatus")) throw Error("admin");
    });
    assert.deepEqual(errors, []);
    console.log(
      "Android ↔ iOS backup, archive, failed write, reminders and Drive contract OK",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
