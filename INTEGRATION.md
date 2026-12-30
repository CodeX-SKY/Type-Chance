# Deeds · 1.3.1

## Hozirgi holat

Lokal APK va HTML tayyor. Firebase loyihasi hamda Telegram botiga ulanish o‘chiq. Bot tokeni, PIN va webhook siri faqat serverda bo‘ladi. Ilova qurilmadagi Google Drive sinxronlashidan mustaqil ishlaydi.

### Android

- Sozlamalar → Eslatmalar orqali bomdod va xufton vaqtlari hamda yakshanba 21:00 dagi tahlil eslatmasi yoqiladi. Hammasi Toshkent vaqtida. Android ruxsati va quvvat tejash rejimi yetkazishga ta’sir qilishi mumkin. Eslatma mahalliy hisobga asoslanadi.
- Yangi profilga ikkita odat qo‘shilgan. “Bosib turing” boshqaruv bo‘yicha ko‘rsatma. Eski profilda odatlar va avvalgi kunlardagi nomlar saqlanadi.
- Oxirgi yetti sana uchun qaydlar asosiy holatda turadi. Oldingi qaydlar Android SQLite bazasida Keystore bilan shifrlanadi. Brauzerda shu usul alohida localStorage kalitlari bilan bajariladi, ular shifrlanmagan. Eski kun xulosalari qaydlarga aylanadi. Bir kunlik JSON 1 MB dan katta bo‘lsa, Android arxivlashni bekor qilib asl yozuvlarni saqlab qoladi.
- Drive ulanganida har arxiv kuni alohida JSON sifatida yopiq appDataFolder ichiga yoziladi. Yangi qurilma sana ochilganda arxivni yuklaydi. Avval yuklangan kunlar oflayn ham ochiladi. Parolli eksport barcha kunlarni yig‘adi, shuning uchun yangi qurilmada internet kerak bo‘lishi mumkin. Eski arxiv fayllari Drive’da saqlanib qolishi mumkin. Drive’dagi butun nusxani Google hisobining ilova ma’lumotlari bo‘limidan boshqarish mumkin.
- Yangilashdan oldin parolli zaxira oling. Yangi Drive formati schema 2. 1.3.1 eski schema 1 ni ham o‘qiydi. Eski ilova arxivni tushunmaydi, barcha qurilmalarni yangilang. Qarama-qarshi nusxalardan bittasi tanlanadi.

## Firebase va Telegram’ni keyin ulash

Quyidagi ishlar hozir bajarilmagan. Alohida Firebase loyihasidan foydalaning. Birgalikda ishlatiladigan loyihada mavjud Firestore qoidalarini almashtirmang. Ushbu repodagi qoidalar barcha bevosita mijoz so‘rovlarini yopadi.

