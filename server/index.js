const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const { onRequest } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { defineSecret } = require("firebase-functions/params");
const {
  localDay,
  same,
  activity,
  command,
  summary,
  row,
  chunks,
} = require("./core");
initializeApp();
const db = getFirestore();
const bot = defineSecret("TELEGRAM_BOT_TOKEN"),
  chat = defineSecret("ADMIN_CHAT_ID");
const hook = defineSecret("TELEGRAM_WEBHOOK_SECRET"),
  pin = defineSecret("ADMIN_PIN");
const users = db.collection("users");
const usage = (k) => db.collection("days").doc(k).collection("usage");

async function send(text) {
  if (!/^[1-9]\d+$/.test(chat.value()))
    throw Error("Private admin chat required");
  const r = await fetch(
    "https://api.telegram.org/bot" + bot.value() + "/sendMessage",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chat.value(),
        text,
        protect_content: true,
        link_preview_options: { is_disabled: true },
      }),
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!r.ok || !(await r.json()).ok) throw Error("Telegram delivery failed");
}
async function report(all) {
  const totals = new Map(
    (await usage(localDay()).get()).docs.map((d) => [d.id, d.data().ms]),
  );
  const lines = [summary([...totals.values()])];
  if (all)
    for (const doc of (await users.get()).docs)
      lines.push(row(doc.data(), totals.get(doc.id) || 0));
  return lines;
}
async function record(uid, profile) {
  const user = users.doc(uid);
  await db.runTransaction(async (t) => {
    const prev = (await t.get(user)).data();
    const refs = Object.keys(profile.usage).map((k) => usage(k).doc(uid));
    const before = await t.getAll(...refs);
    const { name, email, first } = profile;
    const next = { name, email, first: prev?.first || first };
    t.set(user, next);
    before.forEach((doc, i) => {
      const ms = profile.usage[refs[i].parent.parent.id];
      t.set(refs[i], { ms: Math.max(ms, doc.data()?.ms || 0) });
    });
    const events = [];
    if (!prev) events.push("Yangi foydalanuvchi");
    if (email && prev?.email !== email) events.push("Drive ulandi");
    if (events.length)
      t.create(db.collection("notices").doc(), {
        uid,
        title: events.join(" · "),
      });
  });
}
async function authorize(uid, attempt) {
  // Only trusted operators can provision an admin document via the Firebase console.
  return db.runTransaction(async (t) => {
    const ref = db.collection("admins").doc(uid);
    const admin = (await t.get(ref)).data();
    if (!admin?.enabled || admin.lockUntil > Date.now()) return false;
    const ok = /^\d{6,12}$/.test(pin.value()) && same(attempt, pin.value());
    const failures = ok ? 0 : (admin.failures || 0) + 1;
    t.update(ref, {
      failures: failures % 5,
      lockUntil: failures >= 5 ? Date.now() + 900000 : 0,
    });
    return ok;
  });
}
exports.reports = onRequest(
  { secrets: [pin], maxInstances: 3 },
  async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method !== "POST" ||
      !req.is("application/json") ||
      !req.body ||
      req.rawBody.length > 8192
    )
      return res.sendStatus(400);
    let uid;
    try {
      const token = /^Bearer (\S+)$/.exec(req.get("authorization"))?.[1];
      uid = (await getAuth().verifyIdToken(token, true)).uid;
    } catch {
      return res.sendStatus(401);
    }
    if (req.body.action === "admin") {
      if (!(await authorize(uid, req.body.pin)))
        return res.json({ report: "Kirish rad etildi. Qurilma UID " + uid });
      return res.json({ report: (await report(true)).join("\n") });
    }
    const data = activity(req.body, localDay());
    if (req.body.action !== "activity" || !data) return res.sendStatus(400);
    await record(uid, data);
    res.json({ ok: true });
  },
);
exports.notice = onDocumentCreated(
  { document: "notices/{id}", secrets: [bot, chat], retry: true },
  async (event) => {
    const ref = event.data.ref;
    const notice = (await ref.get()).data();
    if (!notice) return;
    const user = (await users.doc(notice.uid).get()).data();
    if (user)
      await send(
        notice.title +
          "\n" +
          row(
            user,
            (await usage(localDay()).doc(notice.uid).get()).data()?.ms || 0,
          ),
      );
    await ref.delete();
  },
);
exports.telegram = onRequest(
  { secrets: [bot, chat, hook], maxInstances: 2 },
  async (req, res) => {
    if (
      req.method !== "POST" ||
      !same(req.get("X-Telegram-Bot-Api-Secret-Token"), hook.value())
    )
      return res.sendStatus(403);
    const cmd = command(req.body, chat.value());
    if (cmd)
      for (const text of chunks(await report(cmd === "users")))
        await send(text);
    res.sendStatus(200);
  },
);
exports.evening = onSchedule(
  { schedule: "0 22 * * *", timeZone: "Asia/Tashkent", secrets: [bot, chat] },
  async () => send((await report(false))[0]),
);
