# Üretim motoru kabul senaryoları

Veritabanı kuralları `v2` şemasındaki işlevlerde durur; bu dosya neyin sınandığını ve nasıl tekrar sınanacağını anlatır.

## Kurallar

- **Kısmi miktar.** Her adımın `biten` miktarı vardır. Bir adımda bildirilebilecek en çok miktar:
  `en az(parça miktarı, önceki adımın biteni) - bu adımın biteni`. İlk adımda önceki yerine parça miktarı kullanılır.
- **Bildirim:** `v2.adim_miktar_bildir(adım, miktar, işlem no)`. Sıfır, negatif ve fazla miktar reddedilir.
  Aynı işlem no ikinci kez gelirse hiçbir şey değişmez. Parça satırı kilitlendiği için iki kişi aynı miktarı iki kez ilerletemez.
- **Geri alma:** `v2.adim_miktar_geri_al(adım, miktar, neden, işlem no)`. Kayıt silinmez, düzeltme olayı düşer.
  Sonraki adımın kullandığı miktarın altına inilemez. Yalnız üretim müdürü ve yönetici yapar.
- **Eski "Bitti":** `v2.adim_bitir` en öndeki çalışan adımı tam bitirir; önceki adım tamamlanmadıysa reddeder.
- **İç üretim termini:** onay tarihi (İstanbul saatiyle) + 12 takvim günü. `v2.ic_termin_degistir` ile elle değişir,
  neden zorunludur ve eski/yeni tarih olay olarak kaydedilir. Müşteri termini (`siparis.termin`) ayrı durur.

## Sınanan senaryolar (13 Aralık 2026, hepsi geçti)

10 birimlik, 5 adımlı bir parçada, yönetici kimliğiyle, veritabanında geri alınan tek işlem içinde:

| Senaryo | Beklenen | Sonuç |
| --- | --- | --- |
| Giriş yapmadan bildirim | Yetki yok | Geçti |
| Önceki adım 0 iken sonraki adıma bildirim | En fazla 0 | Geçti |
| 1. adım 6 bildir | biten 6, adım bitmedi | Geçti |
| Aynı işlem no ile tekrar | değişmez, biten 6 | Geçti |
| 2. adımın yapılabiliri | 6 | Geçti |
| 2. adım 2 bildir, yapılabilir | 4 | Geçti |
| 2. adıma 5 bildir | En fazla 4 | Geçti |
| 0 ve -1 bildir | reddedilir | Geçti |
| 1. adımdan 5 geri al (sonraki 2 kullanmış) | reddedilir | Geçti |
| 1. adımdan 4 geri al | biten 2, 2. adımın yapılabiliri 0 | Geçti |
| Eski Bitti, önceki adım beklemede ve eksikken | reddedilir | Geçti |
| Bütün adımlar tamamlanınca | parça Hazır | Geçti |
| Aynı siparişin diğer 22 parçası | değişmez | Geçti |
| Hazır parçada bildirim ve geri alma | reddedilir | Geçti |
| Onay 12 Aralık 09:00 ve 23:30 | iç termin 24 Aralık | Geçti |
| İç termini elle 30 Aralık yap | eski 24, yeni 30 ve neden kaydedilir | Geçti |
| Nedensiz termin değişikliği | reddedilir | Geçti |

## Sınanmayanlar

- İki ayrı oturumdan aynı anda gelen bildirim gerçek iki bağlantıyla denenmedi; koruma satır kilidine ve tekil işlem numarasına dayanıyor.
- Bölüm Ekranı arayüzü henüz yok; bu işlevler arayüzden çağrılmadı.

# Hakediş kalemleri kabul senaryoları (13 Aralık 2026, hepsi geçti)

Veritabanında, yönetici kimliğiyle, geri alınan tek işlem içinde:

| Senaryo | Beklenen | Sonuç |
| --- | --- | --- |
| Sipariş kapanınca | hakediş açılır, 5 sipariş kalemi 5 satır olur | Geçti |
| Tutarı 0 olan hakedişi gönder | reddedilir | Geçti |
| Fiyat gir, miktar düzelt, bir kalemi çıkar, iki ek iş ekle | tutar 860 | Geçti |
| Aynı işlem no ile tekrar | değişmez | Geçti |
| Sipariş kalemleri | değişmez | Geçti |
| Sipariş kalemini sil | reddedilir (çıkarılır, silinmez) | Geçti |
| Negatif miktar, başka hakedişin satırı | reddedilir | Geçti |
| Ek işi sil | tutar 360 | Geçti |
| Gönderildikten sonra değiştir | reddedilir | Geçti |
| Bedelsiz kapat, açıklamasız | reddedilir | Geçti |
| Bedelsiz kapat (garanti) | ödendi, tutar 0, iş tamamlananlarda | Geçti |
| Giriş yapmadan | Yetki yok | Geçti |

Ekran akışı `test/hakedis-akis.js` ile sahte sunucuya karşı sınanır.

## Üretim ekranları (13 Aralık 2026)

1.0'daki kullanımın devamı: tek ekran, üç görünüm.

- **Siparişe Göre** `/uretim`: sipariş kartı yerinde açılır (`?ac=<sipariş>`), kalemler rotasıyla görünür.
  1 adetlik kalemde ✓ tek dokunuşla bildirir; çok adetlide Miktar Gir açılır. Miktar parça sırasıyla adımlara dağıtılır.
- **Bölüme Göre** `/uretim?g=bolum`: her bölümün altında o an iş yapılabilen siparişler.
- **Usta Ekranı** `/uretim/bolum/[id]`: bölümün kalemleri; usta yalnız kendi bölümünü görür. Telefonda kart görünümü.
- **İş Kartı** `/uretim/is/[id]`: üretimin sipariş sayfası. Fiyat, fatura, hakediş yoktur.
- **Üretim Raporu** `/uretim/rapor`: geciken, bu hafta termini olan, yeni gelen, devam eden; bölümlerin haftalık bitirdiği adım.
- Geri alma ve elle ilerletme yalnız üretim müdürü ve yöneticide görünür. Elle ilerletme, hedef bölümden önceki adımları
  var olan `adim_miktar_bildir` ile sırayla bitirir; her adım ayrı olay kaydı düşer.
- Her adımın işlem numarası pencerenin işlem numarasından türetilir; aynı gönderim tekrar gelirse hiçbir adım iki kez ilerlemez.
- Sınama: `node test/uretim-akis.js` (sahte sunucu ve geliştirme sunucusu açıkken).

## Siparişe Göre tablosu (Aralık 2026)

Siparişe Göre artık kart değil tablodur: her sipariş bir satır, her bölüm bir sütun. Hücredeki işaret siparişin o bölümdeki yerini söyler:
yeşil tik bölüm bitti, sayı iş burada (o an yapılabilir adım sayısı; iç termin geçtiyse kırmızı), boş halka sırada, boş hücre rotada yok.
Başlıkta bölümün toplam açık adımı yazar; en çok açık adımı olan iki bölümün sütunu hafif mavidir.
Satır açılınca kalemler aynı sütunlara oturur ve işlemler (bitti, miktar gir, geri al, elle ilerlet) oradan yapılır.
Telefonda bu tablo açılmaz (`YalnizMasaustu`); yerine Usta Ekranı ve QR Oku önerilir.
