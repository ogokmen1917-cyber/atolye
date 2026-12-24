// Sahte Supabase: akış testlerinde gerçek veritabanı yerine kullanılır (port 9999). Basit eq / in süzmesi yapar.
const http = require("http");
const log = [];
const is = (o) => ({ durum: "onayli", bayi_id: 10, musteri: "OPET PETROLCÜLÜK A.Ş.", onay_kayitli: true, survey_gerekli: true, yetkili: "ALİ VELİ", telefon: "0532 000 00 00", ...o });
const PZT = (() => { const d = new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7) + (t.getUTCDay() === 0 ? 7 : 0)); return t.toISOString().slice(0, 10); })();
const D = {
  montaj_ziyaret: [], montaj_kalem_durum: [{ siparis_id: 3, kalem_id: 31, miktar: 6, takilan: 0, hasarli: 0, gelmeyen: 0 }, { siparis_id: 3, kalem_id: 32, miktar: 8, takilan: 0, hasarli: 0, gelmeyen: 0 }, { siparis_id: 3, kalem_id: 34, miktar: 1, takilan: 0, hasarli: 0, gelmeyen: 0 }],
  mesaj_kanal: [{ id: 1, tur: "genel", ad: "Genel", son_at: "2026-12-20T09:00:00+03:00" }, { id: 2, tur: "ozel", ad: "DERYA", son_at: "2026-12-23T10:00:00+03:00" }],
  mesaj: [{ id: 1, kanal_id: 2, kisi_id: 2, metin: "Kızılay işinin çizimi geldi mi?", at: "2026-12-23T10:00:00+03:00" }], bildirim: [],
  kisi: [{ id: 1, auth_id: "u1", ad: "OSMAN G", rol: "yonetici", aktif: true }, { id: 2, ad: "DERYA", rol: "satis", aktif: true }, { id: 3, ad: "KEMAL ARSLAN", rol: "cizim", aktif: true }],
  ekip: [{ id: 1, ad: "EKİP 1", il: "ANKARA" }, { id: 2, ad: "EKİP 2", il: null }],
  musteri: [
    { id: 1, ad: "OPET PETROLCÜLÜK A.Ş.", aktif: true, ust_musteri_id: null, vergi_dairesi: "Kavaklıdere", vergi_no: "123", fatura_adresi: "Söğütözü" },
    { id: 2, ad: "ATAPET", aktif: true, ust_musteri_id: 1 },
    { id: 3, ad: "BSH SIEMENS", aktif: true, ust_musteri_id: null },
  ],
  bayi: [
    { id: 300, ad: "ÖRNEK AKARYAKIT - ÇANKAYA", musteri_id: 1, uhk_kodu: "8000001000", il: "ANKARA", ilce: "ÇANKAYA" },
    { id: 301, ad: "ÖRNEK AKARYAKIT - MAMAK", musteri_id: 1, uhk_kodu: "8000001037", il: "ANKARA", ilce: "MAMAK" },
    { id: 302, ad: "DENEME ENERJİ PETROL", musteri_id: 1, uhk_kodu: "8000001074", il: "ANKARA", ilce: "YENİMAHALLE" },
    { id: 303, ad: "TEST PETROL - ETİMESGUT", musteri_id: 1, uhk_kodu: "8000001111", il: "ANKARA", ilce: "ETİMESGUT" },
    { id: 304, ad: "KALECİK DENEME AKARYAKIT", musteri_id: 1, uhk_kodu: "8000001148", il: "ANKARA", ilce: "KALECİK" },
    { id: 305, ad: "KEÇİÖREN ÖRNEK PETROL", musteri_id: 1, uhk_kodu: "8000001185", il: "ANKARA", ilce: "KEÇİÖREN" },
    { id: 306, ad: "YAYLA DENEME PETROL", musteri_id: 1, uhk_kodu: "8000001222", il: "BOLU", ilce: "YENİÇAĞA" },
    { id: 307, ad: "OVA ÖRNEK PETROL", musteri_id: 1, uhk_kodu: "8000001259", il: "BURSA", ilce: "YILDIRIM" },
    { id: 10, ad: "KIZILAY İSTASYONU 3", musteri_id: 1, uhk_kodu: "8000000001", il: "ANKARA", ilce: "ÇANKAYA", adres: "Atatürk Bulvarı 112", yetkili: "Ali Veli", telefon: "0532 000 00 00" },
    { id: 11, ad: "ATAPET GÖLBAŞI", musteri_id: 2, il: "ANKARA", ilce: "GÖLBAŞI" },
    { id: 12, ad: "KARTAL DTM", musteri_id: 3, il: "İSTANBUL" },
  ],
  urun: [
    { id: 100, kod: "OP0003", ad: "SERGİ STANDI 3", katalog: "OPET Market", birim: "adet", tur: "uretim", aktif: true },
    { id: 101, kod: "OP0011", ad: "DUVAR ÜNİTESİ", katalog: "OPET Market", birim: "adet", tur: "uretim", aktif: true },
    ...["KASA BANKOSU", "ORTA GONDOL 120", "ORTA GONDOL 90", "KAHVE ÜNİTESİ", "SOĞUTUCU ÇERÇEVESİ", "GAZETELİK", "DUVAR RAFI 5 KATLI", "KÖŞE DOLGU PANELİ", "TEZGAH ALTI DOLAP", "IŞIKLI KUTU HARF", "FİYAT ETİKET RAYI", "ÇÖP KUTUSU ÜNİTESİ"].map((ad, i) => ({ id: 110 + i, kod: "OP" + String(20 + i).padStart(4, "0"), ad, katalog: "OPET Market", birim: "adet", tur: "uretim", aktif: true })),
    { id: 140, kod: "OPH001", ad: "MARKET MONTAJ BEDELİ", katalog: "OPET Market", birim: "adet", tur: "hizmet", aktif: true },
    { id: 141, kod: "OPH002", ad: "ŞEHİR DIŞI NAKLİYE", katalog: "OPET Market", birim: "adet", tur: "hizmet", aktif: true },
    ...Array.from({ length: 10 }, (_, i) => ({ id: 150 + i, kod: "OP" + String(50 + i).padStart(4, "0"), ad: "RAF AYIRICI " + (i + 1), katalog: "OPET Market", birim: "adet", tur: "uretim", aktif: true })),
    { id: 200, kod: "KK0101", ad: "FİYAT PANOSU", katalog: "OPET Kurumsal Kimlik", birim: "adet", tur: "uretim", aktif: true },
    { id: 300, kod: "SM0201", ad: "KASA ÜNİTESİ", katalog: "Siemens", birim: "adet", tur: "uretim", aktif: true },
  ],
  siparis: [
    { id: 1, no: "SIP-15826", sorumlu_id: 2, cizimci_id: 3, fatura_musteri_id: 1, siparis_tarihi: "2026-11-01", sorumlu: { ad: "DERYA" } },
    { id: 2, no: "SIP-15831", sorumlu_id: 2, fatura_musteri_id: 1, sorumlu: { ad: "DERYA" } },
    { id: 3, no: "SIP-15834", sorumlu_id: 1, cizimci_id: 3, sorumlu: { ad: "OSMAN G" } },
    { id: 4, no: "SIP-15838" }, { id: 5, no: "SIP-15840" }, { id: 6, no: "SIP-15812", sorumlu_id: 2, sorumlu: { ad: "DERYA" } }, { id: 7, no: "SIP-15843" }, { id: 8, no: "SIP-15800" },
  ],
  satis_liste: [
    is({ siparis_id: 1, no: "SIP-15826", bayi: "KIZILAY İSTASYONU 3", il: "ANKARA", kategori: "OPET Market", teslim: "montajli", asama: "montaj", termin: "2026-12-05", montaj_randevu: "2026-12-04", montaj_ekip: "EKİP 1", parca_toplam: 26, parca_hazir: 26, parca_sevk: 26, sevk_sayisi: 1, survey_durum: "yapildi", survey_tarih: "2026-11-03", onay_at: "2026-11-06" }),
    is({ siparis_id: 2, no: "SIP-15831", bayi: "ÇAM PETROL İMRAHOR", il: "ANKARA", kategori: "OPET Kurumsal Kimlik", teslim: "montajli", asama: "onay", durum: "taslak", onay_kayitli: false, termin: "2026-12-10", survey_durum: "yapildi" }),
    is({ siparis_id: 3, no: "SIP-15834", bayi: "KARTAL DTM MERKEZ AVM", il: "İSTANBUL", kategori: "Siemens", teslim: "montajli", durum: "onayli", asama: "uretim", termin: "2026-12-19", parca_toplam: 14, parca_hazir: 9, parca_sevk: 0, bayi_id: 12 }),
    is({ siparis_id: 4, no: "SIP-15838", bayi: "TOPRAK PETROL MANAVGAT", il: "ANTALYA", kategori: "OPET Market", teslim: "montajli", asama: "survey", durum: "taslak", onay_kayitli: false, termin: "2026-12-24", telefon: null, survey_durum: null }),
    is({ siparis_id: 5, no: "SIP-15840", bayi: "EKMEKÇİLER 2 PETROL", il: "KASTAMONU", kategori: "OPET Kurumsal Kimlik", teslim: "kargo", asama: "kargo", termin: "2026-12-11", kargo_no: null, survey_gerekli: false, parca_toplam: 4, parca_hazir: 4, parca_sevk: 4 }),
    is({ siparis_id: 6, no: "SIP-15812", bayi: "DORUK PETROL KURUÇEŞME", il: "KOCAELİ", kategori: "OPET Kurumsal Kimlik", teslim: "montajli", asama: "hakedis", durum: "kapandi", termin: "2026-11-28", hakedis_durum: "hazirlanacak" }),
    is({ siparis_id: 7, no: "SIP-15843", bayi: "ESENTEPE PETROL", il: "ANKARA", kategori: "OPET Market", teslim: "fabrika", asama: "sevk", termin: null, yetkili: null, telefon: null, parca_toplam: 8, parca_hazir: 8, parca_sevk: 0 }),
    is({ siparis_id: 8, no: "SIP-15800", bayi: "ATAPET GÖLBAŞI", il: "ANKARA", kategori: "OPET Market", teslim: "kargo", asama: "hakedis", durum: "kapandi", termin: "2026-11-20", hakedis_durum: "gonderildi", bayi_id: 11 }),
    is({ siparis_id: 9, no: "SIP-15850", bayi: "KIZILAY İSTASYONU 3", il: "ANKARA", kategori: "OPET Market", teslim: "montajli", asama: "survey", durum: "taslak", onay_kayitli: false, termin: "2026-12-28", survey_durum: "planlandi", survey_tarih: "2026-12-12" }),
  ],
  kalem_durum: [
    { kalem_id: 31, siparis_id: 3, kod: "SM0101", ad: "TEŞHİR STANDI", tur: "uretim", birim: "adet", miktar: 6, parca_toplam: 6, bekliyor: 0, uretimde: 2, hazir: 4, sevk: 0, teslim: 0, su_an_bolum: "MOBİLYA TEZGAH" },
    { kalem_id: 32, siparis_id: 3, kod: "SM0102", ad: "DUVAR PANELİ", tur: "uretim", birim: "adet", miktar: 8, parca_toplam: 8, bekliyor: 3, uretimde: 0, hazir: 5, sevk: 0, teslim: 0 },
    { kalem_id: 33, siparis_id: 3, kod: "SMH001", ad: "MONTAJ BEDELİ", tur: "hizmet", birim: "adet", miktar: 1, parca_toplam: 0, bekliyor: 0, uretimde: 0, hazir: 0, sevk: 0, teslim: 0 },
    { kalem_id: 34, siparis_id: 3, kod: "SM0103", ad: "KASA BANKOSU", tur: "uretim", birim: "adet", miktar: 1, parca_toplam: 1, bekliyor: 1, uretimde: 0, hazir: 0, sevk: 0, teslim: 0 },
  ],
  siparis_acik_bolum: [{ siparis_id: 3, bolum_id: 1, ad: "Mobilya kesim merkezi", adim: 4 }, { siparis_id: 3, bolum_id: 5, ad: "Ahşap tezgahları", adim: 2 }, { siparis_id: 3, bolum_id: 10, ad: "Yarı montaj ve paketleme", adim: 1 }],
  siparis_ic_termin: [{ siparis_id: 3, ic_termin: "2026-12-04", elle: false }],
  dosya: [
    { id: 1, siparis_id: 3, tip: "cizim", yol: "v2/dosya/3/1700000000000-ab12-cizim.pdf", surum: 1, at: "2026-11-20T10:00:00Z" },
    { id: 2, siparis_id: 3, tip: "onay_belgesi", yol: "v2/dosya/3/1700000000001-cd34-onay.pdf", surum: 1, at: "2026-11-21T10:00:00Z" },
  ],
  survey: [
    { id: 1, siparis_id: 3, durum: "yapildi", tarih: "2026-11-15", survey_olcu: [{ alan: "Vitrin", genislik_cm: 240, yukseklik_cm: 120 }], survey_foto: [{ id: 1, yol: "v2/survey/3/1700000000002-ef56-vitrin.jpg" }] },
    { id: 2, siparis_id: 9, durum: "planlandi", tarih: "2026-12-12", survey_olcu: [], survey_foto: [] },
  ],
  fark_karti: [{ id: 1, aciklama: "Ölçü 20 cm uzadı", durum: "bekliyor", acildi_at: "2026-12-01T10:00:00Z", eski_surum: 1, acan_id: 2, kalem: { siparis_id: 3, urun: { kod: "SM0101", ad: "TEŞHİR STANDI" } } }],
  olay: [{ siparis_id: 3, at: "2026-11-22T10:00:00Z", tip: "siparis_onay", kisi_id: 2 }, { siparis_id: 3, at: "2026-11-01T10:00:00Z", tip: "aktarim", kisi_id: null }],
  hakedis: [{ id: 1, siparis_id: 6, durum: "hazirlanacak", tutar: null, fatura_no: null, olustu_at: "2026-11-29T10:00:00Z" }, { id: 2, siparis_id: 8, durum: "gonderildi", tutar: 48500, fatura_no: "F-2026-101", gonderildi_at: "2026-11-22T10:00:00Z" }],
  fiyat_liste: [
    { id: 1, musteri_id: 1, katalog: "OPET Market", ad: "2026 Fiyatları", gecerli_bas: "2026-01-01", gecerli_bit: null, durum: "yururlukte", kaynak_id: null },
  ],
  fiyat_satir: [1].flatMap((l) => [[100, 1000], [101, 250.5], [110, 80], [111, 33.57]].map(([u, f]) => ({ liste_id: l, urun_id: u, birim_fiyat: f }))),
  hakedis_kalem: [
    { id: 9, hakedis_id: 2, kalem_id: 81, urun_id: 100, kaynak: "siparis", birim: "adet", miktar: 48.5, birim_fiyat: 1000, dahil: true, aciklama: null, urun: { kod: "OP0003", ad: "SERGİ STANDI 3", tur: "uretim" } },
    { id: 1, hakedis_id: 1, kalem_id: 61, urun_id: 100, kaynak: "siparis", birim: "adet", miktar: 2, birim_fiyat: 1500, dahil: true, aciklama: null, urun: { kod: "1826811", ad: "OPET YENİ Kanopi Alın Kaplaması", tur: "uretim" } },
    { id: 2, hakedis_id: 1, kalem_id: 62, urun_id: 101, kaynak: "siparis", birim: "mtul", miktar: 74.5, birim_fiyat: null, dahil: true, aciklama: null, urun: { kod: "1826820", ad: "OPET Kanopi Alın Arka Düz Alın", tur: "uretim" } },
    { id: 3, hakedis_id: 1, kalem_id: 63, urun_id: 102, kaynak: "siparis", birim: "adet", miktar: 1, birim_fiyat: 900, dahil: false, aciklama: "Önceki faturada alındı: SIP-15700", urun: { kod: "1826834", ad: "OPET YENİ Hava-su Panosu", tur: "uretim" } },
    { id: 4, hakedis_id: 1, kalem_id: null, urun_id: 103, kaynak: "ek", birim: "km", miktar: 480, birim_fiyat: 33.5, dahil: true, aciklama: null, urun: { kod: "1826914", ad: "OPET Nakliye (tek yön)", tur: "hizmet" } },
  ],
  kargo: [], musteri_onay: [{ id: 1, siparis_id: 3, onaylayan: "NAZAN KOÇ", onay_tarihi: "2026-11-21" }],
};

