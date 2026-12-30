const { timingSafeEqual } = require("node:crypto");
const localDay = (ms = Date.now()) =>
  new Date(ms + 18000000).toISOString().slice(0, 10);
function same(a, b) {
  if (typeof a !== "string" || !b || typeof b !== "string") return false;
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
function day(k, today) {
  return (
    typeof k === "string" &&
    /^20\d\d-\d\d-\d\d$/.test(k) &&
    k <= today &&
    Number.isFinite(Date.parse(k)) &&
    new Date(k).toISOString().slice(0, 10) === k
  );
}
function activity(body, today) {
  const { name, email, usage, first } = body;
  if (
    typeof name !== "string" ||
    name.length > 160 ||
    typeof email !== "string" ||
    email.length > 254 ||
    (email && !/^[^@\s]+@[^@\s]+$/.test(email)) ||
    !day(first, today) ||
    !usage ||
    typeof usage !== "object" ||
    Object.keys(usage).length > 30 ||
    !Object.hasOwn(usage, today) ||
    Object.entries(usage).some(
      ([k, n]) =>
        !day(k, today) ||
        k < first ||
        !Number.isSafeInteger(n) ||
        n < 0 ||
        n > 86400000,
    )
  )
    return null;
  return {
    name: name
      .replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, " ")
      .trim(),
    email,
    first,
    usage,
  };
}
function command(update, chatId) {
  const m = update?.message;
  if (
    !chatId ||
    m?.chat?.type !== "private" ||
    String(m.chat.id) !== chatId ||
    String(m.from?.id) !== chatId ||
    m.from.is_bot
  )
    return;
  return /^\/(users|stats)(?:@\w+)?$/.exec(m.text)?.[1];
}
function summary(totals) {
  const mean = totals.length
    ? totals.reduce((a, b) => a + b, 0) / totals.length / 60000
    : 0;
  return `Bugun ${totals.length} ta faol foydalanuvchi. O‘rtacha vaqt ${mean.toFixed(1)} daqiqa.`;
}
function row(profile, ms) {
  return [
    profile.name || "Ismsiz",
    profile.email || "—",
    profile.first,
    (ms / 60000).toFixed(1) + " daq.",
  ].join(" · ");
}
function chunks(lines) {
  const out = [];
  let buf = "";
  for (const line of lines) {
    if (buf.length + line.length > 3800) {
      out.push(buf);
      buf = "";
    }
    buf += (buf ? "\n" : "") + line;
  }
  if (buf) out.push(buf);
  return out;
}
module.exports = { localDay, same, activity, command, summary, row, chunks };
