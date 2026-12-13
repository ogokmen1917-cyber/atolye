// Satış modülü akış testi: liste, detay, survey, hakediş, müşteri ve pencereli işlemler. Çalıştırma: test/README.md
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const assert = require("assert");
const KOK = "http://localhost:3111";
(async () => {
  const br = await chromium.launch({ executablePath: process.env.CHROME, args: ["--no-sandbox"] });
  const ctx = await br.newContext({ viewport: { width: 1440, height: 900 }, locale: "tr-TR" });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/404|406/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  const s = { access_token: "h." + Buffer.from(JSON.stringify({ sub: "u1", exp: 4102444800 })).toString("base64url") + ".s", refresh_token: "r", expires_at: 4102444800, expires_in: 99999, token_type: "bearer", user: { id: "u1" } };
  await ctx.addCookies([{ name: "sb-localhost-auth-token", value: "base64-" + Buffer.from(JSON.stringify(s)).toString("base64url"), domain: "localhost", path: "/", httpOnly: true }]);
  const git = async (u, bekle = "main h1") => { await p.goto(KOK + u); await p.waitForSelector(bekle); await p.waitForTimeout(900); };
  const log = async () => (await (await fetch("http://localhost:9999/__log")).json()).join("\n");
  const pencere = () => p.getByRole("dialog");
  const kaydet = async (ad) => { await pencere().getByRole("button", { name: ad, exact: true }).click(); await p.waitForTimeout(1300); };

  // İş listesi ve süzgeçler
  const SATIR = "main [role=table] a[href^='/siparis/']";
  await git("/satis", SATIR);
  const satir = () => p.locator(SATIR).count();
  assert.equal(await satir(), 9, "aktif işlerin hepsi listelenmeli");
  await git("/satis?asama=hakedis", SATIR); assert.equal(await satir(), 2, "aşama süzgeci");
  await git("/satis?sor=%C5%9EEYMA", SATIR); assert.equal(await satir(), 3, "sorumlu süzgeci");
  // tablo başlıkları, kalem ve doküman sayısı, başlıktan sıralama
  await git("/satis", SATIR);
  const T = p.getByRole("table", { name: "Açık siparişler" });
  assert.deepEqual((await T.getByRole("columnheader").allInnerTexts()).map((t) => t.trim()).filter(Boolean), ["Kategori", "Sip No", "Sipariş Adı", "İl", "Açıklama", "Adet", "Doküman", "Sip. Tarihi", "Termin", "Güncel Durum"]);
  const s3 = T.getByRole("row").filter({ hasText: "SIP-15834" }); assert.match(await s3.innerText(), /3 kalem/); assert.match(await s3.innerText(), /\n2\n|\s2\s/);
  await T.getByRole("link", { name: "Sip No" }).click(); await p.waitForURL("**sira=no**"); await p.waitForTimeout(600);
  const nolar = (await T.locator("[role=row] > [role=cell]:nth-child(3)").allInnerTexts()); assert.deepEqual(nolar, [...nolar].sort((a, b) => a.localeCompare(b, "tr", { numeric: true })), "Sip No artan sıralı");
  await T.getByRole("link", { name: "Sip No" }).click(); await p.waitForURL("**yon=azalan**");
  assert.ok(await p.getByRole("navigation", { name: "Aşama" }).getByRole("link", { name: /Hakediş 2/ }).isVisible());
  assert.ok(await T.getByRole("img", { name: "OPET Market" }).first().isVisible());
  await git("/satis?sor=-", SATIR); assert.equal(await satir(), 5, "atanmamış süzgeci");

  // Üretimdeki sipariş: detay bölümleri
  await git("/siparis/3");
  const govde = await p.locator("main").innerText();
  for (const t of ["SIP-15834", "Gürbüz Dtm Cevahir Avm", "Teşhir Standı", "Üretim Çizimi", "Karar Bekliyor", "Ölçü 20 cm uzadı", "Sipariş onaylandı", "Vitrin", "240 × 120 cm", "Ayşe Gürbüz", "Mustafa Kütükçü", "5 parça üretimde"]) assert.ok(govde.includes(t), "detayda olmalı: " + t);
  assert.equal(await p.locator("main img").count(), 1, "survey fotoğrafı görünmeli");
  // Fark kartı onayı
  await p.getByRole("button", { name: "Onayla", exact: true }).click(); await kaydet("Onayla");
  assert.match(await log(), /rpc\/fark_karar .*"p_onay":true/);
  // Ek kalem: ürün arama
  await p.getByRole("button", { name: "Ek Kalem" }).click();
  assert.ok(await pencere().getByRole("group", { name: "Fiyat listesi" }).isVisible(), "Yeni Kayıt'taki ürün penceresi: fiyat listesi seçilebilir");
  await pencere().getByLabel("Ürün ara").fill("kasa"); await p.waitForTimeout(500);
  await pencere().getByRole("checkbox").first().check(); await pencere().getByRole("button", { name: "Devam" }).click();
  await pencere().getByLabel(/miktarı/).fill("2");
  await pencere().getByRole("button", { name: "1 Kalemi Ekle" }).click(); await p.waitForTimeout(900);
  assert.match(await pencere().getByRole("alert").innerText(), /Neden yazman gerekli/, "onaylı siparişte neden zorunlu");
  assert.equal(await pencere().getByLabel(/miktarı/).inputValue(), "2", "hata sonrası yazılan silinmemeli");
  await pencere().locator("#ek-neden").fill("Müşteri ek pano istedi"); await pencere().getByRole("button", { name: "1 Kalemi Ekle" }).click(); await p.waitForTimeout(1300);
  assert.match(await log(), /rpc\/siparis_ek_kalem .*"p_urun":300.*"p_miktar":2/);
  // Sipariş açıklaması
  await p.getByRole("button", { name: "Açıklamayı düzenle" }).click(); await pencere().locator("#i-aciklama").fill("Totem ve saçak yenileme"); await kaydet("Kaydet");
  assert.match(await log(), /rpc\/siparis_aciklama_yaz .*"p_siparis":3,"p_aciklama":"Totem ve saçak yenileme"/);
  // Yetkili düzenle
  await p.getByRole("button", { name: "Düzenle", exact: true }).click(); await pencere().locator("#i-telefon").fill("0555 111 22 33"); await kaydet("Kaydet");
  assert.match(await log(), /PATCH bayi .*0555 111 22 33/);
  // Dosya yükleme: izin, depo, kayıt
  await p.locator("input[type=file]").first().setInputFiles({ name: "yeni cizim.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") });
  await p.waitForTimeout(2500);
  const L1 = await log();
  assert.match(L1, /POST object\/upload\/sign\/dosyalar\/v2\/dosya\/3\//, "yükleme izni istenmeli");
  assert.match(L1, /PUT object\/upload\/sign\/dosyalar\/v2\/dosya\/3\//, "dosya depoya gitmeli");
  assert.match(L1, /POST dosya .*"tip":"cizim".*"surum":2/, "dosya kaydı sürüm 2 olmalı");

  // Aşamaya göre birincil işlem
  await git("/siparis/4"); await p.getByRole("button", { name: "Survey Planla" }).click(); await kaydet("Planla");
  assert.match(await log(), /rpc\/survey_planla .*"p_siparis":4/);
  await git("/siparis/9"); await p.getByRole("button", { name: "Survey Sonucunu Gir" }).click();
  await pencere().getByLabel("1. alan adı").fill("Cephe"); await pencere().getByLabel("1. genişlik cm").fill("300"); await kaydet("Surveyi Tamamla");
  assert.match(await log(), /POST survey_olcu .*"alan":"Cephe".*"genislik_cm":300/); assert.match(await log(), /rpc\/survey_tamamla/);
  await git("/siparis/2"); await p.getByRole("button", { name: "Müşteri Onayını Kaydet" }).click(); await kaydet("Kaydet");
  assert.match(await pencere().getByRole("alert").innerText(), /Onaylayan Kişi gerekli/);
  await pencere().locator("#i-kim").fill("Mehmet Söğüt"); await kaydet("Kaydet");
  assert.match(await log(), /rpc\/musteri_onay_kaydet .*Mehmet Söğüt/);
  assert.ok(await p.getByRole("button", { name: "Çizimci Ata" }).count(), "çizimcisi olmayan montajlı taslakta Çizimci Ata görünmeli");
  await git("/siparis/5"); await p.getByRole("button", { name: "Kargoyu Kapat" }).click(); await pencere().locator("#i-no").fill("HATA-1"); await kaydet("Kargoyu Kapat");
  assert.match(await pencere().getByRole("alert").innerText(), /yetkin yok/, "veritabanı hatası Türkçe gösterilmeli");
  await pencere().locator("#i-no").fill("YK123456"); await kaydet("Kargoyu Kapat");
  assert.match(await log(), /rpc\/kargo_kapat .*YK123456/);
  await git("/siparis/999999", "main"); assert.match(await p.locator("body").innerText(), /bulunamadı|404|not found/i, "olmayan sipariş");

  // Survey, Hakediş, Müşteri
  const li = () => p.locator("main ul > li").count();
  await git("/survey", "main ul > li"); assert.equal(await li(), 1, "bekleyen survey");
  await git("/survey?d=planlandi", "main ul > li"); assert.equal(await li(), 1, "planlanan survey");
  await git("/hakedis", "main [role=table] a"); assert.equal(await p.locator("main [role=table] a").count(), 1);
  await p.getByRole("button", { name: "Gönderildi" }).click(); await pencere().locator("#i-fatura").fill("F-2026-200"); await kaydet("İşaretle");
  assert.match(await log(), /rpc\/hakedis_ilerle .*"p_hakedis":1.*gonderildi.*F-2026-200/);
  await git("/hakedis?d=gonderildi", "main [role=table] a"); assert.ok((await p.locator("main").innerText()).includes("48.500,00 ₺"), "tutar görünmeli");
  await p.getByRole("button", { name: "Ödendi" }).click(); await kaydet("İşaretle");
  assert.match(await log(), /rpc\/hakedis_ilerle .*"p_hakedis":2.*odendi/);
  await git("/musteri"); let mt = await p.locator("main").innerText();
  for (const t of ["Opet Petrolcülük A.Ş.", "istasyon ·", "Kavaklıdere", "Sunpet Gölbaşı", "Açık İş", "Termini Geçen", "Telefon"]) assert.ok(mt.includes(t), "müşteride olmalı: " + t);
  await git("/musteri?q=g%C3%BCrb%C3%BCz"); mt = await p.locator("main").innerText();
  assert.ok(mt.includes("Gürbüz Dtm") && !mt.includes("Kızılay İstasyonu 3"), "müşteri araması");

  // Telefon genişliği: yatay taşma olmamalı
  await p.setViewportSize({ width: 390, height: 844 });
  for (const u of ["/satis", "/siparis/3", "/survey", "/hakedis", "/musteri"]) {
    await git(u);
    const tasma = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(tasma <= 1, `${u} telefonda yatay taşıyor: ${tasma}px`);
  }
  assert.deepEqual(errs, [], "tarayıcı hatası olmamalı");
  console.log("GEÇTİ: liste, detay, fark kartı, ek kalem, yetkili, dosya yükleme, survey, onay, kargo, hakediş, müşteri, telefon");
  await br.close();
})().catch((e) => { console.error("KALDI:", e.message); process.exit(1); });
