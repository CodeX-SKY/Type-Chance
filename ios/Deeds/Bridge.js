// Injected only into the bundled main frame. The shared editor expects a durable
// yes/no before it replaces an archive pointer. Only local SQLite calls block.
(() => {
  function local(op, ...args) {
    const result = window.prompt("Deeds.v1", JSON.stringify([op, ...args]));
    if (result == null) throw Error("Vault unavailable");
    return result;
  }
  const get = (key) => local("get", key);
  const commit = (values) => local("commit", values) === "ok";
  const call = (op, ...args) =>
    window.webkit.messageHandlers.deeds.postMessage([op, ...args]);
  const send = (...args) =>
    call(...args).catch(() =>
      toast("Amal bajarilmadi. Sozlamalarni tekshiring."),
    );
  const uid = () => crypto.randomUUID().replaceAll("-", "");
  let revision = 0,
    timer,
    busy = false,
    message = "",
    account = "",
    ready = false;
  let reminders = false,
    sharing = false,
    reports = false,
    drive = false,
    storeID = "";
  const changed = () => {
    clearTimeout(timer);
    if (account) timer = setTimeout(sync, 3500);
  };
  const status = (text) => {
    message = text;
    renderCloud();
  };
  const connected = () => get("owner") === account && account !== "";
  const validFile = (id) => typeof id === "string" && /^[\w-]+$/.test(id);
  const archiveKey = (id) => {
    if (!/^[a-f0-9]{32}$/.test(id)) throw Error();
    return "day:" + id;
  };
  function writeDay(raw, remote = "") {
    const id = uid();
    if (new TextEncoder().encode(raw).length > 1000000) throw Error();
    commit({ [archiveKey(id)]: raw, ["remote:" + id]: remote });
    return id;
  }
  const removeDay = (id) =>
    commit({ [archiveKey(id)]: null, ["remote:" + id]: null });
  async function signIn() {
    if (busy) return;
    busy = true;
    try {
      const mail = await call("authorize");
      const owner = get("owner");
      if (!mail || (account && mail !== account)) throw Error();
      const swap = owner && mail !== owner;
      if (
        !confirm(
          mail +
            "\n\n" +
            (swap
              ? "Oldingi kundalik alohida qoladi. Boshqa profil ochiladi. "
              : "") +
            "Namozlar, kundalik, sozlamalar va joylashuv Google Drive yopiq papkasiga alohida parolsiz uzatilsinmi?",
        )
      )
        return;
      const state = swap ? get("profile:" + mail) : get("state");
      const update = {
        account: mail,
        owner: mail,
        state,
        dirty: state ? "1" : "",
        base: "",
        time: "",
      };
      if (swap) {
        update["profile:" + owner] = get("state");
        update["profile:" + mail] = null;
        await call("sharing", false, "");
        await call("reminders", false);
      }
      await call("link", mail, update);
      revision++;
      account = mail;
      if (swap) {
        location.reload();
        return;
      }
      changed();
      status("Drive ulandi.");
    } catch {
      status(
        "Google ruxsatini tekshiring. Boshqa hisob uchun avval ulanishni uzing.",
      );
    } finally {
      busy = false;
    }
  }
  function disconnect(clear = false) {
    local("disconnect", clear);
    account = "";
    clearTimeout(timer);
    revision++;
    message = "Drive’dagi nusxa saqlanadi.";
    return true;
  }
  async function sync() {
    if (!ready || !account || busy || document.hidden || $("dlg").open) return;
    busy = true;
    const rev = revision,
      mail = account;
    const check = () => {
      if (revision !== rev || account !== mail || !connected()) throw Error();
    };
    const request = async (...args) => {
      check();
      const result = await call("drive", mail, ...args);
      check();
      return result;
    };
    try {
      status("Sinxronlanmoqda…");
      const heads = await request("heads");
      const ids = Object.keys(heads).sort();
      const base = get("base"),
        dirty = !!get("dirty");
      if (!ids.length && base)
        return status("Drive nusxasi topilmadi. Avval zaxira oling.");
      if (!dirty && (ids[0] || "") === base && ids.length <= 1) {
        commit({ time: String(Date.now()) });
        return status(
          ids.length ? "Sinxronlandi." : "Birinchi yozuv kutilmoqda.",
        );
      }
      let choice = dirty ? "local" : ids[0];
      if (ids.length > 1 || (dirty && ids.length && ids[0] !== base)) {
        choice = await call("choose", heads, !!get("state"));
        if (
          !choice ||
          !confirm(
            "Tanlangan nusxa boshqa nusxalarni almashtiradi. Davom etasizmi?",
          )
        )
          return status("Nusxalar farq qiladi.");
        if (
          JSON.stringify(Object.keys(await request("heads")).sort()) !==
          JSON.stringify(ids)
        )
          throw Error();
      }
      if (choice !== "local") {
        if (!ids.includes(choice)) throw Error();
        const payload = await request("download", choice);
        if (![1, 2].includes(payload.schema)) throw Error();
        const state = payload.state,
          added = [];
        let applied = false;
        try {
          // Download missing days before replacing anything. Reuse unchanged offline days.
          for (const [date, ref] of Object.entries(state.archive || {})) {
            const remote = ref.id;
            if (!isoDay.test(date) || !validFile(remote)) throw Error();
            const old = s.archive[date]?.id;
            const cached =
              old &&
              get("remote:" + old) === mail + ":" + remote &&
              get(archiveKey(old));
            const rows = cached
              ? JSON.parse(cached)
              : (await request("download", remote)).journal;
            if (
              !Array.isArray(rows) ||
              rows.length !== ref.count ||
              rows.some(
                (n) =>
                  n.date !== date ||
                  typeof n.text !== "string" ||
                  typeof n.cat !== "string",
              )
            )
              throw Error();
            ref.id = writeDay(JSON.stringify(rows), mail + ":" + remote);
            added.push(ref.id);
          }
          check();
          if (
            document.hidden ||
            $("dlg").open ||
            document.activeElement?.matches("input,textarea,select")
          )
            throw Error();
          const clean = normalize(state);
          commit({
            state: JSON.stringify(clean),
            base: choice,
            dirty: ids.length > 1 ? "1" : "",
            time: String(Date.now()),
          });
          applied = true;
          forgetJournal();
          s = clean;
          daily();
          draw();
          if (ids.length === 1) return status("Drive’dan tiklandi.");
        } finally {
          if (!applied) added.forEach(removeDay);
        }
      }
      check();
      const state = JSON.parse(get("state"));
      for (const ref of Object.values(state.archive || {})) {
        const key = "remote:" + ref.id;
        let remote = get(key);
        if (!remote.startsWith(mail + ":")) {
          const journal = JSON.parse(get(archiveKey(ref.id)));
          const file = await request("day", { journal });
          remote = mail + ":" + file;
          commit({ [key]: remote });
        }
        ref.id = remote.slice(mail.length + 1);
        if (!validFile(ref.id)) throw Error();
      }
      // A concurrent edit must remain dirty, but the uploaded parent is still ours.
      const id = await call(
        "drive",
        mail,
        "publish",
        { schema: 2, state },
        ids,
      );
      if (account !== mail || !connected() || !validFile(id)) throw Error();
      commit({
        base: id,
        dirty: revision === rev ? "" : "1",
        time: String(Date.now()),
      });
      status(revision === rev ? "Sinxronlandi." : "O‘zgarish kutilmoqda.");
    } catch {
      status(
        "Sinxronlash tugamadi. Tahrirni yakunlang, internet va Google ruxsatini tekshiring.",
      );
    } finally {
      busy = false;
    }
  }
  window.DeedsIOS = {
    ios: true,
    driveReady: () => drive,
    read() {
      const config = JSON.parse(local("config"));
      ({ reminders, sharing, reports, drive, storeID } = config);
      account = get("account");
      ready = true;
      changed();
      return get("state");
    },
    store(raw) {
      const ok = commit({ state: raw, dirty: "1" });
      revision++;
      changed();
      return ok;
    },
    archiveWrite: writeDay,
    archiveRead: (id) => get(archiveKey(id)),
    archiveDelete: removeDay,
    clearProfile: () => disconnect(true),
    cloudInfo: () =>
      JSON.stringify({
        email: account,
        message: drive ? message : "Google Drive uchun iOS OAuth sozlanmagan.",
        dirty: !!get("dirty"),
        time: Number(get("time")),
      }),
    signIn,
    signOut: () => disconnect(),
    sync,
    pulse: (end) => send("pulse", end),
    appearance: (dark) => send("appearance", dark),
    locate: () =>
      call("locate")
        .then((coords) => located(...coords))
        .catch(() => located()),
    exportFile: (raw) => send("export", raw, false),
    drive: (raw) => send("export", raw, true),
    importFile: () => send("import"),
    reminders: () => reminders,
    async setReminders(on) {
      reminders = !!(await send("reminders", on));
      scheduleKey = "";
      if (on && !reminders)
        toast("iOS sozlamalarida bildirishnomalarni yoqing.");
      if (!$("dlg").open) draw();
    },
    schedule: (days) => send("schedule", days),
    reportsReady: () => reports,
    sharing: () => sharing,
    async setSharing(on, name) {
      sharing = !!(await send("sharing", on, name));
      if (!$("dlg").open) draw();
    },
    profileName: (name) => {
      if (sharing) send("profile", name);
    },
    admin: async (pin, ticket) =>
      adminResult(
        ticket,
        (await send("admin", pin)) ||
          "Kirish rad etildi yoki serverga ulanib bo‘lmadi.",
      ),
    versionActions: () =>
      (storeID
        ? '<a class="row" href="https://apps.apple.com/app/id' +
          storeID +
          '">App Store’da tekshirish ↗</a>'
        : "<p>Yangilanishlar o‘rnatilgan sinov kanali yoki App Store orqali beriladi.</p>") +
      '<a class="row" href="https://codex-sky.github.io/Type-Chance/privacy.html">Maxfiylik ↗</a>' +
      (reports
        ? B("Administrator kirishi", "adminPanel()", "row")
        : "<small>Admin oynasi uchun versiyani 6 marta bosing. Server sozlanmagan.</small>"),
  };
  window.addEventListener("DOMContentLoaded", () => {
    document.documentElement.classList.add("ios");
    setInterval(sync, 90000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) changed();
    });
  });
})();
