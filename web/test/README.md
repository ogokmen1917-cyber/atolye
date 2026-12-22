# Akış testleri

Gerçek veritabanına dokunmaz; sahte Supabase'e karşı çalışır.

```sh
node test/sahte-supabase.js &
NEXT_PUBLIC_SUPABASE_URL=http://localhost:9999 npx next dev -p 3111 &
export PLAYWRIGHT=/opt/npm-tools/node_modules/playwright CHROME=/usr/bin/google-chrome
node test/yeni-kayit-akis.js   # Yeni Kayıt
node test/satis-akis.js        # İş Listesi, Sipariş Detay, Survey, Hakediş, Müşteri
node test/hakedis-akis.js      # Hakediş kalemleri
```

İki test aynı sahte sunucunun kaydını okur; her çalıştırmadan önce sahte sunucuyu yeniden başlat.

## Raporlar, palet, QR, canlı güncelleme

- `rapor-akis.js`: sekiz rapor, alta inme, sıralama, süzgeçler, Excel dosyasının içeriği, kayıtlı görünüm, fiyat yetkisi olmayan kullanıcı, komut paleti (Ctrl K), QR parça sayfası ve etiketler, canlı güncelleme, yazı seti, telefon.
- `qr-kamera.js`: tarayıcıya sahte kamera olarak gerçek bir etiket görüntüsü verilir (ffmpeg gerekir); ekran kodu okuyup parça sayfasını açar.
- `soz.test.ts`: "bu ay ankara geciken" gibi cümlelerin rapora çevrilmesi (`node --test test/soz.test.ts`).
- `takvim-akis.js`: takvimin ay, hafta ve ajanda görünümü; gün seçme; sürükleyerek tarih değiştirme (montaj, iç termin, survey); tarihi olmayana tarih verme; görev ekleme, taşıma, bitirme; yetkisiz kullanıcı; telefon.
- `plan-akis.js`: Sevk ve Montaj Planı; hücreye yazma (proje türü, açıklama, ekip, sevk ve montaj günleri), Excel'den yapıştırma önizlemesi ve aktarım, e-posta için kopyalama, salt okuma rolü, Sevkiyat ve Takvim'e yansıma, telefon notu.
- `plan.test.ts` (birim): yapıştırılan tarih biçimleri, hafta aralığı, Excel satırlarının okunması.
- `ik-akis.js` — İnsan Kaynakları ve SEÇ-G: bütün ekranlar (bilgisayar ve telefon), rol kapıları, mesai girişi, KVKK kilidi. Verisi `sahte-ik.js`; isimler uydurmadır. Boş hâl için `/__rol?rol=yonetici&kisi=1&bos=1`.
