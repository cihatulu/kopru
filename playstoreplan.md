# KÖPRÜ — Play Store'a Çıkış Planı (TWA)

## Context
Kullanıcı KÖPRÜ'yü Android uygulaması olarak Play Store'a yüklemek istiyor. Kararlar:
**TWA** (mevcut site Chrome motoruyla tam ekran uygulama olur), Play geliştirici hesabı
**henüz yok**, site **kendi alan adına taşınacak**.

İnceleme sonucu (16 Kasım 2026, yalnız okuma):

**Hazır olanlar**
- Saf web SPA (React 19 + Vite), Vercel'de; tüm rotalar `index.html`'e düşüyor.
- Alan adına bağımlılık yok: `src/lib/tenant.ts` hiçbir yerde kullanılmıyor, Edge Function
  CORS `*`, bağlantılar `window.location.origin` ile üretiliyor → alan adı değişimi kod gerektirmez.
- Mobil yerleşim var (Sidebar/TopBar `md:hidden` çekmece menü; tablolar yatay kayıyor).
- Yazdırma (`src/lib/print.ts`), Excel indirme, `wa.me`, pano, dosya/kamera seçimi TWA'da
  tarayıcıdaki gibi çalışır — yeniden yazım gerekmez.

**Eksikler (Play Store / TWA için zorunlu)**
| # | Eksik | Neden gerekli |
|---|---|---|
| 1 | Web manifest yok, yalnız `public/favicon.svg` var | TWA kurulabilir PWA ister: ad, renk, 192/512 + maskable ikon |
| 2 | Service worker yok | Kurulabilirlik + çevrimdışı ekranı; ayrıca eski sürüm önbelleği sorunu (16 Kas'ta yaşandı) |
| 3 | `/.well-known/assetlinks.json` yok | Yoksa uygulama adres çubuğuyla açılır (tam ekran olmaz) |
| 4 | Gizlilik politikası / KVKK sayfası yok | Play zorunlu tutar (mağaza kaydı + Veri güvenliği formu) |
| 5 | Hesap silme talebi yolu yok | Play, hesaplı uygulamalarda web'den erişilen silme talebi adresi ister |
| 6 | Uygulama Android paketi (AAB) + imza anahtarı yok | Yüklenecek dosya |
| 7 | Play hesabı yok | Bireysel hesapta 12 testçi × 14 gün kapalı test ZORUNLU; şirket hesabında (D-U-N-S) yok |

## Uygulama adımları

### Faz 0 — Kullanıcının yapacakları (kodla paralel başlar)
- Play Console hesabı aç (25 USD). **Şirket hesabı önerilir** (D-U-N-S ücretsiz, birkaç gün sürer);
  bireysel seçilirse 12 testçi bul.
- Alan adını seç ve Vercel `kopru` projesine bağla (DNS). Paket adı buna göre: ör. `com.<alanadi>.kopru`.
- Gizlilik metninde yer alacak şirket unvanı, adres, iletişim e-postası bilgisini ver.

### Faz 1 — PWA temeli (kod)
- `npm i -D vite-plugin-pwa`; `vite.config.ts`'e `VitePWA` ekle:
  `registerType: 'autoUpdate'`, `navigateFallback: '/index.html'`,
  Supabase istekleri (`*.supabase.co`) **önbelleğe alınmaz** (NetworkOnly) — cari/stok verisi
  asla bayat gösterilmez; yalnız uygulama kabuğu (JS/CSS/font) önbelleklenir.
- Manifest: `name: "KÖPRÜ — B2B Platform"`, `short_name: "KÖPRÜ"`, `lang: tr`,
  `display: standalone`, `start_url: /login`, `theme_color/background_color: #0f172a`.
- İkonlar: `public/favicon.svg`'den 192, 512, maskable-512, apple-touch üret → `public/icons/`.
- `index.html`: `theme-color`, `apple-touch-icon`, manifest bağlantısı.
- `vercel.json`: `sw.js` ve `manifest.webmanifest` için `Cache-Control: no-cache`;
  `/.well-known/(.*)` rewrite'tan muaf + `Content-Type: application/json`.
- Yeni sürüm algılanınca sayfayı yenileyen küçük kayıt modülü `src/app/` altında
  (iş mantığı değil, provider düzeyi) — "Ctrl+F5 gerekti" sorununu da çözer.

### Faz 2 — Play politikası sayfaları (kod)
- `src/pages/shared/PrivacyPage.tsx` → `/gizlilik` (herkese açık, girişsiz): toplanan veriler
  (firma, VKN/TCKN, yetkili adı, telefon, e-posta, sipariş/cari), amaç, saklama, KVKK hakları, iletişim.
- `src/pages/shared/AccountDeletionPage.tsx` → `/hesap-silme` (herkese açık): silme talebi nasıl
  yapılır, hangi veri silinir, yasal saklama gereği neyin tutulduğu (ticari kayıtlar).
  Talep e-posta ile alınır (yeni tablo/RPC yok — kapsamı küçük tutar).
- `src/constants/index.ts` ROUTES'a iki rota; `src/app/router.tsx`'e ekle; `LoginPage` alt
  bilgisine bağlantı (LoginPage 262/150 satır — bütçe hook'u yazdırmaz; önce alt bilgi/başvuru
  kolonu ayrı bileşene bölünür).
- Sayfalar ≤150 satır, yalnız kompozisyon; metin `features/legal/` altında bileşen olarak.

### Faz 3 — Mobil kalite turu
- Chrome DevTools/Playwright ile 360×740'ta ana akışlar: giriş, katalog, sepet→sipariş, cari,
  stok, müşteri ekleme. Taşan/erişilemeyen düğmeler düzeltilir.
- Lighthouse PWA + erişilebilirlik denetimi (`mcp__chrome-devtools__lighthouse_audit`).
- Kalan 34 lint hatası bu fazda kapanır (bölünecek dosyalar zaten mobil turda dokunulanlar).

### Faz 4 — Android paketi (TWA)
- Alan adı canlıya bağlandıktan SONRA: `npx @bubblewrap/cli init --manifest https://<alan>/manifest.webmanifest`
  → `twa/` klasörü (depo içinde; `android.keystore` ve şifreleri **commit edilmez**, `.gitignore`).
- `bubblewrap build` → `app-release-bundle.aab`. İmza: Play App Signing açık; yükleme anahtarı
  yerelde + kullanıcıda yedek (kaybı = uygulamayı güncelleyememe).
- Play Console'daki **App signing SHA-256** + yerel anahtar parmak izi →
  `public/.well-known/assetlinks.json` → deploy. Doğrulama: uygulamada adres çubuğu görünmemeli.

### Faz 5 — Play Console kaydı
- Mağaza kaydı: kısa/uzun açıklama (TR), 512 ikon, 1024×500 öne çıkan görsel, ≥4 telefon ekran görüntüsü.
- Veri güvenliği formu (kişisel bilgi + finansal bilgi toplanıyor, aktarımda şifreli, silme talebi var).
- İçerik derecelendirme anketi, hedef kitle (18+ / iş), reklam yok.
- **Uygulama erişimi:** giriş zorunlu olduğu için incelemeciye demo üretici + demo perakendeci
  hesabı (test verili, gerçek müşteri verisi olmayan) tanımlanır.
- Kapalı test (bireysel hesapsa 12 kişi × 14 gün) → üretim incelemesi.

## Değişecek / eklenecek dosyalar
`vite.config.ts`, `index.html`, `vercel.json`, `package.json`, `public/icons/*`,
`public/.well-known/assetlinks.json`, `src/constants/index.ts`, `src/app/router.tsx`,
`src/app/` (SW kayıt modülü), `src/pages/shared/PrivacyPage.tsx`,
`src/pages/shared/AccountDeletionPage.tsx`, `src/features/legal/*`, `src/pages/auth/LoginPage.tsx`
(+ bölünen parçası), `twa/` (yeni), `.gitignore`. Veritabanı değişikliği YOK.

## Doğrulama
- `npm run build` + `npx tsc --noEmit` + `npx vitest run` + değişen dosyalarda ESLint.
- `npm run preview` → Lighthouse: "Installable" geçer; SW kayıtlı; uçak modunda kabuk açılır.
- Canlı: `curl https://<alan>/manifest.webmanifest` ve `/.well-known/assetlinks.json` 200 + doğru içerik türü;
  Google Digital Asset Links doğrulama aracı "linked".
- Gerçek Android cihazda AAB (dahili test kanalı): tam ekran açılış, giriş, sipariş, Excel indirme,
  yazdırma, WhatsApp bağlantısı, fotoğraf yükleme.
- Yeni deploy sonrası uygulama kendiliğinden yeni sürüme geçiyor mu (SW autoUpdate).

## Sonraya bırakılanlar
Anlık bildirim (push), iOS/App Store (TWA yalnız Android; gerekirse Capacitor'a geçiş),
legacy anahtar kapatma (~18–20 Kas), ledger UPDATE (kural 7) ve varsayılan PUBLIC EXECUTE işleri.
