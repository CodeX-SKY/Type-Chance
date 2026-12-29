function cloudCard() {
  if (!native?.cloudInfo) return "";
  const c = JSON.parse(native.cloudInfo());
  return `<section id="cloud"><h2>Google Drive</h2>
 ${
   c.email
     ? `<div class="row"><b style="overflow-wrap:anywhere">${esc(c.email)}</b>${I("shield-check")}</div>
 <p>Avtomatik sinxronlash yoqilgan. ${c.dirty ? "Yuborilmagan o‘zgarishlar bor." : ""}</p>
 <p role="status">${esc(c.message)}</p>
 ${c.time ? `<p>Oxirgi tekshiruv · ${esc(new Date(c.time).toLocaleString("uz-UZ"))}</p>` : ""}
 ${B("Hozir sinxronlash", "native.sync()", "stretch primary")}
 ${B("Google ruxsatini yangilash", "native.signIn()", "row")}
 ${B("Hisobni uzish", "disconnectCloud()", "row danger")}`
     : `<p>Yozuvlar, zikrlar, namozlar, qazo, sozlamalar va saqlangan joylashuv avtomatik sinxronlanadi. Yangi telefonda shu hisob bilan kirsangiz, ma’lumotlar tiklanadi.</p>
 <p>Drive’dagi ilova papkasiga faqat siz ruxsat berganda ulanadi. Alohida zaxira paroli talab qilinmaydi.</p>
 ${B("Google orqali kirish", "native.signIn()", "primary stretch")}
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
      "Sinxronlash to‘xtasinmi? Kundalik telefonda ochiq qoladi. Boshqa hisobga kirsangiz, uning alohida kundaligi ochiladi.",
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
    return;
  }
  try {
    const clean = normalize(JSON.parse(raw));
    if (!native.applyCloud(JSON.stringify(clean), id, rev, mail, resolve))
      return toast("Ma’lumot o‘zgardi. Qayta sinxronlang.");
    s = clean;
    daily();
    draw();
    toast("Drive’dan tiklandi");
  } catch {
    toast("Drive nusxasi o‘qilmadi. Mahalliy yozuvlar saqlandi.");
  }
}
