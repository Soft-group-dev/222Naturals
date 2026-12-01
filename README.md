# 222Naturals foydalanuvchi va administrator qo‘llanmasi

222Naturals jismoniy mahsulotlar, raqamli mahsulotlar va xizmatlar savdosi uchun marketpleys. Qo‘llanma saytni ishga tushirish, xarid qilish, sotuvchi profilini yuritish, arizalarni ko‘rib chiqish va sayt sozlamalarini boshqarish tartibini tushuntiradi.

## Mundarija

- [Mahalliy ishga tushirish](#mahalliy-ishga-tushirish)
- [Rollar va kirish](#rollar-va-kirish)
- [Xaridor](#xaridor)
- [Sotuvchi](#sotuvchi)
- [Admin](#admin)
- [Super Admin](#super-admin)
- [Production muhitiga o‘rnatish](#production-muhitiga-ornatish)
- [Tekshirish va nosozliklarni aniqlash](#tekshirish-va-nosozliklarni-aniqlash)

## Mahalliy ishga tushirish

Loyiha uchun PHP **8.4.1 yoki yangiroq 8.x**, Composer 2, Node.js **24.11 yoki yangiroq 24.x** va ma’lumotlar bazasiga mos PDO drayveri kerak. MySQL yoki MariaDB uchun `pdo_mysql`, SQLite uchun `pdo_sqlite` kerak.

```powershell
php -v
composer --version
node -v
```

Ushbu ish muhitida PowerShell’dagi PHP 8.5.5 va XAMPP Apache yuklaydigan PHP 8.2.12 alohida o‘rnatilgan. XAMPP orqali MySQL xizmatini ishlatib, saytni talabga mos PHP bilan `php artisan serve` orqali ochish mumkin.

1. PowerShell’da loyiha papkasini oching. Yangi o‘rnatishda `.env.example` asosida `.env` yarating.

    ```powershell
    if (-not (Test-Path .env)) { Copy-Item .env.example .env }
    composer install
    ```

2. `.env` faylidagi `APP_KEY` bo‘sh bo‘lsa, bir marta `php artisan key:generate` buyrug‘ini ishlating. Mavjud o‘rnatishda kalitni saqlang.
3. Bazani tanlang. Yangi SQLite muhitida `DB_CONNECTION=sqlite` ishlating va baza faylini yarating. MySQL yoki MariaDB uchun avval bo‘sh baza yarating, so‘ng `.env` ichida `DB_CONNECTION=mysql`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME` va `DB_PASSWORD` qiymatlarini moslang. Mavjud loyiha bazasini ishlatishda uning joriy ulanish sozlamalarini saqlang.

    ```powershell
    if (-not (Test-Path database/database.sqlite)) { New-Item -ItemType File database/database.sqlite | Out-Null }
    ```

4. Migratsiyalarni qo‘llang, rollarni yarating va frontendni yig‘ing.

    ```powershell
    php artisan migrate
    php artisan db:seed --class=MarketplaceRbacSeeder
    npm ci
    npm run build
    php artisan serve --host=127.0.0.1 --port=8000
    ```

5. Brauzerda `http://127.0.0.1:8000` ni oching. `.env` faylidagi `APP_URL` ni ham shu manzilga moslang. Kod o‘zgarishlarini darhol ko‘rish uchun ikkinchi terminalda `npm run dev` buyrug‘ini ishlating.

## Rollar va kirish

`/register` orqali ro‘yxatdan o‘ting. Keyingi kirishlar uchun `/login` sahifasidan foydalaning. Rol tayinlanmagan akkaunt **oddiy foydalanuvchi** sifatida do‘kondan foydalanadi. Boshqaruv rollari uchta.

- **Super Admin** barcha tizim ruxsatlariga ega. Sayt sozlamalari, akkauntlar, rollar, to‘lovlar, analitika va komissiyalarni boshqaradi.
- **Admin** sotuvchilar hujjatlari va mahsulotlarni tekshiradi, nizolarni ko‘rib chiqadi.
- **Sotuvchi** o‘z do‘koni, mahsulotlari, SKU variantlari, narxlari va kelgan buyurtmalarini boshqaradi.

Birinchi Super Adminni yaratish uchun haqiqiy akkauntni ro‘yxatdan o‘tkazing va uning e-pochtasini quyidagi buyruqqa kiriting.

```sh
php artisan marketplace:grant-role admin@example.com super_admin
```

Super Admin keyingi tayinlovlarni **Foydalanuvchilar va rollar** orqali bajaradi. Terminaldan tayinlashda `super_admin`, `admin` yoki `supplier` kodlaridan foydalaniladi. Panelda barcha rol belgilari olib tashlansa, akkaunt oddiy foydalanuvchi maqomiga qaytadi. Tizim kamida bitta faol Super Adminni saqlashni talab qiladi.

## Xaridor

### Qidiruv va baholar

1. Sayt tepasidagi qidiruv maydoniga mahsulot yoki sotuvchi nomini yozing. Telefonda qidiruv belgisi maydonni ochadi.
2. Enter tugmasini yoki **Qidirish** belgisini bosing. `/search` sahifasida qidiruv so‘zi, topilgan natijalar soni va mahsulotlar chiqadi.
3. Natijalarni tur, kategoriya va UZS narx oralig‘i bo‘yicha filtrlash uchun **Filtrlarni qo‘llash** tugmasini bosing. **Filtrlarni tozalash** qidiruv so‘zini saqlab, tanlangan filtrlarni olib tashlaydi. Qidiruv va filtrlar sahifa havolasida saqlanadi.
4. **Baholar va izohlar** bo‘limida baholarni ko‘ring. Baho qoldirish uchun tizimga kiring, 1–5 yulduzni tanlang, izoh yozing va **Bahoni saqlash** tugmasini bosing.

### Savat va buyurtma

1. Tasdiqlangan sotuvchi mahsuloti kartasida **Variant** va **Miqdor**ni tanlang, so‘ng **Savatga qo‘shish** tugmasini bosing. Haqiqiy buyurtma katalogdagi SKU varianti asosida yaratiladi.
2. `/cart` sahifasida miqdor va tanlangan mahsulotlarni tekshiring. Har bir buyurtmani bitta valyutada rasmiylashtiring.
3. `/checkout` sahifasida qabul qiluvchi ismi, telefon va e-pochtasini kiriting. Jismoniy mahsulotda kuryer uchun manzil kiriting yoki sozlangan bo‘lsa olib ketishni tanlang. Faqat raqamli mahsulot yoki xizmat olinsa, elektron yetkazish qo‘llanadi.
4. Faol to‘lov usullaridan birini tanlang. Summani tekshirib buyurtmani tasdiqlang.
5. **Rasmiylashtirish raqami** va `/checkout?receipt=...` havolasini saqlang. Shu akkaunt bilan kirib buyurtma tafsilotlarini qayta oching. To‘lov jarayonida **Holatni yangilash** tugmasidan foydalaning.

Mahsulot kartasida **Namuna** ko‘rsatilsa, uni tanlang, **Narxni hisoblash** tugmasini bosing va so‘ralgan aloqa ma’lumotlarini kiriting. **Buyurtma yaratish** tugmasi alohida namuna buyurtmasini ochadi. Chiqqan buyurtma raqamini saqlang.

### To‘lov

- **Hisob bo‘yicha** to‘lovda rasmiylashtirish raqamini sotuvchiga yuboring va rekvizitlarni oling.
- **Bank o‘tkazmasi** UZS buyurtmalarida tanlanadi. Rekvizitlar buyurtma sahifasida chiqadi. To‘lov izohiga rasmiylashtirish raqamini yozing.
- **Payme yoki CLICK** tanlanganda operator yuborgan provayder havolasi buyurtma sahifasida paydo bo‘ladi. To‘lov tasdiqlangach sahifadagi holat yangilanadi.

### Buyurtma tarixi va narx so‘rovi

Oddiy akkaunt xaridni do‘kon, savat va rasmiylashtirish sahifalari orqali bajaradi. Xaridorning buyurtmalar ro‘yxati, yetkazilganini tasdiqlash, nizo ochish va RFQ yaratish amallari avtorizatsiyalangan API orqali mavjud. Tegishli yo‘llar quyidagicha.

- `GET /api/marketplace/orders` xaridorning buyurtmalari.
- `PUT /api/marketplace/orders/{order}/release` yetkazilgan buyurtmani qabul qilish.
- `POST /api/marketplace/orders/{order}/disputes` faol eskroudagi buyurtma bo‘yicha nizo yuborish.
- `GET /api/marketplace/rfqs` va `POST /api/marketplace/rfqs` narx so‘rovlarini ko‘rish va yaratish.
- `GET /api/marketplace/rfqs/{rfq}/quotations` takliflarni ko‘rish va `PUT /api/marketplace/rfqs/{rfq}/quotations/{quotation}/accept` taklifni qabul qilish. Qabul qilingan taklif asosida buyurtma yaratiladi.

## Sotuvchi

### Profil va hujjatlar

1. **Sotuvchi** roli tayinlangach, `/dashboard` orqali kabinetga kiring.
2. **Sotuvchi profili** bo‘limida kompaniya nomini yozing va **Profilni yaratish** tugmasini bosing.
3. Litsenziya raqami, zavod manzili va korxonani tekshirish hujjatlarini yuboring. Besh tagacha PDF, PNG, JPG, JPEG yoki WebP fayl jo‘natish mumkin. Har bir faylning chegarasi 5 MB.
4. Profil holatini kuzating. Rad etish sababi ko‘rsatilsa, ma’lumotlarni to‘g‘rilab hujjatlarni qayta yuboring. Tasdiqdan so‘ng profil tekshirilgan deb belgilanadi.

### Mahsulotlar va narxlar

1. Kabinet yon menyusida do‘konni tanlang va **Mahsulotlar** bo‘limini oching. Nom, tur, kategoriya kodi, tavsif, SKU, narx, valyuta va zaxirani kiriting.
2. Kategoriya kodi uchun kichik lotin harflari, raqam, `-` yoki `_` ishlating. Masalan, `care` yoki `essential_oils`. SKU har bir variantni aniqlaydigan noyob kod. Valyuta kodiga `UZS` yoki `USD` misol bo‘ladi.
3. Mahsulotni yuboring va moderatsiya holatini kuzating. Mahsulot tasdiqlangan, faol, sotuvchi akkaunti faol va kamida bitta SKU zaxirada bo‘lsa, u katalogda ko‘rinadi. Mahsulot ma’lumotlari tahrirlangach, u qayta moderatsiyaga tushadi.
4. Qo‘shimcha variant uchun **SKU qo‘shish** bandini oching. **Ulgurji narxlar** bo‘limida miqdor oralig‘i va birlik narxini belgilang. Miqdor oraliqlari kesishmasligi kerak. Yuqori chegarasi bo‘sh qoldirilgan pog‘ona o‘zining eng kam miqdoridan boshlab amal qiladi.

### Buyurtmalar va RFQ

- **Kelgan buyurtmalar** bo‘limida buyurtma raqami, summasi va holatini ko‘ring. To‘lov eskrouda qayd etilgach, holatni jarayonga qarab **Ishlab chiqarishda**, **Jo‘natilgan** yoki **Yetkazilgan** qilib yangilang.
- Muammoli buyurtmada **Nizo ochish** orqali sabab va dalillarni yuboring. Nizo ochish tegishli davom etayotgan buyurtmalar uchun mavjud.
- **Ichki balans** bo‘limida yakunlangan hisob-kitoblar valyutalar bo‘yicha aks etadi.
- **Ochiq RFQlar** bo‘limida xaridorning amaldagi narx so‘rovini tanlang. Birlik narxi, yetkazish muddati va izohni kiriting. Har bir so‘rovga do‘kon nomidan bitta taklif yuboriladi.

## Admin

Admin `/admin` sahifasini ochib yon menyudan arizalar bilan ishlaydi.

1. **Sotuvchini tekshirish** bo‘limida kompaniya ma’lumotlari, litsenziya raqami, manzil va biriktirilgan hujjatlarni ko‘ring. Tasdiqlang yoki sababini yozib rad eting.
2. **Mahsulot moderatsiyasi** bo‘limida katalogga yuborilgan mahsulotni oching. Ma’lumotlari to‘g‘ri bo‘lsa tasdiqlang. Rad etishda sotuvchi tuzatishi kerak bo‘lgan joyni yozing.
3. **Nizolar** bo‘limida buyurtma raqami, murojaat sababi va dalillarni tekshiring. **Ko‘rib chiqishni boshlash** tugmasini bosing. Qaror asosini yozing va yakunni belgilang. Xaridorga mablag‘ qaytarilganda tegishli to‘lov xizmatida tasdiqlangan qaytarim identifikatori kiritiladi.

## Super Admin

### Sayt sozlamalari

1. Super Admin akkaunti bilan kiring. Yon menyudan **Sayt sozlamalari**ni yoki `/admin?section=site-settings` manzilini oching.
2. **Sayt nomi** va **Sayt tavsifi**ni kiriting. Sayt nomi do‘kon sarlavhasi, bosh sahifaning brauzer yorlig‘i va panelda ishlatiladi. Tavsif saytning pastki qismida ko‘rinadi.
3. Aloqa telefoni, e-pochta va ish vaqtini yozing. Telefon va e-pochta saytda qo‘ng‘iroq qilish yoki xat yozish havolasi sifatida chiqadi.
4. Telegram, Instagram va YouTube uchun to‘liq `https://` havolalarni kiriting. Maydonni bo‘sh qoldirib, tegishli tarmoq havolasini saytda yashirishingiz mumkin. Tavsif, telefon, e-pochta va ish vaqti ham ixtiyoriy.
5. **Sozlamalarni saqlash** tugmasini bosing. Bosh sahifani yangilab nom, aloqa ma’lumotlari va havolalarni tekshiring.

Saytdagi aloqa e-pochtasi tashrif buyuruvchilarga ko‘rsatiladi. Parolni tiklash xatlari uchun pochta serveri alohida `MAIL_*` muhit sozlamalari orqali boshqariladi.

### Akkauntlar, to‘lovlar va hisobotlar

- **Foydalanuvchilar va rollar**. Ism yoki e-pochta bo‘yicha akkauntni toping, **Rollarni tahrirlash** tugmasini bosing va o‘zgarishlarni saqlang. Shu bo‘limda akkauntni bloklash yoki blokdan chiqarish mumkin.
- **Eskrou to‘lovlari**. Kutayotgan buyurtmani oching. Payme yoki CLICK tanlanganida rasmiy to‘lov havolasini kiriting. Tushum tekshirilgach, provayderdagi to‘lov raqami, summa va valyutani buyurtma bilan solishtirib tasdiqlang. Tizim to‘lovni ichki eskrouga qayd qiladi. Yakuniy hisob-kitob va qaytarim holatini admin yozuvlarida kuzating.
- **Komissiyalar**. Global, kategoriya yoki sotuvchi stavkasini foizda saqlang. Masalan, `5` qiymati 5% stavka beradi. Ustuvorlik tartibi sotuvchi, kategoriya, keyin global stavka. Maxsus qoida topilmasa, `MARKETPLACE_COMMISSION_BASIS_POINTS` ishlatiladi. Bu muhit o‘zgaruvchisidagi `500` qiymati 5% ga teng.
- **Analitika**. Hisobot davri va valyutani tanlang. Umumiy analitika savdo, komissiya va buyurtmalarni ko‘rsatadi. Vaqt analitikasi tashriflar va xaridlarni, kategoriya analitikasi mahsulot va toifalar natijalarini ko‘rsatadi.

## Production muhitiga o‘rnatish

1. HTTPS domenini loyihadagi `public/` papkasiga yo‘naltiring. PHP jarayoniga `storage/` va `bootstrap/cache/` papkalariga yozish huquqini bering. Relizlar orasida baza va `storage/app/private/` papkasini saqlang. U yerda sotuvchi tekshiruvi va nizolarga biriktirilgan hujjatlar bo‘lishi mumkin.
2. Birinchi deployda serverda `.env.example` asosida `.env` yarating. `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://shop.example.com`, `SESSION_SECURE_COOKIE=true` va baza sozlamalarini kiriting. Domen namunasini o‘zingizning domeningizga almashtiring. SMTP ishlatilsa, `MAIL_MAILER=smtp`, provayder bergan server, port, akkaunt ma’lumotlari va `MAIL_FROM_ADDRESS` ni belgilang. Buyruqlarni loyiha papkasida bajaring.

    ```sh
    composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction
    composer check-platform-reqs --no-dev
    ```

3. Birinchi o‘rnatishda `APP_KEY` bo‘sh bo‘lsa, `php artisan key:generate --force` buyrug‘ini ishlating. Keyingi relizlarda avvalgi kalitni saqlang. Frontendni yig‘ing. Build alohida muhitda yig‘ilsa, `public/build/` papkasini manifesti bilan joylashtiring.

    ```sh
    npm ci
    npm run build
    ```

4. Mavjud bazaning zaxira nusxasini oling. Baza yoki muhit sozlamalari o‘zgargan va konfiguratsiya keshlangan bo‘lsa, migratsiyadan oldin `php artisan config:clear` buyrug‘ini bajaring. So‘ng migratsiya, rollar va keshni yangilang.

    ```sh
    php artisan migrate --force
    php artisan db:seed --class=MarketplaceRbacSeeder --force
    php artisan optimize
    ```

5. Birinchi Super Admin rolini tayinlang. Sayt sozlamalarini kiriting, do‘kon profilini va kamida bitta zaxiradagi mahsulotni tasdiqlang. Navbat ishchisi ishlatilsa, relizdan keyin `php artisan queue:restart` buyrug‘ini bajaring.

Veb-server konfiguratsiyasiga oid misollar Laravel’ning rasmiy qo‘llanmasida berilgan. [Laravel production qo‘llanmasi](https://laravel.com/framework/docs/deployment)

### To‘lov va olib ketish sozlamalari

- `MARKETPLACE_CHECKOUT_BANK_DETAILS` qiymati kiritilganda UZS buyurtmalari uchun **Bank o‘tkazmasi** usuli yoqiladi va rekvizitlar xaridorga chiqadi.
- `MARKETPLACE_CHECKOUT_PICKUP_ADDRESS` qiymati kiritilganda jismoniy mahsulot uchun **Olib ketish** chiqadi. Manzil 255 belgigacha bo‘lishi mumkin.
- `MARKETPLACE_CHECKOUT_PAYME_ENABLED=true` va `MARKETPLACE_CHECKOUT_CLICK_ENABLED=true` mos provayderni UZS buyurtmalari uchun yoqadi. Bu usullar dastlab o‘chirilgan. Operator to‘lov havolasini yuboradi va tushumni panelda tasdiqlaydi.

Serverdagi qiymatlarni yangilagach, keshlangan konfiguratsiyani `php artisan config:cache` bilan yangilang.

## Tekshirish va nosozliklarni aniqlash

Relizdan keyin `/up`, bosh sahifa, `/search`, kirish va parolni tiklashni ochib ko‘ring. Oddiy akkaunt bilan tasdiqlangan SKU’ni savatga qo‘shib buyurtma yarating. Sotuvchi akkauntida buyurtma paydo bo‘lishini, Admin akkauntida moderatsiya bo‘limlarini, Super Admin akkauntida sayt sozlamalari va to‘lovlarni tekshiring.

### Test buyruqlari

Quyidagi buyruqlarni mahalliy test muhiti yoki CI’da ishlating. `composer setup` dastur kalitini qayta yaratadi va migratsiyalarni qo‘llaydi. Uni yangi, alohida CI muhitida ishlating.

```sh
composer ci:check
composer audit --locked
npm audit --audit-level=high
```

### Ko‘p uchraydigan holatlar

- **Apache yoki CLI PHP versiyasi mos kelmasa**, terminaldagi `php -v` va server yuklayotgan PHP versiyasini tekshiring. Mahalliy ishlash uchun PHP 8.4.1 yoki yangiroq 8.x bilan `php artisan serve` ni ishga tushiring.
- **Vite manifest topilmasa**, `npm ci` va `npm run build` ni bajaring. Serverda `public/build/manifest.json` va u ko‘rsatgan fayllar joyida bo‘lishi kerak.
- **Mahsulot katalogda ko‘rinmasa**, moderatsiya holati, mahsulotning faolligi, SKU zaxirasi, sotuvchi akkaunti va qidiruv filtrlarini tekshiring.
- **Panel bo‘limi ko‘rinmasa yoki 403 chiqsa**, akkaunt rolini va bloklangan-bloklanmaganini tekshiring. Yangilashdan keyin migratsiya holatini `php artisan migrate:status` bilan ko‘ring.
- **To‘lov usuli chiqmasa**, muhit sozlamalarini tekshirib konfiguratsiya keshini yangilang. Bank o‘tkazmasi, Payme va CLICK uchun buyurtma valyutasi UZS bo‘lishi kerak.
- **Ko‘p so‘rov yuborilganda 429 chiqsa**, javobdagi kutish vaqtiga amal qilib qayta urinib ko‘ring.