1. Firebase Authentication ichida Anonymous kirishni yoqing. Firestore bazasini yarating. Cloud Functions va Scheduler uchun xarajatlar va limitlarni ko‘rib chiqing. Deploy uchun [Firebase Blaze rejasi](https://firebase.google.com/docs/functions/get-started) kerak. [Scheduler](https://firebase.google.com/docs/functions/schedule-functions) ham xarajat keltirishi mumkin.
2. Node 22 va Firebase CLI bilan loyiha ildizida server paketlarini o‘rnating. Firebase CLI’da kerakli loyiha hisobiga kiring. Quyida PROJECT_ID o‘rniga o‘z loyihangiz ID sini qo‘ying. Maxfiy qiymatlarni CLI so‘raganda kiriting, faylga yoki buyruq tarixiga yozmang. [Firebase Secret Manager qo‘llanmasi](https://firebase.google.com/docs/functions/config-env).

```powershell
npm ci --prefix server
node --test server/test.cjs
firebase functions:secrets:set TELEGRAM_BOT_TOKEN --project PROJECT_ID
firebase functions:secrets:set ADMIN_CHAT_ID --project PROJECT_ID
firebase functions:secrets:set TELEGRAM_WEBHOOK_SECRET --project PROJECT_ID
firebase functions:secrets:set ADMIN_PIN --project PROJECT_ID
firebase deploy --only firestore:rules,functions --project PROJECT_ID
```

3. ADMIN_CHAT_ID administratorning bot bilan shaxsiy chatidagi musbat raqam bo‘lishi kerak. ADMIN_PIN uchun 6–12 ta tasodifiy raqam tanlang. TELEGRAM_WEBHOOK_SECRET uchun uzun tasodifiy qiymat tanlang. [Telegram setWebhook](https://core.telegram.org/bots/api#setwebhook) ga serverdan HTTPS POST yuboring. url maydoniga deploy natijasidagi telegram funksiyasi URL manzilini, secret_token maydoniga shu sirni, allowed_updates maydoniga ["message"] qiymatini bering. Bot bilan shaxsiy chatni boshlang.
4. Android uchun faqat Firebase Web API kaliti va reports HTTPS manzili kerak. build.ps1 ishlatadigan lokal `.build/gradle-home/gradle.properties` fayliga quyidagi ikki parametrni qo‘shing. APK ichiga kiradigan bu qiymatlar admin kirishi uchun yetarli emas.

```properties
TYPE_REPORT_URL=https://REGION-PROJECT_ID.cloudfunctions.net/reports
TYPE_FIREBASE_KEY=FIREBASE_WEB_API_KEY
```

5. `./build.ps1` bilan qayta yig‘ing. Sozlamalar → APK versiyasi raqamini ketma-ket 6 marta bosing. Birinchi urinishda server qaytargan o‘z qurilmangiz UID sini oling. Firestore konsolida `admins/UID` hujjatini yaratib, `enabled` maydonini boolean true qiling. Keyingi kirishda PIN ham tekshiriladi. Ketma-ket besh xatodan so‘ng 15 daqiqalik cheklov ishlaydi. Qurilma almashtirilsa avvalgi huquqni o‘chiring.
6. Faollik yuborish sozlamasi faqat konfiguratsiya tayyor bo‘lsa ko‘rinadi. Rozilikdan keyin Firebase anonim UID bo‘yicha `users/UID` va `days/YYYY-MM-DD/usage/UID` yozuvlari yaratiladi. UID apparat identifikatori emas. Qayta o‘rnatish yoki rozilikni bekor qilib qayta yoqish yangi UID yaratishi mumkin. Birinchi sana ushbu imkoniyat mavjud versiyaning ilk ochilishidan hisoblanadi.
7. Ilova old planda bo‘lgan vaqt yig‘iladi. Jami vaqt serverga har 5 daqiqa va oynadan chiqishda uzatiladi. Oflayn natijalar keyingi ochilishda qayta yuboriladi. Google nomi mavjud bo‘lmasa mahalliy profil nomi ishlatiladi. Ma’lumotlar mijozdan keladi, ular shaxsni tasdiqlash uchun yaroqsiz. Rozilikni bekor qilish yangi yuborishlarni to‘xtatadi. Avval yuborilgan ma’lumotlarni o‘chirish so‘rovida tegishli Firestore hujjatlari va Telegram xabarlarini ham tekshiring.
8. Botga yangi profil va Drive ulanishi haqida xabar keladi. /stats bugungi faol profillar va o‘rtacha vaqtni beradi. /users umumiy ro‘yxat va bugungi vaqtni beradi. Kunlik hisobot 22:00 da yuboriladi. Hisobot va admin oynasi barcha profillarni o‘qiydi. Katta auditoriyaga chiqishdan oldin sahifalash, xarajat cheklovlari, so‘rovlar tezligini cheklash va ma’lumotlarni saqlash muddatini belgilang.

## Tekshiruv

`python pack.py`, `node test.cjs`, `node beta-test.cjs`, `node cloud-test.cjs`, `node feature-test.cjs`, `node release-test.cjs`, `node --test server/test.cjs`. Gradle keshi mavjud bo‘lsa `./build.ps1 -Offline` Android birlik sinovlarini bajaradi va APK’ni imzolaydi.

Haqiqiy qurilmada bildirishnomalar, qayta yuklash, ruxsatni rad etish, Google hisobini almashtirish, ikki qurilmada bitta arxiv kunini ochish, parolli eksport va tiklashni tekshiring. Sinov Firebase loyihasida noto‘g‘ri PIN, boshqa chat, takroriy faollik, bot xabarlari va rozilikni bekor qilishni tekshiring.
