# Type: 机会 · 1.2.1-beta.3

**Type: 机会** — kundalik reja, namoz vaqtlari, qazo, tasbeh, zikr va shaxsiy tahlil uchun Android ilova. Asosiy funksiyalar oflayn ishlaydi. Google Drive orqali hisoblararo sinxronlash ixtiyoriy va internet talab qiladi.

[Loyiha sayti](https://codex-sky.github.io/Type-Chance/) · [Maxfiylik siyosati](https://codex-sky.github.io/Type-Chance/privacy.html) · [Foydalanish shartlari](https://codex-sky.github.io/Type-Chance/terms.html) · [Dasturchi](https://github.com/CodeX-SKY) · [Yordam: @abu4x](https://t.me/abu4x)

## Hozirgi holat

- Paket: `uz.codexsky.typechance`, Android 8+, `versionCode 4`.
- Beta APK lokal yig‘ilgan, ammo ommaviy GitHub Release hali chiqarilmagan. Haqiqiy qurilmada Google kirish, Drive sinxronlash va tiklashni yakuniy tekshirish kerak.
- Google OAuth **Production** holatida va kod har bir Google hisobini qo‘llaydi. GitHub Pages sayti Search Console’da tasdiqlangan. Google branding verifikatsiyasi hali tugamagan; Google sayt egaligi tasdiqlangach 24 soat kutib qayta tekshirishni ko‘rsatdi. Haqiqiy hisob bilan Drive kirish va tiklashni alohida sinash kerak.
- `docs/` ichidagi GitHub Pages sahifalari o‘zbek, rus va ingliz tillarini brauzer tiliga qarab tanlaydi; foydalanuvchi tilni qo‘lda o‘zgartira oladi.

## Manba va yig‘ish

`src/` ilova interfeysi, `android/` WebView va Google Drive ko‘prigi, `vendor/` oflayn kutubxonalar va shriftlar, `docs/` loyiha sahifasi. `python pack.py` bitta oflayn `type_chance.html` yaratadi. Android uchun JDK 17, Gradle 8.11.1, Android SDK 35 va Build Tools 35 kerak. `./gradlew testReleaseUnitTest` Android birlik sinovlarini bajaradi; `node test.cjs`, `node beta-test.cjs`, `node cloud-test.cjs` brauzer sinovlari. Imzolash kaliti repozitoriyga kiritilmagan.

## Maxfiylik va cheklovlar

Mahalliy Android nusxasi Keystore bilan shifrlanadi. Google Drive App Data nusxasi Google hisob himoyasiga tayanadi, alohida uchdan uchgacha shifrlash yo‘q. Brauzer HTML versiyasi `localStorage` ishlatadi. Namoz vaqtlari hisoblangan taxminiy qiymatlar; rasmiy mahalliy taqvim bilan tekshiring. API kalitlari, signing kaliti va foydalanuvchi yozuvlari bu repozitoriyda saqlanmaydi.

## Uchinchi tomon komponentlari

Adhan, Lucide Icons, Manrope va Noto Naskh Arabic mahalliy nusxalari `vendor/` ichida, tegishli litsenziya matnlari yonida. © 2026 CodeX-SKY. Repozitoriy kodi uchun alohida ochiq kod litsenziyasi berilmagan.

Android 8+ va zamonaviy Android System WebView uchun mahalliy sinov APK. Nashr qilinmagan. APK Google Drive bilan sinxronlash uchun internet ruxsatiga ega. WebView tarmoqdan sahifa yuklamaydi. Telegram va GitHub tashqi ilovada ochiladi.

## Beta 2 · Google Drive

Paket uz.codexsky.typechance, versiya kodi 3. Avvalgi ilovani o‘chirmay yangilang. Birinchi ulanishdan avval qo‘lda parolli zaxira oling.

1. Google Cloud’da Google Drive API yoqilgan, Android OAuth mijozi ushbu paket va DB:58:A6:6F:59:30:2C:9D:E3:48:02:A4:37:7E:0F:2B:74:94:2D:06 sertifikatiga bog‘langan bo‘lishi kerak. Beta uchun Google Auth Platform → Audience → Test users ichiga sinov hisoblarini qo‘shing. Ruxsat https://www.googleapis.com/auth/drive.appdata bilan cheklangan. Maxfiy mijoz kaliti APK ichida kerak emas.
2. Avatar → Google orqali kirish. Google hisobini tanlang, ruxsat bering va sinxronlashni yoqing. Hisob bilan bog‘langan barcha telefonlar namoz, qazo, zikrlar, odatlar, uyqu, kundalik, profil, saqlangan joylashuv va sozlamalarni oladi. Mahalliy ma’lumotlar Keystore bilan shifrlanadi. Drive nusxasi hisob himoyasiga tayanadi, alohida parol yoki uchdan uchgacha shifrlash yo‘q.
3. Birinchi telefonda “Sinxronlandi” chiqishini kuting. Ikkinchi telefonda ayni ilovani ochib, o‘sha Google hisobi bilan kiring. Bo‘sh o‘rnatmada tiklash avtomatik. Telefonda boshqa yozuvlar bo‘lsa, ikkala nusxadan birini tanlang. Ziddiyatli nusxalar birlashtirilmaydi.
4. Saqlashdan 3,5 soniya o‘tib, qayta ochishda va faol oynada har 90 soniyada sinxronlash tekshiriladi. Oflayn yozuvlar qurilmada turadi. Android fon ishlarini kechiktirishi mumkin. Muammo bo‘lsa Hozir sinxronlash yoki Google ruxsatini yangilash tugmasidan foydalaning.
5. Hisobni uzish telefon yoki Drive nusxasini o‘chirmaydi. Boshqa hisobga ulashdan avval mahalliy yozuvlarni tekshiring. Avvalgi parolli eksport fayllarini qo‘lda tiklash kerak.
6. Yig‘ish uchun JDK 17, Gradle 8.11.1, Android SDK 35, Build Tools 35.0.0 va Python kerak. build.ps1 original imzodan foydalanadi. Android testlari testReleaseUnitTest orqali, brauzer tekshiruvlari node test.cjs, node beta-test.cjs va node cloud-test.cjs orqali bajariladi. Sinovlarda Google hisobi va Drive javoblari taqlid qilinadi.

## Beta 1 yangiliklari

- 1.0.0 o‘rnatilgan bo‘lsa avval parolli zaxira oling. Ilovani o‘chirmasdan yangi APK’ni oching. Paket va imzo avvalgidek, versiya kodi 2.
- Tahlilda sanani tanlang yoki ustunni bosing. Har bir bosish zikr turi va UTC+5 sanasi bo‘yicha sanaladi. Oldingi versiyadan faqat saqlangan davralar va joriy hisob ko‘chadi. Qazo sahifasidagi minus tugmasi bugungi o‘qilgan qazolarni ko‘paytiradi. Xato bosilsa “Bittasini qaytarish”ni tanlang.
- Avatar → Zaxira va maxfiylik → Google Drive’ga yuklash. Zaxira parolini ikki marta kiriting. Drive ilovasida Google hisobini va papkani tanlab, saqlashni tasdiqlang. Yuklash yakunlanganini Drive’da tekshiring. Bu qo‘lda eksport usuli. Shifrlangan vaqtinchalik fayl 24 soatgacha ulashish uchun ochiq turadi. Muddati tugagan fayllar keyingi ishga tushirish yoki eksportda tozalanadi.
- Sinovlar Chrome’da oflayn, Android ko‘prigini taqlid qilish orqali o‘tdi. preview papkasidagi misollar sinov raqamlari bilan olingan. Android telefoni, Google hisobi va Drive serveri bilan yakuniy sinov hali bajarilmagan.

## Ko‘chirish va zaxira

1. Eski HTML faylini ochgan brauzeringizda shu manzildagi type_chance.html ni oching. Avvalgi xotira topilsa avtomatik ko‘chadi. Eski gemini kaliti yangi holatga olinmaydi. Eski JSON zaxiralarida kalit bo‘lishi mumkin.
2. Avatar orqali sozlamalarni oching. Zaxira olish tugmasini bosib kuchli alohida parol kiriting. Parolsiz shifrlangan faylni tiklab bo‘lmaydi.
3. Android’da Fayldan tiklash tugmasi bilan shu JSON faylni tanlang. Tiklash joriy yozuvlarni almashtiradi. APK o‘chirilsa uning lokal kaliti va yozuvlari ham yo‘qoladi.
4. Android fayl tanlagichida Drive mavjud bo‘lsa, eksportda uni tanlang. Aks holda faylni avval telefonga saqlab, so‘ng Drive’ga yuklang. Sinxronlash uchun internet kerak.

APK lokal holatni Android Keystore kaliti bilan AES-GCM orqali saqlaydi. Brauzer localStorage shifrlanmagan. Ikkala formatdagi eksport AES-256-GCM va PBKDF2-SHA256 (600 000 takror) bilan himoyalanadi. Ochiq telefonda ilovaga kirish uchun qo‘shimcha PIN yo‘q.

## Namoz vaqti

O‘zbekiston, UTC+5. Standart shahar Toshkent. GPS tugmasi bir martalik so‘rov beradi. Koordinatalar ikki kasrgacha yaxlitlanadi va zaxiraga kiradi. Shahar tanlansa o‘chadi. Adhan 4.4.6 Karachi, 18°/18°, hanafiy asr. Hisob taxminiy. Rasmiy taqvimni https://t.me/fatvouz_taqvim_bot orqali solishtiring. GlobalQuran kaliti ishlatilmaydi. Keyinchalik maxfiy API kerak bo‘lsa, uni faqat server muhitida saqlang.

## Dasturchi uchun

- src/app.js, src/zikr.js, src/history.js, src/style.css, src/finish.css va src/scene.svg asosiy manbalar. vendor ichida Adhan, Lucide, Manrope va Noto Naskh Arabic hamda litsenziyalari bor. python pack.py bitta mustaqil type_chance.html yaratadi.
- JDK 17, Python 3, Windows Android build-tools_r35_windows.zip va platform-35_r02.zip kerak. Arxivlar .build ichiga ochilgan. .build/android-15/aapt.exe hamda .build/android-35/android.jar mavjudligini tekshiring. PowerShell orqali .\build.ps1 ishga tushiriladi.
- node test.cjs va node beta-test.cjs uchun Chrome va npm install --prefix .build playwright-core kerak. Android ko‘prigi brauzer testida taqlid qilinadi. Haqiqiy qurilmada joylashuv, fayl tanlash, qayta ochish, parol va yangilashni alohida sinang.
- signing ichidagi type.jks va password.txt maxfiy. Ularni GitHub yoki tarqatiladigan arxivga qo‘shmang. Alohida himoyalangan zaxira saqlang. Kalit yo‘qolsa avvalgi o‘rnatma ustiga yangilab bo‘lmaydi.
- GitHub repozitoriyi `CodeX-SKY/Type-Chance` manzilda. Yangi APK tarqatishdan oldin manifest versionCode ni oshiring, versionName, interfeys matni va build.ps1 dagi fayl nomini moslang. Shu imzo bilan yig‘ing. APK’ni GitHub Releases orqali tarqating. Ilova tanlangan APK paketini, imzosini va versiya kodini solishtiradi. O‘rnatish Android Fayllar ilovasidan bajariladi.

