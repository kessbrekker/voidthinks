# void

Kendine bir alan aç. Minimal bir Pomodoro alanı; Next.js, React ve Cloudflare Workers Static Assets üzerinde çalışır.

**Canlı:** https://void.netherite.me

## Özellikler

- Ayarlanabilir odaklanma, kısa mola ve uzun mola süreleri (1–180 dakika).
- Başlat, duraklat, devam et, sıfırla ve seans değiştir. Sekme arka plandayken de duvar saatine göre doğru ilerler.
- Manuel ve isteğe bağlı otomatik tam ekran. Space: başlat/duraklat, F: tam ekran, Escape: paneli kapat.
- Üç manzara, döngü halinde HD video ve kendi HTTPS MP4/WebM bağlantını kullanma.
- Videodan bağımsız ses karıştırıcısı: yağmur, kahverengi gürültü, şömine ve dalgalar. Sesler Web Audio ile cihazda üretilir.
- Video sesi için bağımsız kapatma ve seviye ayarı. Kaynak video ses kanalı içermiyorsa sessiz kalır.
- Bilgi simgesinde toplam ve bugünkü odak süresi ile tamamlanan seanslar. Molalar çalışma süresine eklenmez; kısmi odak seansları da süreye eklenir.
- Tercihler ve istatistikler localStorage'da tutulur. Hesap veya sunucu veritabanı yoktur; tarayıcı verileri silinirse kayıtlar da silinir.
- Tek ekran, mobil uyumlu düzen; cam yüzeyler ve azaltılmış hareket/transparanlık tercihleri.

## Cam yüzeyler

[glassy-liquid](https://github.com/9und30/glassy-liquid) gerçek kenar kırılması, ışık yansıması ve hafif renk ayrışması sağlar. Kontrollerde 4 px, büyük panellerde 8 px blur kırılmadan önce uygulanır. Chromium'da canlı arka plan SVG filtresiyle, destekleyen diğer tarayıcılarda fotoğraf/video sahnesi üzerinden WebGL ile işlenir. Optik motor kullanılamazsa CSS bulanıklığına dönülür. Yüksek kontrast veya azaltılmış saydamlık tercihinde optik katmanlar kaldırılır. Yüzeyler yalnızca açıldıklarında oluşturulur ve kapandıklarında temizlenir.

## Geliştirme

Node.js 22 veya üzeri:

```sh
npm ci
npm run dev
```

http://127.0.0.1:3000 adresini aç. Düzenlemeler canlı olarak güncellenir.

```sh
npm run check
npm run build
```

Next.js `output: 'export'` ile `out/` altında statik dosyalar üretir. Çalışma anında Node.js sunucusu gerekmez; sayaç, ses ve kayıtlar tarayıcıda çalışır.

## Cloudflare yayını

`CLOUDFLARE_ACCOUNT_ID` ve `CLOUDFLARE_API_TOKEN` ortam değişkenlerini tanımla; token için Workers Scripts Write izni gerekir. Token'ı kaynak koduna veya Git'e ekleme.

```sh
npm run deploy
```

Bu komut derler, statik dosyaları Cloudflare'ın Direct Upload API'siyle yükler ve `voidthinks` Worker'ını günceller. Loglar ve örneklemeli izler etkinleştirilir. `void.netherite.me` bu Worker'a özel alan adı olarak bağlanmıştır; sonraki yayınlarda tekrar DNS ayarı gerekmez.

## Medya

Fotoğraflar Unsplash, videolar Pexels CDN üzerinden yüklenir. İnternet kesilirse sayaç ve üretilen ortam sesleri çalışmaya devam eder; harici görseller ve videolar bağlantı gerektirir. Video yüklenemezse fotoğrafa dönülür. Harici kaynaklar zamanla değişebilir; bağlantılar `app/page.tsx` içindeki `scenes` listesinde bulunur.

Tam ekran tarayıcı desteğine ve kullanıcı etkileşimine bağlıdır. Desteklenmeyen tarayıcılarda uygulama bilgi mesajı gösterir. Sayfa yenilendiğinde sayaç durur; toplam istatistikler saklanır. Sesler kullanıcı etkileşimi olmadan otomatik başlamaz.
