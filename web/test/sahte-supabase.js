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
  siparis: [{ no: "SIP-15826" }],
  satis_liste: [{ siparis_id: 1, no: "SIP-15826", bayi: "KIZILAY İSTASYONU 3", il: "ANKARA", kategori: "OPET Market", asama: "montaj", termin: "2026-11-20" }],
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
