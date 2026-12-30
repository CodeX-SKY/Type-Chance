function cloudCard() {
  if (!native?.cloudInfo) return "";
  const c = JSON.parse(native.cloudInfo());
  return `<section id="cloud"><h2>Google Drive</h2>
 ${
   c.email
     ? `<div class="row"><b style="overflow-wrap:anywhere">${esc(c.email)}</b>${I("shield-check")}</div>
 ${c.dirty ? "<p>Yuklash kutilmoqda</p>" : ""}
 <p role="status">${esc(c.message)}</p>
 ${c.time ? `<p>Oxirgi tekshiruv · ${esc(new Date(c.time).toLocaleString("uz-UZ"))}</p>` : ""}
 ${B("Hozir sinxronlash", "native.sync()", "stretch primary")}
 ${B("Google ruxsatini yangilash", "native.signIn()", "row")}
 ${B("Hisobni uzish", "disconnectCloud()", "row danger")}`
     : `<p>Avtomatik zaxira va tiklash</p>
 ${native.driveReady?.() === false ? "" : B("Google orqali kirish", "native.signIn()", "primary stretch")}
 <p role="status">${esc(c.message)}</p>`
 }
 </section>`;
}
function renderCloud() {
  if ($("cloud")) $("cloud").outerHTML = cloudCard();
}
function disconnectCloud() {
  if (
    confirm(
      "Sinxronlash to‘xtasinmi? Yuklanmagan arxiv uchun hisobga qayta kirish kerak. Boshqa hisobga kirsangiz, uning alohida kundaligi ochiladi.",
    )
  ) {
    native.signOut();
    renderCloud();
  }
}
function receiveCloud(raw, id, rev, mail, resolve) {
  if (
    $("dlg").open ||
    $("note")?.value ||
    document.activeElement?.matches("input,textarea,select")
  ) {
    toast("Tahrirdan so‘ng Drive qayta tekshiriladi.");
    return false;
  }
  let applied = false;
  try {
    const clean = normalize(JSON.parse(raw));
    if (!native.applyCloud(JSON.stringify(clean), id, rev, mail, resolve)) {
      toast("Ma’lumot o‘zgardi. Qayta sinxronlang.");
      return false;
    }
    applied = true;
    forgetJournal();
    s = clean;
    daily();
    draw();
    toast("Drive’dan tiklandi");
    return true;
  } catch {
    if (applied) {
      toast("Drive saqlandi. Ilovani qayta oching.");
      return true;
    }
    toast("Drive nusxasi o‘qilmadi. Mahalliy yozuvlar saqlandi.");
    return false;
  }
}
