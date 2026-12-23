// Sahte Supabase'in makine, saha dosyası ve kalite verisi. İsimler uydurmadır. Kurallar supabase/migrations/20261223200000_eys.sql'in özetidir;
// asıl kurallar yerel Postgres'te denenir.
module.exports = (D, rol) => {
  const bugun = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }), g = (n) => new Date(Date.parse(bugun) + n * 86400000).toISOString().slice(0, 10);
  const KISA = { "İş Sözleşmesi": "Sözleşme", "KVKK Aydınlatma": "KVKK", "Görev Tanımı Tebliği": "Görev", "KKD ve Zimmet Tutanağı": "Zimmet", "Muayene Uygunluğu": "Muayene", "Temel İSG Eğitimi": "İSG", "Yüksekte Çalışma": "Yüksekte", "PO Pasaportu": "PO", "Zone Eğitimi": "Zone", "OPET Belgesi": "OPET", "Mesleki Yeterlilik": "MYK" };
  D.ik_belge_tur.push({ id: 20, ad: "Kaynakçı Belgesi", grup: "secg", zorunlu: "istege", sureli: true, dosya: true, marka: null, sira: 28 }, { id: 21, ad: "Kaynakçı Altı Aylık Teyidi", grup: "secg", zorunlu: "istege", sureli: true, dosya: true, marka: null, sira: 29 });
  for (const t of D.ik_belge_tur) { t.kisa = t.id === 20 ? "Kaynak" : t.id === 21 ? "Teyit" : KISA[t.ad] ?? null; t.sutun = t.id >= 20 || t.ad === "Mesleki Yeterlilik" ? "meslek" : t.grup; }
  for (const [p, a, b] of [[1, 400, 90], [11, 300, 12]]) D.ik_belge.push({ id: 900 + p, personel_id: p, tur_id: 20, alindi: "2026-01-10", bitis: g(a), yol: null }, { id: 920 + p, personel_id: p, tur_id: 21, alindi: "2026-07-10", bitis: g(b), yol: null });
  D.makine = [["Mitsubishi lazer", 1], ["Makas 6500 mm", 1], ["CNC router", 1], ["Daire testere", 1], ["Abkant 4 m · Safan Darley", 2], ["Abkant 6 m", 2], ["HP Latex R2000", 10], ["Toz boyama", 9], ["Eksantrik pres", 10], ["Forklift", null, "destek"], ["Dijital kumpas", null, "olcu"]].map(([ad, b, tur], i) => ({ id: i + 1, ad, tur: tur ?? "uretim", bolum_id: b, marka: null, model: null, demirbas_kodu: null, konum: null, seri_no: null, durum: i === 8 ? "arizali" : "calisiyor" }));
  D.makine_plan = [[1, "Dış servis bakımı", "ay6", "dis", 2, 4], [2, "Bıçak kontrolü", "ay", "ic", 5, 1], [3, "Filtre değişimi", "hafta", "ic", 1, 1.5], [5, "Üç aylık bakım", "ay3", "ic", 0, 2], [6, "Yağlama", "ay", "ic", -3, 1], [7, "Kafa temizliği", "hafta", "ic", 3, 1], [10, "Periyodik kontrol", "yil", "yasal", 6, 2]].map(([m, ad, tekrar, kim, n, saat], i) => ({ id: i + 1, makine_id: m, ad, tekrar, kim, sonraki: g(n), saat }));
  D.makine_ariza = [{ id: 2, makine_id: 9, durdu: true, neden: "mekanik", aciklama: "Kavrama kaçırıyor", bildiren_id: 1, acildi_at: g(-4) + "T09:00:00Z", parca: "Kavrama balatası", parca_gun: g(3), kapandi_at: null, cozum: null, durus_saat: null }, { id: 1, makine_id: 5, durdu: true, neden: "elektrik", aciklama: "Ayak pedalı kablosu koptu", bildiren_id: 1, acildi_at: g(-12) + "T09:00:00Z", parca: null, parca_gun: null, kapandi_at: g(-12) + "T11:00:00Z", cozum: "Kablo değişti", durus_saat: 1.5 }];
  D.makine_bakim = [{ id: 1, makine_id: 5, plan_id: 4, ad: "Üç aylık bakım", kim: "ic", tarih: g(-90), yapilan: "Yağ ve filtre", saat: 2, yapan: "Bakım" }];
  D.makine_gunluk = [1, 2, 3, 6].map((m) => ({ makine_id: m, gun: bugun, tamam: true, kisi_id: 1 }));
  D.makine_dosya = [1, 2, 3, 5].flatMap((m) => [{ id: m * 10, makine_id: m, tip: "talimat", ad: "Kullanma Talimatı", yol: `makine/${m}/a.pdf`, bitis: null }, { id: m * 10 + 1, makine_id: m, tip: "risk", ad: "Risk", yol: `makine/${m}/b.pdf`, bitis: g(m === 3 ? 20 : 900) }]);
  D.makine_yetki = [[6, 3, 3, 1], [6, 1, 2, 1], [7, 5, 1, 0], [3, 5, 3, 1], [1, 5, 2, 1]].map(([p, m, s, o]) => ({ personel_id: p, makine_id: m, seviye: s, onay_at: o ? "2026-05-02T08:00:00Z" : null }));
  D.ik_zimmet = [{ id: 1, personel_id: 2, ad: "Emniyet Kemeri", verildi: "2026-03-01", yenileme: g(-5), iade: null }, { id: 2, personel_id: 2, ad: "Baret", verildi: "2026-03-01", yenileme: null, iade: null }];
  D.ik_belge_eski = [{ id: 1, personel_id: 2, tur_id: 13, alindi: "2024-02-01", bitis: "2026-02-01", yol: null }];
  D.ik_okuma = [1, 2, 3, 4, 5].map((p) => ({ dokuman_id: 2, personel_id: p, tarih: "2026-12-02" }));
  for (const d of D.ik_dokuman) { d.herkes = d.durum === "yururlukte"; d.yol = null; d.rev = "00"; }
  for (const o of D.ik_olay) Object.assign(o, { karar: null, siparis_id: null, makine_id: null, foto: null, siparis: null, makine: null });
  D.ik_olay.push({ id: 3, tur: "uygunsuzluk", zaman: g(-1) + "T09:00:00Z", yer: null, aciklama: "Raf ayağı 4 mm kısa kesilmiş", ekip_id: null, siparis_id: 1, makine_id: null, duzeltme: null, sorumlu: null, son_gun: null, kapandi_at: null, karar: null, foto: null, bildiren: { ad: "DERYA" }, siparis: { no: "SIP-15826" }, makine: null });
  D.eys_madde = [["5.2", "Politika", ["9001", "14001", "45001"], "Doküman", "/ik/dokuman", "kismen", "Kalite kültürü eklenecek"], ["7.1", "Makine, bakım, ölçü aletleri", ["9001"], "Makine kartı", "/makine", "kismen", "Planlar girilecek"], ["8.3", "Tasarım kontrolü", ["9001"], "Sipariş", "/satis", "yok", "Kural yazılacak"], ["10", "Düzeltici faaliyet", ["9001", "14001", "45001"], "Olay ve Kalite", "/ik/olay", "var", null], ["6.1", "Kaynakçı belgeleri", ["15085"], "Personel kartı", "/ik/personel", "kismen", null]].map(([madde, istenen, standart, kanit, yol, durum, notu], i) => ({ id: i + 1, madde, istenen, standart, kanit, yol, durum, notu, sira: i }));
  D.saha_dosya = []; D.saha_ek = [];
  const m0 = D.montaj_isi[0], s0 = m0.siparis_id;
  for (const m of D.montaj_isi) { m.durum ??= "planlandi"; Object.assign(m.siparis, { acan_id: 1, sorumlu_id: null, katalog: "OPET Kurumsal Kimlik" }); }
  if (!m0.ekip_id) m0.ekip_id = 1;
  for (const m of D.montaj_isi) { const s = D.siparis.find((x) => x.id === m.siparis_id); if (s) Object.assign(s, { teslim: "montajli", katalog: s.katalog ?? "OPET Kurumsal Kimlik", acan_id: s.acan_id ?? 1, sorumlu_id: null, bayi_id: s.bayi_id ?? 1, bayi: { ad: "KIZILAY İSTASYONU 3", il: "ANKARA", ilce: "ÇANKAYA", adres: "Atatürk Bulvarı 1", yetkili: "Yetkili Kişi", telefon: "0500 000 00 00", musteri: { ad: "OPET PETROLCÜLÜK A.Ş." } } }); }
  const ekip = (sid) => { const m = D.montaj_isi.find((x) => x.siparis_id === sid); return D.ik_personel.filter((p) => p.yer === "saha" && p.ekip_id === m?.ekip_id).map((p) => ({ id: p.id, ad: p.ad, gorev: p.gorev, eksik: D.ik_belge_tur.filter((t) => t.grup === "secg" && ((!t.marka && ["hepsi", "saha"].includes(t.zorunlu)) || t.marka === "OPET")).filter((t) => { const b = D.ik_belge.find((x) => x.personel_id === p.id && x.tur_id === t.id); return !b || (t.sureli && (!b.bitis || b.bitis < m.randevu)); }).map((t) => t.ad) })); };
  const dosya = (sid) => D.saha_dosya.find((d) => d.siparis_id === sid), hata = (m) => [400, { message: m }], tamam = [200, { ok: true }];
  const yeni = { "saha_ek": 1, "makine_plan": 1, "makine": 1, "ik_olay": 1, "makine_gunluk": 1, "ik_zimmet": 1, "makine_dosya": 1, "ik_okuma": 1 };
  D.sahaSiparis = s0;
  return (m, tb, yol, body, url) => {
    const a = body && /^[{[]/.test(body) ? JSON.parse(body) : {};
    // Testin kendisi çağırır: ekipte süresi dolan OPET belgesi yenilenmiş olur.
    if (tb === "__belge") { for (const x of D.ik_belge) if (x.tur_id === 17) x.bitis = g(300); return tamam; }
    if (tb === "__onayli") { D.saha_dosya = D.montaj_isi.map((x) => ({ siparis_id: x.siparis_id, durum: "onayli", cevap: {}, imza: [] })); return tamam; }
    if (yol.includes("/rpc/")) {
      if (tb === "eys_sayac") return [200, { bugun: 2, olay: D.ik_olay.filter((o) => !o.kapandi_at && !o.karar && !o.duzeltme).length, saha: 1, makine: D.makine.filter((x) => x.durum === "arizali").length }];
      if (tb === "saha_ekip") return [200, ekip(a.p_siparis)];
      if (tb === "saha_ekip_ozet") return [200, D.montaj_isi.filter((x) => x.randevu && ekip(x.siparis_id).length).map((x) => ({ siparis_id: x.siparis_id, kisi: ekip(x.siparis_id).length, eksik: ekip(x.siparis_id).filter((e) => e.eksik.length).length }))];
      if (tb === "makine_yetkililer") return [200, D.makine_yetki.map((y) => ({ ...y, ad: D.ik_personel.find((p) => p.id === y.personel_id)?.ad, onayli: !!y.onay_at })).filter((y) => y.ad)];
      if (tb === "saha_yaz") { if (!["yonetici", "satis"].includes(rol())) return hata("Yetki yok"); let d = dosya(a.p_siparis); if (!d) D.saha_dosya.push((d = { siparis_id: a.p_siparis, durum: "taslak", imza: [], gonderen_id: null, gonderildi_at: null, onaylayan_id: null, onay_at: null, geri_sebep: null, risk: null, risk_at: null, basladi_at: null, kapandi_at: null, kapanis: null })); if (d.durum !== "taslak") return hata("Dosya onayda ya da onaylı"); d.cevap = a.p_cevap; return tamam; }
      const d = dosya(a.p_siparis), simdi = new Date().toISOString();
      if (tb === "saha_gonder") { if (ekip(a.p_siparis).some((e) => e.eksik.length)) return hata("Ekipte belgesi eksik kişi var"); Object.assign(d, { durum: "onayda", imza: a.p_imza, gonderen_id: 1, gonderildi_at: simdi, geri_sebep: null }); return tamam; }
      if (tb === "saha_karar") { if (!["yonetici", "ik"].includes(rol())) return hata("Yetki yok"); Object.assign(d, a.p_onay ? { durum: "onayli", onaylayan_id: 1, onay_at: simdi } : { durum: "taslak", geri_sebep: a.p_sebep }); return tamam; }
      if (tb === "saha_risk") { Object.assign(d, { risk: a.p_risk, risk_at: simdi }); return tamam; }
      if (tb === "saha_basla") { if (d.imza.some((i) => !D.saha_ek.some((e) => e.tip === "imza" && e.kod === i.kod))) return hata("İmzalı kâğıtların fotoğrafı eksik"); Object.assign(d, { durum: "sahada", basladi_at: simdi }); return tamam; }
      if (tb === "saha_kapat") { Object.assign(d, { durum: "kapandi", kapandi_at: simdi, kapanis: a.p_kapanis }); return tamam; }
      if (tb === "makine_ariza_bildir") { const r = a.p_durdu || a.p_neden === "koruma"; D.makine_ariza.unshift({ id: 50 + D.makine_ariza.length, makine_id: a.p_makine, durdu: r, neden: a.p_neden, aciklama: a.p_aciklama, bildiren_id: 1, acildi_at: simdi, kapandi_at: null }); if (r) D.makine.find((x) => x.id === a.p_makine).durum = "arizali"; return tamam; }
      if (tb === "makine_bakim_bitir") { const p = D.makine_plan.find((x) => x.id === a.p_plan); D.makine_bakim.unshift({ id: 90, makine_id: p.makine_id, ad: p.ad, kim: p.kim, tarih: a.p_tarih, yapilan: a.p_yapilan, saat: a.p_saat, yapan: a.p_yapan }); p.sonraki = g(90); return tamam; }
      return null;
    }
    if (m === "POST" && yeni[tb]) { for (const x of [].concat(a)) D[tb].push({ id: 700 + D[tb].length, at: new Date().toISOString(), ...x, ...(tb === "ik_olay" ? { kapandi_at: null, karar: null, duzeltme: null, siparis: null, makine: null, bildiren: { ad: "OSMAN G" } } : {}) }); return [201, []]; }
    if (m === "PATCH" && ["makine_plan", "ik_olay", "eys_madde"].includes(tb)) { const x = D[tb].find((y) => "eq." + y.id === url.searchParams.get("id")); if (x) Object.assign(x, a); return [200, x ? [{ id: x.id }] : []]; }
    if (m === "DELETE" && tb === "saha_ek") { const L = (url.searchParams.get("id") || "").slice(4, -1).split(",").map(Number); D.saha_ek = D.saha_ek.filter((e) => !L.includes(e.id)); return [200, []]; }
    return null;
  };
};
