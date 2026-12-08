// Sahte Supabase: akış testinde gerçek veritabanı yerine kullanılır (port 9999).
const http = require("http");
const log = [];
const D = {
  musteri: [
    { id: 1, ad: "OPET PETROLCÜLÜK A.Ş.", ust_musteri_id: null, vergi_dairesi: "Kavaklıdere", vergi_no: "123", fatura_adresi: "Söğütözü" },
    { id: 2, ad: "SUNPET", ust_musteri_id: 1 },
    { id: 3, ad: "BSH SIEMENS", ust_musteri_id: null },
  ],
  bayi: [{ id: 10, ad: "KIZILAY İSTASYONU 3", musteri_id: 1, il: "ANKARA", ilce: "ÇANKAYA", adres: "Atatürk Bulvarı 112", yetkili: "Ali Veli", telefon: "0532" }],
  urun: [
    { id: 100, kod: "OP0003", ad: "SERGİ STANDI 3", katalog: "OPET Market", birim: "adet", tur: "uretim" },
    { id: 101, kod: "OP0011", ad: "DUVAR ÜNİTESİ", katalog: "OPET Market", birim: "adet", tur: "uretim" },
    ...["KASA BANKOSU", "ORTA GONDOL 120", "ORTA GONDOL 90", "KAHVE ÜNİTESİ", "SOĞUTUCU ÇERÇEVESİ", "GAZETELİK", "DUVAR RAFI 5 KATLI", "KÖŞE DOLGU PANELİ", "TEZGAH ALTI DOLAP", "IŞIKLI KUTU HARF", "FİYAT ETİKET RAYI", "ÇÖP KUTUSU ÜNİTESİ"].map((ad, i) => ({ id: 110 + i, kod: "OP" + String(20 + i).padStart(4, "0"), ad, katalog: "OPET Market", birim: "adet", tur: "uretim" })),
    { id: 140, kod: "OPH001", ad: "MARKET MONTAJ BEDELİ", katalog: "OPET Market", birim: "adet", tur: "hizmet" },
    { id: 141, kod: "OPH002", ad: "ŞEHİR DIŞI NAKLİYE", katalog: "OPET Market", birim: "adet", tur: "hizmet" },
    { id: 200, kod: "KK0101", ad: "FİYAT PANOSU", katalog: "OPET Kurumsal Kimlik", birim: "adet", tur: "uretim" },
  ],
  siparis: [{ id: 1, no: "SIP-15826", sorumlu: { ad: "ŞEYMA" } }, { id: 2, sorumlu: { ad: "EDA" } }, { id: 3, sorumlu: { ad: "ŞEYMA" } }, { id: 6, sorumlu: { ad: "EDA" } }],
  satis_liste: [
    { siparis_id: 1, no: "SIP-15826", bayi: "KIZILAY İSTASYONU 3", il: "ANKARA", kategori: "OPET Market", teslim: "montajli", asama: "montaj", termin: "2026-12-05", yetkili: "ALİ VELİ", telefon: "0532 000 00 00", montaj_randevu: "2026-12-04", parca_toplam: 26, parca_hazir: 26 },
    { siparis_id: 2, no: "SIP-15831", bayi: "SÖĞÜT PETROL İMRAHOR", il: "ANKARA", kategori: "OPET Kurumsal Kimlik", teslim: "montajli", asama: "onay", termin: "2026-12-10", yetkili: "MEHMET SÖĞÜT", telefon: "0533 111 11 11" },
    { siparis_id: 3, no: "SIP-15834", bayi: "GÜRBÜZ DTM CEVAHİR AVM", il: "İSTANBUL", kategori: "Siemens", teslim: "montajli", asama: "uretim", termin: "2026-12-19", yetkili: "AYŞE GÜRBÜZ", telefon: "0535 222 22 22", parca_toplam: 14, parca_hazir: 9 },
    { siparis_id: 4, no: "SIP-15838", bayi: "KASAPOĞLU PETROL MANAVGAT", il: "ANTALYA", kategori: "OPET Market", teslim: "montajli", asama: "survey", termin: "2026-12-24", yetkili: "HASAN KASAPOĞLU", telefon: null, survey_durum: "bekliyor" },
    { siparis_id: 5, no: "SIP-15840", bayi: "EKMEKÇİLER 2 PETROL", il: "KASTAMONU", kategori: "OPET Kurumsal Kimlik", teslim: "kargo", asama: "kargo", termin: "2026-12-11", yetkili: "CEM EKMEKÇİ", telefon: "0536 333 33 33", kargo_no: null },
    { siparis_id: 6, no: "SIP-15812", bayi: "ALEV PETROL KURUÇEŞME", il: "KOCAELİ", kategori: "OPET Kurumsal Kimlik", teslim: "montajli", asama: "hakedis", termin: "2026-11-28", yetkili: "ALEV HANIM", telefon: "0537 444 44 44", hakedis_durum: "hazirlanacak" },
    { siparis_id: 7, no: "SIP-15843", bayi: "YEŞİLOVA PETROL", il: "ANKARA", kategori: "OPET Market", teslim: "fabrika", asama: "sevk", termin: null, yetkili: null, telefon: null, parca_toplam: 8, parca_hazir: 8 },
  ],
};
http.createServer((q, r) => {
  let body = "";
  q.on("data", (c) => (body += c));
  q.on("end", () => {
    const u = q.url, m = q.method, tb = u.split("?")[0].split("/").pop();
    const yaz = (kod, b) => { r.writeHead(kod, { "content-type": "application/json" }); r.end(JSON.stringify(b)); };
    if (u.includes("/__log")) return yaz(200, log);
    if (m !== "GET") log.push(m + " " + tb + " " + body.slice(0, 300));
    if (u.includes("/auth/v1/user")) return yaz(200, { id: "u1", aud: "authenticated", email: "a@b.c", role: "authenticated" });
    if (u.includes("/rpc/kisi_id")) return yaz(200, 1);
    if (tb === "kisi") return yaz(200, { id: 1, ad: "OSMAN G", rol: "yonetici" });
    if (m === "POST" && tb === "siparis") return body.includes("DUP") ? yaz(409, { code: "23505", message: "dup" }) : yaz(200, { id: 5 });
    if (m === "POST" && tb === "musteri") return yaz(200, { id: 77 });
    if (m !== "GET") return yaz(200, []);
    yaz(200, D[tb] || []);
  });
}).listen(9999);
