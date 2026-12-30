const expanded = new Set();
function fold(id, title, score, content) {
  const open = expanded.has(id);
  return `<section class="fold"><h2><button id="open-${id}" aria-controls="${id}" aria-expanded="${open}" onclick="toggleFold(this)">
    ${title}<small>${score}</small>${I("chevron-right")}</button></h2>
    <div id="${id}" ${open ? "" : "hidden"}>${content}</div></section>`;
}
function toggleFold(button) {
  const id = button.getAttribute("aria-controls");
  const open = !expanded.has(id);
  if (open && id !== "week") {
    const sibling = id === "habits" ? "deeds" : "habits";
    expanded.delete(sibling);
    $(sibling)
      .getAnimations()
      .forEach((a) => a.cancel());
    $(sibling).hidden = true;
    $("open-" + sibling).setAttribute("aria-expanded", "false");
  }
  const panel = $(id);
  const height = panel.getBoundingClientRect().height;
  panel.getAnimations().forEach((a) => a.cancel());
  if (open) expanded.add(id);
  else expanded.delete(id);
  panel.hidden = false;
  if (motionAllowed.matches) {
    const to = open ? panel.scrollHeight : 0;
    // Damped spring, sampled for WebViews without CSS linear() easing.
    const frames = Array.from({ length: 25 }, (_, i) => {
      const t = i / 24;
      const p =
        i === 24
          ? 1
          : open
            ? 1 -
              Math.exp(-6.6 * t) *
                (Math.cos(8.6 * t) + 0.77 * Math.sin(8.6 * t))
            : 1 - (1 - t) ** 3;
      return {
        height: height + (to - height) * p + "px",
        opacity: open ? Math.min(1, t * 3) : 1 - t,
        overflow: "hidden",
      };
    });
    const effect = panel.animate(frames, {
      duration: open ? 460 : 220,
      easing: "linear",
    });
    effect.onfinish = () => {
      panel.hidden = !expanded.has(id);
    };
  } else panel.hidden = !open;
  button.setAttribute("aria-expanded", open);
  if (s.haptic) native?.pulse?.(false);
}
function habitList(input) {
  const entries = Object.entries(input);
  if (
    !entries.length ||
    entries.length > 7 ||
    entries.some(
      ([id, name]) =>
        !/^[a-z][a-z0-9_]{0,50}$/.test(id) ||
        typeof name !== "string" ||
        !name.trim() ||
        name.length > 70,
    )
  )
    throw Error("Invalid habits");
  return Object.fromEntries(entries);
}
function habitCard() {
  const items = Object.entries(s.habits);
  return (
    `<div class="tray" id="habits" ${expanded.has("habits") ? "" : "hidden"}><section>` +
    `<p>Bosib turing</p>` +
    items
      .map(
        ([id, label]) =>
          `<button id="habit-${id}" class="row habit ${day.habits[id] ? "accent" : ""}" aria-pressed="${!!day.habits[id]}"
         onpointerdown="startHold(event,'${id}')" onpointerup="cancelHold()" onpointercancel="cancelHold()"
         onpointerleave="cancelHold()" oncontextmenu="event.preventDefault();habitMenu('${id}')"
         onkeydown="if(event.key==='F2')habitMenu('${id}')" onclick="if(!$('dlg').open)setHabit('${id}',!day.habits['${id}'])">
         ${esc(label)}${I(day.habits[id] ? "circle-check" : "circle")}</button>`,
      )
      .join("") +
    (items.length < 7
      ? B(I("plus") + " Odat qo‘shish", "habitMenu()", "active stretch")
      : "") +
    "</section></div>"
  );
}
let hold;
function cancelHold() {
  clearTimeout(hold);
}
function startHold(event, id) {
  cancelHold();
  if (!event.isPrimary || event.button !== 0) return;
  const button = event.currentTarget;
  button.setPointerCapture(event.pointerId);
  const x = event.clientX,
    y = event.clientY;
  button.onpointermove = (e) => {
    if (Math.hypot(e.clientX - x, e.clientY - y) > 14) cancelHold();
  };
  hold = setTimeout(() => {
    if (button.isConnected) habitMenu(id);
  }, 520);
}
function modal(html) {
  const dlg = $("dlg");
  if (dlg.open) return;
  dlg.innerHTML = html;
  dlg.onclose = () => {
    dlg.onclose = null;
    dlg.replaceChildren();
  };
  dlg.showModal();
}
function habitMenu(id = "") {
  cancelHold();
  if ($("dlg").open) return;
  if (s.haptic) native?.pulse?.(false);
  modal(
    `<form onsubmit="event.preventDefault();changeHabit('${id}')">
    <h3>${id ? "Odatni tahrirlash" : "Yangi odat"}</h3>
    <input id="habitName" maxlength="70" required aria-label="Odat nomi" value="${esc(s.habits[id])}" placeholder="Odat nomi">
    <button class="primary stretch">Saqlash</button></form>` +
      (id
        ? B(I("circle-check") + " Bajarildi", `setHabit('${id}',true)`, "row") +
          B(I("circle") + " Bajarilmadi", `setHabit('${id}',false)`, "row") +
          (Object.keys(s.habits).length > 1
            ? B("O‘chirish", `changeHabit('${id}',true)`, "danger row")
            : "<p>Kamida bitta odat qolishi kerak.</p>")
        : "") +
      B("Bekor qilish", "$('dlg').close()", "stretch"),
  );
}
function changeHabit(id, remove = false) {
  const next = { ...s.habits };
  if (remove) {
    if (
      Object.keys(next).length <= 1 ||
      !confirm("Odat o‘chirilsinmi? Avvalgi kunlar saqlanadi.")
    )
      return;
    delete next[id];
  } else {
    const name = $("habitName").value.trim();
    if (!name || (!id && Object.keys(next).length >= 7)) return;
    next[id || "h_" + Date.now()] = name;
  }
  if (today !== date()) daily();
  s.habits = day.habitNames = habitList(next);
  if (remove) delete day.habits[id];
  $("dlg").close();
  update();
}
function setHabit(id, value) {
  if (today !== date()) daily();
  if (!Object.prototype.hasOwnProperty.call(s.habits, id)) return;
  if ($("dlg").open) $("dlg").close();
  const was = !!day.habits[id];
  day.habits[id] = value;
  if (!save()) {
    day.habits[id] = was;
    return;
  }
  draw();
  pulse(value);
  if (value && !was) sparkle($("habit-" + id)?.lastElementChild);
}
