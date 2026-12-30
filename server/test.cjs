const test = require("node:test");
const assert = require("node:assert/strict");
const {
  activity,
  same,
  command,
  summary,
  row,
  chunks,
  localDay,
} = require("./core");
test("Uzbek day boundary", () => {
  assert.equal(localDay(Date.parse("2026-12-31T19:00Z")), "2027-01-01");
});
test("Only allow listed activity fields, real dates and bounded cumulative time", () => {
  const today = "2026-12-30",
    user = {
      name: "Demo",
      email: "",
      first: today,
      usage: { [today]: 120000 },
    };
  assert.deepEqual(
    activity({ ...user, notes: ["private"], gps: [0, 0] }, today),
    user,
  );
  for (const first of ["2026-02-31", "2027-01-01", "bad"])
    assert.equal(activity({ ...user, first }, today), null);
  for (const ms of [-1, 86400001, 0.5, "a"])
    assert.equal(activity({ ...user, usage: { [today]: ms } }, today), null);
});
test("Only private admin commands", () => {
  const message = {
    chat: { id: 12, type: "private" },
    from: { id: 12 },
    text: "/users",
  };
  assert.equal(command({ message }, "12"), "users");
  assert.equal(
    command({ message: { ...message, text: "/stats@demo" } }, "12"),
    "stats",
  );
  assert.equal(command({ message }, "13"), undefined);
  assert.equal(
    command({ message: { ...message, chat: { id: 12, type: "group" } } }, "12"),
    undefined,
  );
  assert.equal(same("", ""), false);
  assert.equal(same("abc", "abc"), true);
  assert.equal(same("aaa", "abc"), false);
});
test("Summary and Telegram message splitting", () => {
  assert.match(summary([60000, 120000]), /1.5 daqiqa/);
  assert.match(summary([]), /0.0 daqiqa/);
  const lines = Array.from({ length: 500 }, (_, i) =>
    row(
      { name: "user" + i, email: "demo@example.org", first: "2026-01-02" },
      12000,
    ),
  );
  const parts = chunks(lines);
  assert.ok(parts.every((p) => p.length <= 4096));
  assert.deepEqual(parts.join("\n").split("\n"), lines);
});
test("Firebase function registration without deployment", () => {
  assert.deepEqual(Object.keys(require("./index")).sort(), [
    "evening",
    "notice",
    "reports",
    "telegram",
  ]);
});