// Üretim: iki bölüm, üç kalem. Kalem 31 iki parçalı (her biri 1 adet), kalem 32 kısmi miktarlı, kalem 33 önceki bölümü bekliyor.
const sip3 = { id: 3, no: "SIP-15826", katalog: "OPET Kurumsal Kimlik", bayi: { ad: "DORUK PETROL", il: "ANKARA" } };
const klm = (id, kod, ad, birim) => ({ id, birim, siparis_id: 3, urun: { kod, ad }, siparis: sip3 });
Object.assign(D, {
  bolum: [{ id: 0, kod: "MK", ad: "Metal kesim merkezi" }, { id: 1, kod: "MB", ad: "Mobilya kesim merkezi" }, { id: 5, kod: "AH", ad: "Ahşap tezgahları" }, { id: 6, kod: "FB", ad: "Folyo ve baskı" }, { id: 10, kod: "YP", ad: "Yarı montaj ve paketleme" }],
  // Üretim Planı: bu haftanın pazartesisine göre göreli günler (test hangi gün koşarsa koşsun ızgarada görünsün).
  bolum_hiz: [{ bolum_id: 0, gunluk: 20 }, { bolum_id: 1, gunluk: 10 }, { bolum_id: 5, gunluk: 8 }, { bolum_id: 6, gunluk: 6 }, { bolum_id: 10, gunluk: 30 }],
  plan_kart: [
    { kalem_id: 31, bolum_id: 1, sira: 1, plan_gun: null, siparis_id: 3, no: "SIP-15493", katalog: "OPET Market", termin: "2026-12-10", urun_kod: "SM0101", urun: "TEŞHİR STANDI", adet: 6, calisiyor: false, tur: "musteri", stok_bos: 2 },
    { kalem_id: 31, bolum_id: 5, sira: 2, plan_gun: null, siparis_id: 3, no: "SIP-15493", katalog: "OPET Market", termin: "2026-12-10", urun_kod: "SM0101", urun: "TEŞHİR STANDI", adet: 6, calisiyor: false, tur: "musteri", stok_bos: 2 },
    { kalem_id: 32, bolum_id: 0, sira: 1, plan_gun: PZT, siparis_id: 5, no: "SIP-15500", katalog: "OPET Kurumsal Kimlik", termin: "2099-01-01", urun_kod: "KK1", urun: "FİYAT PANOSU PANELİ", adet: 12, calisiyor: true },
    { kalem_id: 32, bolum_id: 10, sira: 2, plan_gun: null, siparis_id: 5, no: "SIP-15500", katalog: "OPET Kurumsal Kimlik", termin: "2099-01-01", urun_kod: "KK1", urun: "FİYAT PANOSU PANELİ", adet: 12, calisiyor: false },
  ],
  bolum_yuk: [{ bolum_id: 0, kod: "MK", acik_adim: 4, suresiz_adim: 4, acik_plan_dk: 0, kapasite_saat_hafta: 0 }, { bolum_id: 6, kod: "FB", acik_adim: 1, suresiz_adim: 1, acik_plan_dk: 0, kapasite_saat_hafta: 0 }],
  bolum_kuyruk: [{ bolum_id: 0, calisan: 0, bekleyen: 0, sirada: 3 }, { bolum_id: 6, calisan: 0, bekleyen: 0, sirada: 0 }],
  bolum_yetkili: [{ bolum_id: 0, kisi_id: 1, kisi: { ad: "SERKAN ÖZ" } }],
  adim: [
    { id: 501, bolum_id: 0, sira: 1, durum: "sirada", biten: 0, parca: { id: 71, no: 1, miktar: 1, kalem: klm(31, "TT-100", "TOTEM GÖVDE SACI", "adet") } },
    { id: 502, bolum_id: 0, sira: 1, durum: "sirada", biten: 0, parca: { id: 72, no: 2, miktar: 1, kalem: klm(31, "TT-100", "TOTEM GÖVDE SACI", "adet") } },
    { id: 503, bolum_id: 0, sira: 1, durum: "sirada", biten: 2.5, parca: { id: 73, no: 1, miktar: 6.2, kalem: klm(32, "KN-210", "KANOPİ ALIN KAPLAMA", "m") } },
    { id: 504, bolum_id: 0, sira: 2, durum: "sirada", biten: 0, parca: { id: 74, no: 1, miktar: 4, kalem: klm(33, "RF-020", "RAF AYAĞI", "adet") } },
    { id: 505, bolum_id: 6, sira: 2, durum: "sirada", biten: 0, parca: { id: 75, no: 1, miktar: 1, kalem: klm(34, "FL-001", "CAM FOLYOSU", "adet") } },
  ],
  adim_yapilabilir: [
    { adim_id: 501, bolum_id: 0, hedef: 1, biten: 0, yapilabilir: 1 }, { adim_id: 502, bolum_id: 0, hedef: 1, biten: 0, yapilabilir: 1 },
    { adim_id: 503, bolum_id: 0, hedef: 6.2, biten: 2.5, yapilabilir: 3.7 }, { adim_id: 504, bolum_id: 0, hedef: 4, biten: 0, yapilabilir: 0 },
    { adim_id: 505, bolum_id: 6, hedef: 1, biten: 0, yapilabilir: 0 },
  ],
  malzeme_durum: [], malzeme_ihtiyac: [],
  // Sipariş 3'ün parçaları. Rota: Mobilya kesim (1) > Ahşap tezgahları (5) > Yarı montaj (10).
  parca: [
    ...[1, 2, 3, 4].map((n) => ({ id: 100 + n, no: n, miktar: 1, durum: "hazir", kalem_id: 31, adim: [{ id: 1000 + n * 10, sira: 1, bolum_id: 1, durum: "bitti", biten: 1 }, { id: 1001 + n * 10, sira: 2, bolum_id: 5, durum: "bitti", biten: 1 }, { id: 1002 + n * 10, sira: 3, bolum_id: 10, durum: "bitti", biten: 1 }] })),
    ...[5, 6].map((n) => ({ id: 100 + n, no: n, miktar: 1, durum: "uretimde", kalem_id: 31, adim: [{ id: 1000 + n * 10, sira: 1, bolum_id: 1, durum: "bitti", biten: 1 }, { id: 1001 + n * 10, sira: 2, bolum_id: 5, durum: "sirada", biten: 0 }, { id: 1002 + n * 10, sira: 3, bolum_id: 10, durum: "sirada", biten: 0 }] })),
    ...[1, 2, 3, 4, 5].map((n) => ({ id: 200 + n, no: n, miktar: 1, durum: "hazir", kalem_id: 32, adim: [{ id: 2000 + n * 10, sira: 1, bolum_id: 1, durum: "bitti", biten: 1 }, { id: 2001 + n * 10, sira: 2, bolum_id: 10, durum: "bitti", biten: 1 }] })),
    ...[6, 7, 8].map((n) => ({ id: 200 + n, no: n, miktar: 1, durum: "bekliyor", kalem_id: 32, adim: [{ id: 2000 + n * 10, sira: 1, bolum_id: 1, durum: "sirada", biten: 0 }, { id: 2001 + n * 10, sira: 2, bolum_id: 10, durum: "sirada", biten: 0 }] })),
    { id: 301, no: 1, miktar: 1, durum: "bekliyor", kalem_id: 34, adim: [{ id: 3010, sira: 1, bolum_id: 1, durum: "sirada", biten: 0 }, { id: 3011, sira: 2, bolum_id: 10, durum: "sirada", biten: 0 }] },
  ],
  kalem: [{ id: 31, siparis_id: 3, urun_id: 100, miktar: 6 }, { id: 32, siparis_id: 3, urun_id: 101, miktar: 8 }, { id: 33, siparis_id: 3, urun_id: 110, miktar: 2 }, { id: 41, siparis_id: 1, urun_id: 100, miktar: 4 }],
  montaj_ziyaret_kalem: [],
  // Sevkiyat, Montaj, Ürün Kartları, Depo
  montaj_isi: [
    { id: 1, siparis_id: 1, ekip_id: 1, randevu: "2026-12-04", plan_bitis: "2026-12-05", sevk_plan: "2026-12-03", sahada_bas: null, arac: null, durum: "bekliyor", plan_durum: "onay_bekliyor", ekip: { ad: "EKİP 1" } },
    { id: 3, siparis_id: 3, ekip_id: null, randevu: null, plan_bitis: null, sevk_plan: null, sahada_bas: null, arac: null, durum: "bekliyor", ekip: null },
  ],
  sevk: [{ id: 1, at: "2026-12-10T09:30:00+03:00", siparis_id: 1, arac: "Kamyonet", plaka: "06 ABC 123", kisi: { ad: "BURAK" }, sevk_parca: [{ parca_id: 1, count: 2 }, { parca_id: 2, count: 2 }], sevk_kalem: [] },
    // Yolda: teslimi girilmemiş sevkiyatlar (biri 3 günü geçmiş).
    { id: 2, at: "2026-12-09T14:20:00+03:00", siparis_id: 3, arac: "tir", plaka: "35 BG 412", sofor: "MEHMET KAYA", kargo_firma: null, kisi: { ad: "BURAK" }, sevk_parca: [{ parca_id: 5, count: 1 }], sevk_kalem: [] },
    { id: 3, at: new Date(Date.now() - 86400000).toISOString(), siparis_id: 5, arac: null, plaka: null, sofor: null, kargo_firma: "Aras", kisi: { ad: "BURAK" }, sevk_parca: [{ parca_id: 6, count: 4 }], sevk_kalem: [] },
    { id: 4, at: new Date().toISOString(), siparis_id: 7, arac: "kamyonet", plaka: "06 OR 118", sofor: null, kargo_firma: null, kisi: { ad: "BURAK" }, sevk_parca: [{ parca_id: 7, count: 8 }], sevk_kalem: [] }],
  depo_bekleyen: [{ parca_id: 101, siparis_id: 3, siparis_no: "SIP-15834", kod: "SM0101", ad: "TEŞHİR STANDI" }, { parca_id: 102, siparis_id: 3, siparis_no: "SIP-15834", kod: "SM0101", ad: "TEŞHİR STANDI" }, { parca_id: 201, siparis_id: 3, siparis_no: "SIP-15834", kod: "SM0102", ad: "DUVAR PANELİ" }],
  malzeme_hareket: [{ id: 1, tip: "giris", miktar: 40, sonra: 52, aciklama: "İrsaliye 1182", at: "2026-12-11T10:00:00+03:00", malzeme: { kod: "SAC-2", ad: "2 mm DKP Sac", birim: "plaka" }, kisi: { ad: "BURAK" } }],
  stok: [{ urun_id: 200, eldeki: 4, ayrilan: 0 }],
  masa_karar: [{ id: 1, hafta: (() => { const d = new Date(Date.parse(PZT + "T00:00:00Z") - 7 * 86400000); return d.toISOString().slice(0, 10); })(), metin: "Ahşap tezgahlarına cumartesi mesaisi", sorumlu: "Abdullah", tarih: "2026-12-01", durum: "devam" }],
  urun_recete: [{ urun_id: 100, sira: 1, malzeme: "18 mm vizon MDFLam", grup: "Ahşap / MDF / sunta", olcu: "146*38 CM", miktar: 2, birim: "adet", kaynak: "R02 s. 154", kontrol: false }, { urun_id: 100, sira: 2, malzeme: "Pingo ayak", grup: "Diğer", olcu: null, miktar: null, birim: null, kaynak: "R02 s. 154", kontrol: false }],
  urun_rota: [{ urun_id: 200, sira: 1, bolum_id: 0, plan_dk: null }, { urun_id: 200, sira: 2, bolum_id: 10, plan_dk: null }, { urun_id: 100, sira: 1, bolum_id: 1, plan_dk: 30 }, { urun_id: 100, sira: 2, bolum_id: 5, plan_dk: null }, { urun_id: 100, sira: 3, bolum_id: 10, plan_dk: 15 }],
  rota_sablon: [{ ad: "İstasyon mobilyası", rota: "MB>AH>YP", sira: 1 }, { ad: "Folyo/baskı", rota: "FB", sira: 2 }],
  stok_hareket: [{ id: 1, urun_id: 200, tip: "giris", miktar: 4, fark: 4, at: "2026-12-12T09:00:00+03:00", urun: { kod: "KK0101", ad: "FİYAT PANOSU", birim: "adet" }, kisi: { ad: "APO" } }], montaj_masraf: [],
  depo_urun: [
    { urun_id: 200, kod: "KK0101", ad: "FİYAT PANOSU", katalog: "OPET Kurumsal Kimlik", tur: "uretim", birim: "adet", eldeki: 4, ayrilan: 1, uretimde: 0, isler: null, takip: true, en_az: 10, kullanim_90: 24 },
    { urun_id: 201, kod: "GND-80", ad: "İNCE GONDOL 80", katalog: "OPET", tur: "uretim", birim: "adet", eldeki: 6, ayrilan: 0, uretimde: 6, isler: "STK-0001", takip: true, en_az: 10, kullanim_90: 12 },
    { urun_id: 202, kod: "LED-12", ad: "LED SÜRÜCÜ 12V", katalog: null, tur: "hazir", birim: "adet", eldeki: 30, ayrilan: 2, uretimde: 0, isler: null, takip: true, en_az: 10, kullanim_90: 40 },
    { urun_id: 100, kod: "OP0003", ad: "SERGİ STANDI 3", katalog: "OPET Market", tur: "uretim", birim: "adet", eldeki: 3, ayrilan: 0, uretimde: 0, isler: null, takip: false, en_az: null, kullanim_90: 0 },
  ],
  gorev: [{ id: 1, siparis_id: 1, tip: "arama", baslik: "Kızılay yetkilisini ara", tarih: "2026-12-16", yapildi: false, atanan_id: 2, atanan: { ad: "DERYA" } }],
});
D.malzeme_durum = [
  { malzeme_id: 1, kod: "SAC-2", ad: "2 mm DKP Sac", grup: "hammadde", birim: "plaka", eldeki: 52, min_stok: 20, kritik: false, aktif: true, yolda_veya_talep: 0 },
  { malzeme_id: 2, kod: "VDA-8", ad: "8 mm Vida", grup: "sarf", birim: "kutu", eldeki: 1.5, min_stok: 5, kritik: true, aktif: true, yolda_veya_talep: 10 },
];
// Her parçanın QR kodu: etikette ve QR Oku ekranında kullanılır.
for (const p of D.parca) p.qr = `00000000-0000-4000-8000-${String(p.id).padStart(12, "0")}`;
for (const p of D.parca) p.kalem = { id: p.kalem_id, siparis_id: 3, urun: { kod: { 31: "SM0101", 32: "SM0102", 34: "SM0103" }[p.kalem_id], ad: { 31: "TEŞHİR STANDI", 32: "DUVAR PANELİ", 34: "KASA BANKOSU" }[p.kalem_id] } };
{ const s3 = D.siparis.find((x) => x.id === 3); if (s3) s3.teslim = "montajli"; }
// SAHTE=gercek: 142 işlik gerçek ölçekli veriyle çalışır (test/gercek-olcek.js).
D.arac = D.arac || [{ id: 1, plaka: "06 ABC 123", model: "Örnek Panelvan", ekip_id: 1, aktif: true }, { id: 2, plaka: "06 ABC 456", model: "Örnek Kamyonet", ekip_id: 2, aktif: true }];
// Sipariş listelerinde ilçe süzgeci sınanabilsin diye satırlara ilçe verilir.
D.satis_liste.forEach((x, i) => { if (x.il && x.ilce === undefined) x.ilce = i % 2 ? "MERKEZ" : "ÇANKAYA"; });
if (process.env.SAHTE === "gercek") { const G = require("./gercek-olcek.js"); D.satis_liste = G.satis_liste; D.siparis = G.siparis; D.olay = G.aktarim; D.hakedis = []; D.survey = []; D.fark_karti = []; D.siparis_acik_bolum = G.siparis_acik_bolum || []; D.siparis_ic_termin = G.siparis_ic_termin || [];
  // Gerçek veride görülen uç durumlar: birleşik sipariş numarası ve SIP ile başlamayan numara.
  for (const [id, no] of [[2, "SIP-15426/SIP-15582"], [4, "2026-0004"]]) for (const T of [D.satis_liste, D.siparis]) { const x = T.find((y) => (y.siparis_id ?? y.id) === id); if (x) x.no = no; } }
const AYAR = { rol: "yonetici" };
D.hesap_bekleyen = [
  { auth_id: "a-1", eposta: "ayse.d@ornek.com", ad: "Ayşe Demir", neden: "İK personel ve izin takibi", kaynak: "istek", dogrulandi: true, olustu: new Date().toISOString(), son_giris: null },
  { auth_id: "a-2", eposta: "murat.k@ornek.com", ad: "Murat Kaya", neden: null, kaynak: "istek", dogrulandi: false, olustu: new Date().toISOString(), son_giris: null },
  { auth_id: "a-3", eposta: "derya@ornek.com", ad: null, neden: null, kaynak: "1.0", dogrulandi: true, olustu: "2026-11-11T09:00:00Z", son_giris: "2026-12-20T09:00:00Z" },
];
let D_KOLON = new Set();
require("./sahte-ik.js")(D);
const eys = require("./sahte-eys.js")(D, () => AYAR.rol);
const suz = (rows, url) => {
  D_KOLON = new Set(rows.flatMap((r) => Object.keys(r)));
  for (const [k, v] of url.searchParams) {
    if (["select", "order", "limit", "offset", "or"].includes(k) || k.includes(".")) continue;
    if (!(D_KOLON.has(k))) continue; // sahte veride hiç olmayan kolon: süzme
    if (v.startsWith("eq.")) rows = rows.filter((r) => String(r[k] ?? "") === v.slice(3));
    else if (v.startsWith("neq.")) rows = rows.filter((r) => String(r[k] ?? "") !== v.slice(4));
    else if (v.startsWith("in.(")) { const s = v.slice(4, -1).split(",").map((x) => x.replace(/"/g, "")); rows = rows.filter((r) => s.includes(String(r[k] ?? ""))); }
    else if (v.startsWith("not.in.(")) { const s = v.slice(8, -1).split(","); rows = rows.filter((r) => !s.includes(String(r[k] ?? ""))); }
    else if (/\/(ik_|makine|saha_|eys_|montaj_isi)/.test(url.pathname) && v === "is.null") rows = rows.filter((r) => r[k] == null);
    else if (/\/(ik_|makine|saha_|eys_|montaj_isi)/.test(url.pathname) && v.startsWith("gte.")) rows = rows.filter((r) => String(r[k]) >= v.slice(4));
    else if (/\/(ik_|makine|saha_|eys_|montaj_isi)/.test(url.pathname) && v.startsWith("lte.")) rows = rows.filter((r) => String(r[k]) <= v.slice(4));
    else if (v === "not.is.null") rows = rows.filter((r) => r[k] != null);
  }
  const or = url.searchParams.get("or");
  if (or) { const t = (or.match(/ilike\.%([^%]*)%/) || [])[1]?.toLocaleLowerCase("tr") ?? ""; rows = rows.filter((r) => (r.kod + " " + r.ad).toLocaleLowerCase("tr").includes(t)); }
  return rows;
};
http.createServer((q, r) => {
  let body = "";
  q.on("data", (c) => (body += c));
  q.on("end", () => {
    const url = new URL(q.url, "http://x"), m = q.method, yol = url.pathname, tb = yol.split("/").pop();
    const yaz = (kod, b) => { r.writeHead(kod, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }); r.end(JSON.stringify(b)); };
    if (m === "OPTIONS") return yaz(200, {});
    if (yol === "/__log") return yaz(200, log);
    if (m !== "GET") log.push(m + " " + yol.replace(/^\/(rest|storage)\/v1\//, "") + " " + body.slice(0, 1500));
    if (yol.endsWith("/auth/v1/signup")) { const a = JSON.parse(body); D.kayit = a; return yaz(200, { id: "yeni", aud: "authenticated", email: a.email, user_metadata: a.data }); }
    if (yol === "/__kayit") return yaz(200, D.kayit ?? null);
    if (yol.includes("/auth/v1/user")) return yaz(200, { id: "u1", aud: "authenticated", email: "a@b.c", role: "authenticated" });
    if (yol.startsWith("/storage/v1/object/upload/sign/")) return m === "POST" ? yaz(200, { url: yol.replace("/storage/v1", "") + "?token=sahte" }) : yaz(200, { Key: yol });
    if (yol.startsWith("/storage/v1/object/sign/")) return yaz(200, (JSON.parse(body || "{}").paths || []).map((p) => ({ path: p, signedURL: `/object/sign/dosyalar/${p}?token=sahte`, error: null })));
    if (yol.startsWith("/storage/")) return yaz(200, {});
    // Başka bir kullanıcının işlemini taklit eder: yeni olay kaydı ekler ve bir işin adını değiştirir (canlı güncelleme testi).
    if (yol === "/__olay") { D.olay.unshift({ id: 9000 + D.olay.length, siparis_id: 3, at: new Date().toISOString(), tip: "miktar", kisi_id: 2 }); const ad = url.searchParams.get("ad"); if (ad) D.satis_liste[2].bayi = ad; return yaz(200, { n: D.olay[0].id }); }
    if (yol === "/__rol") { AYAR.rol = url.searchParams.get("rol") || "yonetici"; if (url.searchParams.get("kisi")) D.kisi[0].rol = AYAR.rol; if (url.searchParams.get("bos")) { D.ik_personel = []; D.ik_ayar = []; D.saha_dosya = []; D.makine_plan = []; D.ik_olay = []; } return yaz(200, AYAR); }
    if (yol.includes("/rpc/kisi_id")) return yaz(200, 1);
    if (yol.endsWith("/rpc/rol")) return yaz(200, AYAR.rol);
    if (yol.endsWith("/rpc/yetkili")) return yaz(200, AYAR.rol !== "usta");
    // Plan hücresi: gerçek fonksiyon gibi kaydı değiştirir, böylece sayfa yenilenince yeni değer görünür.
    if (yol.endsWith("/rpc/plan_yaz")) {
      if (!["yonetici", "sevkiyat", "montaj"].includes(AYAR.rol)) return yaz(400, { message: "Yetki yok" });
      const a = JSON.parse(body || "{}"), d = (a.p_deger ?? "").trim() || null;
      if (a.p_alan === "proje_turu" || a.p_alan === "aciklama") { const x = D.siparis.find((y) => y.id === a.p_siparis); if (!x) return yaz(400, { message: "Sipariş bulunamadı" }); x[a.p_alan] = d; return yaz(200, { ok: true }); }
      const mj = D.montaj_isi.find((y) => y.siparis_id === a.p_siparis); if (!mj) return yaz(400, { message: "Montaj kaydı yok" });
      if (a.p_alan === "ekip") { mj.ekip_id = d ? +d : null; mj.ekip = d ? { ad: D.ekip.find((e) => e.id === +d)?.ad } : null; } else mj[a.p_alan] = d;
      return yaz(200, { ok: true });
    }
    // Üretim Planı: kartın parçalarını gerçek fonksiyon gibi böler ve taşır.
    if (yol.endsWith("/rpc/plan_tasi")) {
      if (!["yonetici", "uretim_mudur"].includes(AYAR.rol)) return yaz(400, { message: "Yetki yok" });
      const a = JSON.parse(body || "{}");
      const k = D.plan_kart.find((x) => x.kalem_id === a.p_kalem && x.bolum_id === a.p_bolum && x.sira === a.p_sira && x.plan_gun === (a.p_kaynak ?? null));
      if (!k) return yaz(400, { message: "Taşınacak parça kalmadı, sayfayı yenile" });
      const n = Math.min(a.p_adet, k.adet);
      const h = D.plan_kart.find((x) => x.kalem_id === a.p_kalem && x.bolum_id === a.p_bolum && x.sira === a.p_sira && x.plan_gun === (a.p_hedef ?? null));
      if (h) h.adet += n; else D.plan_kart.push({ ...k, plan_gun: a.p_hedef ?? null, adet: n });
      k.adet -= n; if (k.adet === 0) D.plan_kart.splice(D.plan_kart.indexOf(k), 1);
      return yaz(200, { ok: true, adet: n });
    }
    // Stok işi: ürünün rotası kadar kart açar (ilk adım seçilen güne, kalanı havuza).
    if (yol.endsWith("/rpc/stok_isi_ac")) {
      if (!["yonetici", "uretim_mudur"].includes(AYAR.rol)) return yaz(400, { message: "Yetki yok" });
      const a = JSON.parse(body || "{}"), u = D.urun.find((x) => x.id === a.p_urun), R = D.urun_rota.filter((r) => r.urun_id === a.p_urun);
      if (!u || !R.length) return yaz(400, { message: "Ürün kartında rota yok" });
      AYAR.stk = (AYAR.stk ?? 0) + 1; const no = "STK-" + String(AYAR.stk).padStart(4, "0"), sid = 9000 + AYAR.stk, kid = 9000 + AYAR.stk;
      const n = a.p_adet <= 100 ? a.p_adet : 1;
      for (const r of R) D.plan_kart.push({ kalem_id: kid, bolum_id: r.bolum_id, sira: r.sira, plan_gun: r.sira === R[0].sira ? a.p_plan_gun ?? null : null, siparis_id: sid, no, katalog: u.katalog, termin: null, urun_kod: u.kod, urun: u.ad, adet: n, calisiyor: false, tur: "stok" });
      return yaz(200, { ok: true, id: sid, no, parca: n });
    }
    if (yol.endsWith("/rpc/stoktan_karsila")) {
      if (!["yonetici", "uretim_mudur"].includes(AYAR.rol)) return yaz(400, { message: "Yetki yok" });
      const a = JSON.parse(body || "{}"), L = D.plan_kart.filter((x) => x.kalem_id === a.p_kalem);
      const n = Math.min(a.p_adet, L[0]?.stok_bos ?? 0); if (!n) return yaz(400, { message: "Depoda stoğu yok" });
      for (const x of L) { x.adet -= n; x.stok_bos -= n; }
      for (let i = D.plan_kart.length - 1; i >= 0; i--) if (D.plan_kart[i].adet <= 0) D.plan_kart.splice(i, 1);
      return yaz(200, { ok: true, adet: n });
    }
    if (yol.endsWith("/rpc/hakedis_fiyatlar")) return yaz(200, D.fiyat_satir.map((x) => ({ urun_id: x.urun_id, birim_fiyat: x.birim_fiyat })));
    if (yol.endsWith("/rpc/hesap_bekleyen")) return AYAR.rol === "yonetici" ? yaz(200, D.hesap_bekleyen) : yaz(400, { message: "Yetki yok" });
    // Mesajlar: tek kişi gözünden basit kanal ve mesaj deposu.
    if (yol.endsWith("/rpc/montaj_ziyaret_kaydet")) { const a = JSON.parse(body); let yedek = 0;
      for (const k of a.p_kalemler) { const d = D.montaj_kalem_durum.find((x) => x.kalem_id === k.kalem); if (!d) return yaz(400, { message: "Kalem bu siparişte yok" }); if (d.takilan + k.takilan > d.miktar) return yaz(400, { message: "Takılan adet sipariş adedini geçiyor: X" }); d.takilan += k.takilan; d.hasarli += k.hasarli; d.gelmeyen += k.gelmeyen; yedek += k.hasarli; }
      const ek = a.p_ek || {}, sa = (v) => (v ? v + ":00" : null); if (ek.baslama && ek.bitis && ek.bitis < ek.baslama) return yaz(400, { message: "Saatler sırayla olmalı" });
      D.montaj_ziyaret.push({ id: D.montaj_ziyaret.length + 1, siparis_id: a.p_siparis, gun: a.p_gun, notu: a.p_not || null, ekip: { ad: "EKİP 1" }, kisi: { ad: "OSMAN G" }, montaj_ziyaret_kalem: a.p_kalemler.map((k) => ({ ...k, kalem_id: k.kalem })),
        arac_id: +ek.arac || null, arac: (D.arac || []).find((x) => String(x.id) === ek.arac) || null, kisi_sayisi: +ek.kisi || null, cikis: sa(ek.cikis), baslama: sa(ek.baslama), bitis: sa(ek.bitis), donus: sa(ek.donus) });
      return yaz(200, { ok: true, yedek, tamam: D.montaj_kalem_durum.filter((x) => x.siparis_id === a.p_siparis).every((x) => x.takilan >= x.miktar) }); }
    if (yol.endsWith("/rpc/mesaj_ozet")) return yaz(200, D.mesaj_kanal.map((k) => { const M = D.mesaj.filter((m) => m.kanal_id === k.id), s = M.at(-1); return { kanal_id: k.id, tur: k.tur, ad: k.ad, siparis_id: k.siparis_id ?? null, son_at: s?.at ?? k.son_at, son_metin: s?.metin ?? null, son_kim: s ? D.kisi.find((x) => x.id === s.kisi_id)?.ad ?? null : null, okunmamis: M.filter((m) => m.kisi_id !== 1 && m.at > (k.okundu ?? "")).length }; }));
    if (yol.endsWith("/rpc/mesaj_gonder")) { const a = JSON.parse(body || "{}"); D.mesaj.push({ id: D.mesaj.length + 1, kanal_id: a.p_kanal, kisi_id: 1, metin: a.p_metin, at: new Date().toISOString() }); return yaz(200, { ok: true }); }
    if (yol.endsWith("/rpc/mesaj_okundu")) { const a = JSON.parse(body || "{}"); const k = D.mesaj_kanal.find((x) => x.id === a.p_kanal); if (k) k.okundu = new Date().toISOString(); return yaz(204, null); }
    if (yol.endsWith("/rpc/mesaj_siparis_kanal")) { const a = JSON.parse(body || "{}"); let k = D.mesaj_kanal.find((x) => x.siparis_id === a.p_siparis); if (!k) { k = { id: D.mesaj_kanal.length + 1, tur: "siparis", ad: D.satis_liste.find((x) => x.siparis_id === a.p_siparis)?.no ?? "SIP", siparis_id: a.p_siparis, son_at: new Date().toISOString() }; D.mesaj_kanal.push(k); } return yaz(200, k.id); }
    if (yol.endsWith("/rpc/mesaj_ozel_kanal")) { const a = JSON.parse(body || "{}"); const ad = D.kisi.find((x) => x.id === a.p_kisi)?.ad ?? "?"; let k = D.mesaj_kanal.find((x) => x.tur === "ozel" && x.ad === ad); if (!k) { k = { id: D.mesaj_kanal.length + 1, tur: "ozel", ad, son_at: new Date().toISOString() }; D.mesaj_kanal.push(k); } return yaz(200, k.id); }
    if (yol.endsWith("/rpc/bildirim_okundu")) { D.bildirim = []; return yaz(204, null); }
    if (yol.endsWith("/rpc/kullanicilar")) return yaz(200, D.kisi.map((k) => ({ id: k.id, ad: k.ad, rol: k.rol, yetki: k.yetki ?? [], aktif: k.aktif, auth_id: k.auth_id ?? null, eposta: k.auth_id ? (k.eposta ?? "osman@ornek.com") : null, son_giris: k.auth_id ? new Date().toISOString() : null })));
    if (yol.endsWith("/rpc/hesap_durumum")) return yaz(200, "bekliyor");
    if (yol.endsWith("/rpc/hesap_onayla")) {
      const a = JSON.parse(body); const b = D.hesap_bekleyen.find((x) => x.auth_id === a.p_auth);
      if (!a.p_rol) return yaz(400, { message: "Rol seç" });
      if (!b?.dogrulandi) return yaz(400, { message: "E-posta doğrulanmadı: kişi e-postasındaki bağlantıya basmalı" });
      D.hesap_bekleyen = D.hesap_bekleyen.filter((x) => x !== b);
      if (a.p_kisi_id) Object.assign(D.kisi.find((k) => k.id === a.p_kisi_id), { auth_id: a.p_auth, eposta: b.eposta, rol: a.p_rol, yetki: a.p_yetki });
      else D.kisi.push({ id: 50 + D.kisi.length, auth_id: a.p_auth, eposta: b.eposta, ad: a.p_ad, rol: a.p_rol, yetki: a.p_yetki, aktif: true });
      return yaz(200, 1);
    }
    if (yol.endsWith("/rpc/hesap_reddet")) { const a = JSON.parse(body); D.hesap_bekleyen = D.hesap_bekleyen.filter((x) => x.auth_id !== a.p_auth); return yaz(200, null); }
    if (yol.endsWith("/rpc/kullanici_guncelle")) {
      const a = JSON.parse(body); if (a.p_kisi_id === 1) return yaz(400, { message: "Kendi rolünü ya da durumunu değiştiremezsin" });
      Object.assign(D.kisi.find((k) => k.id === a.p_kisi_id), { rol: a.p_rol, yetki: a.p_yetki, aktif: a.p_aktif }); return yaz(200, null);
    }
    if (yol.endsWith("/rpc/istasyon_listesi_aktar")) {
      if (!["yonetici", "satis"].includes(AYAR.rol)) return yaz(400, { message: "Yetki yok" });
      const a = JSON.parse(body || "{}"), L = a.p_satirlar || []; let yeni = 0, es = 0;
      for (const x of L) { const b = D.bayi.find((y) => y.uhk_kodu && y.uhk_kodu === x.uhk); if (b) { es++; continue; } yeni++; D.bayi.push({ id: 5000 + D.bayi.length, ad: x.ad.toUpperCase(), musteri_id: /sunpet/i.test(x.tip) ? 3 : 1, uhk_kodu: x.uhk, bayi_kodu: x.bayi_kodu, il: x.il, ilce: x.ilce, adres: x.adres }); }
      return yaz(200, { ok: true, yeni, guncellenen: 0, eslesen: es });
    }
    if (yol.endsWith("/rpc/stok_takip_ayarla")) {
      if (!["yonetici", "uretim_mudur", "sevkiyat"].includes(AYAR.rol)) return yaz(400, { message: "Yetki yok" });
      const a = JSON.parse(body || "{}"), u = D.depo_urun.find((x) => x.urun_id === a.p_urun); if (!u) return yaz(400, { message: "Ürün bulunamadı" });
      u.takip = a.p_en_az != null; u.en_az = a.p_en_az == null ? null : Number(a.p_en_az);
      return yaz(200, { ok: true, takip: u.takip });
    }
    if (yol.endsWith("/rpc/hazir_stok_islem")) {
      if (!["yonetici", "uretim_mudur", "sevkiyat"].includes(AYAR.rol)) return yaz(400, { message: "Yetki yok" });
      const a = JSON.parse(body || "{}"); let u = D.depo_urun.find((x) => x.urun_id === a.p_urun);
      if (!u) { const k = D.urun.find((x) => x.id === a.p_urun); if (!k) return yaz(400, { message: "Ürün bulunamadı" }); u = { urun_id: k.id, kod: k.kod, ad: k.ad, katalog: k.katalog, tur: k.tur ?? "uretim", birim: "adet", eldeki: 0, ayrilan: 0, uretimde: 0, isler: null, takip: false, en_az: null, kullanim_90: 0 }; D.depo_urun.push(u); }
      const m = Number(a.p_miktar), f = a.p_tip === "giris" ? m : m - u.eldeki; u.eldeki += f;
      D.stok_hareket.unshift({ id: D.stok_hareket.length + 1, urun_id: u.urun_id, tip: a.p_tip, miktar: m, fark: f, at: new Date().toISOString(), urun: { kod: u.kod, ad: u.ad, birim: "adet" }, kisi: { ad: "TEST" } });
      return yaz(200, { ok: true, eldeki: u.eldeki });
    }
    if (yol.endsWith("/rpc/masa_karar_ekle")) {
      if (!["yonetici", "uretim_mudur"].includes(AYAR.rol)) return yaz(400, { message: "Yetki yok" });
      const a = JSON.parse(body || "{}");
      D.masa_karar.push({ id: D.masa_karar.length + 1, hafta: a.p_hafta, metin: a.p_metin, sorumlu: a.p_sorumlu, tarih: a.p_tarih, durum: "acik" });
      return yaz(200, { ok: true });
    }
    if (yol.endsWith("/rpc/masa_karar_durum")) {
      const a = JSON.parse(body || "{}"), k = D.masa_karar.find((x) => x.id === a.p_karar); if (k) k.durum = a.p_durum;
      return yaz(200, { ok: true });
    }
    if (yol.endsWith("/rpc/stok_isi_iptal")) {
      const a = JSON.parse(body || "{}");
      for (let i = D.plan_kart.length - 1; i >= 0; i--) if (D.plan_kart[i].siparis_id === a.p_siparis) D.plan_kart.splice(i, 1);
      return yaz(200, { ok: true });
    }
    if (yol.endsWith("/rpc/ik_kisiler")) return yaz(200, D.ik_personel.filter((p) => !p.cikis && (AYAR.rol !== "usta" || p.bolum_id === 2) && (AYAR.rol !== "montaj" || p.yer === "saha")));
    { const r = eys(m, tb, yol, body, url); if (r) return yaz(r[0], r[1]); }
    if (yol.includes("/rpc/")) return body.includes("HATA") ? yaz(400, { message: "Yetki yok" }) : yaz(200, {});
    if (m === "POST" && tb === "siparis") return body.includes("DUP") ? yaz(409, { code: "23505", message: "dup" }) : yaz(200, { id: 3 });
    if (m === "POST" && tb === "musteri") return yaz(200, { id: 77 });
    if (m !== "GET") return (q.headers.accept || "").includes("vnd.pgrst.object") ? yaz(200, { id: 900 }) : yaz(200, (q.headers.prefer || "").includes("return=representation") ? [{ id: 1 }] : []);
    const rows = suz(D[tb] || [], url);
    if ((q.headers.accept || "").includes("vnd.pgrst.object")) return rows[0] ? yaz(200, rows[0]) : yaz(406, { code: "PGRST116", message: "no rows" });
    yaz(200, rows);
  });
}).listen(9999);
