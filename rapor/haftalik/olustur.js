// Haftalık üretim raporu: veri.json (veri.sql çıktısı) → Haftalik-Uretim-Raporu-YYYY-AA-GG.pdf
// Kullanım: node olustur.js veri.json [çıktı klasörü]
const fs = require("fs");
const path = require("path");
const { chromium } = require(process.env.PLAYWRIGHT || "/opt/npm-tools/node_modules/playwright");

const D = JSON.parse(fs.readFileSync(process.argv[2] || path.join(__dirname, "veri.json"), "utf8"));
const R = D.rapor ?? D;
const CIKTI = process.argv[3] || __dirname;
const F = path.join(__dirname, "node_modules/@fontsource");

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const sayi = (n) => Number(n ?? 0).toLocaleString("tr-TR");
const TR = (s) => (s ?? "").toLocaleLowerCase("tr").replace(/(^|[\s(\/,-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase("tr"));
const KISA = (s, n = 38) => { const t = TR(s).replace(/\b(Sanayi|Ticaret|Limited|Şirketi|Anonim|Ve|Tic\.?|San\.?|Ltd\.?|Şti\.?|A\.ş\.?)\b\.?/gi, "").replace(/\s+/g, " ").trim(); return t.length > n ? t.slice(0, n - 1).trim() + "…" : t; };
const IL = (s) => TR((s ?? "").split(/[\/,]/)[0].trim());
const tarih = (d, uzun) => d ? new Date(d + "T12:00:00+03:00").toLocaleDateString("tr-TR", uzun ? { day: "numeric", month: "long", year: "numeric", weekday: "long" } : { day: "numeric", month: "short" }) : "—";
const gunFark = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
const bugun = R.bugun;
// Rapor pazartesi sabahı okunur: hafta = bugünden sonraki 7 gün.
const haftaSonu = new Date(Date.parse(bugun) + 6 * 86400000).toISOString().slice(0, 10);
const haftaNo = (() => { const d = new Date(bugun + "T12:00:00Z"); const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 4 - (d.getUTCDay() || 7))); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7); })();

const U = R.uretim ?? [], S = R.sevk_bekleyen ?? [], Y = R.yolda ?? [], M = R.montaj ?? [], B = R.bolum ?? [];
const say = (k) => U.filter((x) => x.risk === k).length;
const gecikti = U.filter((x) => x.risk === "gecikti"), riskli = U.filter((x) => x.risk === "riskli");
const buHafta = U.filter((x) => x.tahmini && x.tahmini <= haftaSonu);
const y3 = Y.filter((x) => x.gun >= 3);
const sevkGecen = S.filter((x) => x.termin && x.termin < bugun);
const darbogaz = [...B].sort((a, b) => b.gun_is - a.gun_is)[0];
const s7 = R.son7 ?? {};
const mo = R.montaj_ozet ?? {};

const RISK = { gecikti: ["Gecikti", "late"], riskli: ["Riskli", "warn"], yolunda: ["Yolunda", "ok"], terminsiz: ["Terminsiz", "muted"] };
const risk = (k) => { const [ad, c] = RISK[k] ?? ["—", "muted"]; return `<span class="dur ${c}"><i></i>${ad}</span>`; };
const bar = (p) => `<span class="bar"><b style="width:${Math.max(0, Math.min(100, p ?? 0))}%"></b></span><span class="m">%${p ?? 0}</span>`;
const sip = (x) => `<span class="sip">${esc(x.no)}</span>`;

// Toplantı gündemi: veriden çıkan konular, önem sırasıyla.
const gundem = [];
if (gecikti.length) gundem.push(`<b>${gecikti.length} iş termini geçmiş</b> ve hâlâ üretimde: ${gecikti.slice(0, 4).map((x) => `${sip(x)} ${esc(IL(x.il))}`).join(", ")}${gecikti.length > 4 ? ` ve ${gecikti.length - 4} iş daha` : ""}. Yeni tarih müşteriye bildirildi mi?`);
if (riskli.length) gundem.push(`<b>${riskli.length} iş termini kaçırabilir</b> (tahmini bitiş terminden sonra). En yakını ${sip(riskli[0])}, termin ${tarih(riskli[0].termin)}, tahmini ${tarih(riskli[0].tahmini)}.`);
if (darbogaz) gundem.push(`<b>En yüklü bölüm ${esc(darbogaz.ad)}</b>: ${sayi(darbogaz.acik)} açık adım, günlük hızıyla yaklaşık <span class="m">${String(darbogaz.gun_is).replace(".", ",")}</span> günlük iş.`);
if (sevkGecen.length) gundem.push(`<b>${sevkGecen.length} işin hazır parçası sevk bekliyor ve termini geçmiş</b>${sevkGecen.length ? ` (${sevkGecen.slice(0, 3).map(sip).join(", ")}…)` : ""}. Sevk planına alınmalı.`);
if (y3.length) gundem.push(`<b>${y3.length} sevkiyatın teslimi 3 günden uzun süredir girilmemiş.</b> Sevkiyatçı 2.0'da Yolda sekmesinden teslimleri girmeli; çoğu aslında teslim edilmiş olabilir.`);
if (mo.bekliyor) gundem.push(`<b>Montaj:</b> ${mo.planlandi ?? 0} iş planlı, ${mo.bekliyor} iş ekip/randevu bekliyor (${mo.sevkli_bekliyor ?? 0} tanesinin malzemesi sevk aşamasında).`);

const kutu = (baslik, n, alt, renk) => { const [sy, ...bi] = String(n).split(" "); return `<div class="k"><span class="kb">${baslik}</span><b class="${renk ?? ""}"><span class="m">${sy}</span> <small>${bi.join(" ")}</small></b><span class="ka">${alt}</span></div>`; };
const maxGun = Math.max(1, ...B.map((b) => b.gun_is));

const sayfa1 = `
<header><div><h1>Haftalık Üretim Raporu</h1><p>${tarih(bugun, true)} · <span class="m">${haftaNo}</span>. hafta</p></div><div class="logo">Osmanlı Reklam<span>AtOlye 2.0</span></div></header>
<section class="kutular">
  ${kutu("Üretimde", U.length + " iş", `<span class="late">${say("gecikti")} gecikti</span> · <span class="warn">${say("riskli")} riskli</span> · ${say("yolunda")} yolunda`)}
  ${kutu("Geçen Hafta", sayi(s7.biten_adim) + " adım", `bitti · <span class="m">${s7.giren_siparis ?? 0}</span> iş üretime girdi`)}
  ${kutu("Sevke Hazır", S.length + " iş", `<span class="m">${sayi(S.reduce((a, x) => a + (x.hazir_bekleyen ?? 0), 0))}</span> parça yükleme bekliyor`)}
  ${kutu("Yolda", Y.length + " sevkiyat", `<span class="${y3.length ? "late" : ""}">${y3.length} tanesi 3 günü geçti</span> · geçen hafta <span class="m">${s7.sevk ?? 0}</span> sevkiyat`)}
</section>
<section class="iki">
  <div class="kart gundem"><h2>Toplantı Gündemi</h2><ol>${gundem.map((g) => `<li>${g}</li>`).join("")}</ol></div>
  <div class="kart"><h2>Bölüm Yükü</h2><p class="not">Açık adım ÷ son 4 haftanın günlük hızı = kaç günlük iş var</p>
    <table class="yuk">${B.map((b) => `<tr><td>${esc(b.ad)}</td><td class="r m">${sayi(b.acik)}</td><td class="cub"><span style="width:${(b.gun_is / maxGun) * 100}%" class="${b === darbogaz ? "ust" : ""}"></span></td><td class="r m">${String(b.gun_is).replace(".", ",")} g</td></tr>`).join("")}</table>
  </div>
</section>
<section class="kart">
  <h2>Bu Hafta Bitmesi Beklenen İşler <span class="sayac m">${buHafta.length}</span></h2>
  ${buHafta.length ? `<table class="tab"><thead><tr><th>Sipariş</th><th>Bayi</th><th>İl</th><th class="r">Termin</th><th class="r">Tahmini Bitiş</th><th>Durum</th></tr></thead><tbody>
  ${buHafta.slice(0, 12).map((x) => `<tr><td>${sip(x)}</td><td>${esc(KISA(x.bayi, 34))}</td><td>${esc(IL(x.il))}</td><td class="r m">${tarih(x.termin)}</td><td class="r m b">${tarih(x.tahmini)}</td><td>${risk(x.risk)}</td></tr>`).join("")}
  </tbody></table>${buHafta.length > 12 ? `<p class="not">+${buHafta.length - 12} iş daha, detay sayfasında.</p>` : ""}` : `<p class="not">Bu hafta bitmesi beklenen iş yok.</p>`}
</section>`;

const detayUretim = `
<section class="detay"><h2>Detay 1 · Üretimdeki İşler <span class="sayac m">${U.length}</span></h2>
<p class="not">Tahmini bitişe göre sıralı. Durum: termin geçtiyse <span class="late">Gecikti</span>, tahmini bitiş terminden sonraysa <span class="warn">Riskli</span>.</p>
<table class="tab"><thead><tr><th>Sipariş</th><th>Bayi · İl</th><th>Kategori</th><th>İlerleme</th><th>Açık Bölümler</th><th class="r">Termin</th><th class="r">Tahmini</th><th>Durum</th></tr></thead><tbody>
${U.map((x) => `<tr><td>${sip(x)}</td><td>${esc(KISA(x.bayi, 30))}<span class="alt">${esc(IL(x.il))} · <span class="m">${x.parca_hazir}/${x.parca_toplam}</span> parça</span></td><td class="kc">${esc(x.kategori ?? "")}</td><td class="nw">${bar(x.ilerleme)}</td><td class="kc">${esc(x.bolumler ?? "—")}</td><td class="r m">${tarih(x.termin)}</td><td class="r m b">${tarih(x.tahmini)}</td><td>${risk(x.risk)}</td></tr>`).join("")}
</tbody></table><div class="yontem"><b>Tahmini bitiş nasıl hesaplanır?</b> Her bölümün son 4 haftada günde ortalama kaç adım bitirdiği alınır. Açık adımlar termin sırasıyla bölüm kuyruğuna dizilir; işin her bölümde sırası gelip bittiği gün bulunur, en geç olanı alınır ve kalan her ek bölüm için yarım gün aktarma payı eklenir. Pazar tatil sayılır. Ürün kartlarına süre ve bölümlere kapasite girildikçe tahmin daha da netleşir.</div></section>`;

const detaySevk = `
<section class="detay"><h2>Detay 2 · Sevke Hazır, Yükleme Bekleyen <span class="sayac m">${S.length}</span></h2>
<p class="not">Hazır parçası olan açık işler, termine göre. Termini geçenler kırmızı.</p>
<table class="tab"><thead><tr><th>Sipariş</th><th>Bayi</th><th>İl</th><th>Teslim</th><th class="r">Hazır Parça</th><th class="r">Toplam</th><th class="r">Termin</th></tr></thead><tbody>
${S.map((x) => `<tr><td>${sip(x)}</td><td>${esc(KISA(x.bayi, 36))}</td><td>${esc(IL(x.il))}</td><td>${x.teslim === "kargo" ? "Kargo" : x.teslim === "fabrika" ? "Fabrika" : "Montajlı"}</td><td class="r m b">${x.hazir_bekleyen}</td><td class="r m">${x.parca_toplam}</td><td class="r m ${x.termin && x.termin < bugun ? "late" : ""}">${tarih(x.termin)}</td></tr>`).join("")}
</tbody></table></section>`;

const detayYolda = `
<section class="detay"><h2>Detay 3 · Yolda, Teslimi Girilmemiş Sevkiyatlar <span class="sayac m">${Y.length}</span></h2>
<p class="not">Çıkıştan bu yana geçen güne göre. 3 gün ve üstü kırmızı.</p>
<table class="tab"><thead><tr><th>Sevk</th><th>Sipariş</th><th>Bayi</th><th>İl</th><th>Araç</th><th class="r">Parça</th><th class="r">Yolda</th></tr></thead><tbody>
${Y.map((x) => `<tr><td class="m">S${x.id}</td><td>${sip(x)}</td><td>${esc(KISA(x.bayi, 32))}</td><td>${esc(IL(x.il))}</td><td>${esc(TR(x.arac ?? "—"))}</td><td class="r m">${x.parca}</td><td class="r m ${x.gun >= 3 ? "late" : ""}">${x.gun} gün</td></tr>`).join("")}
</tbody></table></section>`;

const detayMontaj = `
<section class="detay"><h2>Detay 4 · Planlanmış Montajlar <span class="sayac m">${M.length}</span></h2>
<p class="not">Ekibi atanmış işler. Ayrıca <span class="m">${mo.bekliyor ?? 0}</span> iş ekip ya da randevu bekliyor.</p>
<table class="tab"><thead><tr><th>Sipariş</th><th>Bayi</th><th>İl</th><th>Ekip</th><th class="r">Randevu</th></tr></thead><tbody>
${M.map((x) => `<tr><td>${sip(x)}</td><td>${esc(KISA(x.bayi, 40))}</td><td>${esc(IL(x.il))}</td><td>${esc(TR(x.ekip ?? "—"))}</td><td class="r m">${x.randevu ? tarih(x.randevu.slice(0, 10)) : "—"}</td></tr>`).join("")}
</tbody></table>

</section>`;

const css = `
@font-face{font-family:IT;font-weight:400;src:url(${F}/inter-tight/files/inter-tight-latin-ext-400-normal.woff2);unicode-range:U+0100-024F}
@font-face{font-family:IT;font-weight:400;src:url(${F}/inter-tight/files/inter-tight-latin-400-normal.woff2)}
@font-face{font-family:IT;font-weight:500;src:url(${F}/inter-tight/files/inter-tight-latin-ext-500-normal.woff2);unicode-range:U+0100-024F}
@font-face{font-family:IT;font-weight:500;src:url(${F}/inter-tight/files/inter-tight-latin-500-normal.woff2)}
@font-face{font-family:IT;font-weight:600;src:url(${F}/inter-tight/files/inter-tight-latin-ext-600-normal.woff2);unicode-range:U+0100-024F}
@font-face{font-family:IT;font-weight:600;src:url(${F}/inter-tight/files/inter-tight-latin-600-normal.woff2)}
@font-face{font-family:PM;font-weight:400;src:url(${F}/ibm-plex-mono/files/ibm-plex-mono-latin-ext-400-normal.woff2);unicode-range:U+0100-024F}
@font-face{font-family:PM;font-weight:400;src:url(${F}/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2)}
@font-face{font-family:PM;font-weight:500;src:url(${F}/ibm-plex-mono/files/ibm-plex-mono-latin-ext-500-normal.woff2);unicode-range:U+0100-024F}
@font-face{font-family:PM;font-weight:600;src:url(${F}/ibm-plex-mono/files/ibm-plex-mono-latin-ext-600-normal.woff2);unicode-range:U+0100-024F}
@font-face{font-family:PM;font-weight:500;src:url(${F}/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2)}
@font-face{font-family:PM;font-weight:600;src:url(${F}/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2)}
@page{size:A4;margin:14mm 13mm 14mm}
*{box-sizing:border-box;margin:0}
body{font-family:IT;color:#1d1f22;font-size:10pt;line-height:1.45;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.m{font-family:PM;font-variant-numeric:tabular-nums}
.sip{font-family:PM;font-weight:600;color:#C8532B;white-space:nowrap}
.late{color:#B3261E}.warn{color:#A86A0C}.ok{color:#2E7D4F}.muted{color:#6b6e73}.b{font-weight:500}
header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #1d1f22;padding-bottom:8px;margin-bottom:12px}
h1{font-size:20pt;font-weight:600;line-height:1.15;letter-spacing:-.01em}
header p{color:#4a4d52;margin-top:2px}
.logo{text-align:right;font-weight:600;font-size:11pt}.logo span{display:block;font-weight:400;font-size:8.5pt;color:#6b6e73}
h2{font-size:11.5pt;font-weight:600;margin-bottom:6px;display:flex;align-items:center;gap:6px}
.sayac{font-size:9pt;font-weight:500;background:#efeee9;border-radius:6px;padding:0 6px}
.kutular{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:10px}
.k{background:#F4F3EF;border-radius:10px;padding:9px 11px}
.kb{display:block;font-size:8.5pt;color:#4a4d52;font-weight:500}
.k b{display:block;font-size:17pt;font-weight:500;line-height:1.25;white-space:nowrap}.k b small{font-family:IT;font-size:10pt;font-weight:500;color:#4a4d52}
.ka{display:block;font-size:8.5pt;color:#4a4d52}
.iki{display:grid;grid-template-columns:1.15fr 1fr;gap:10px;margin-bottom:10px}
.kart{border:1px solid #e3e1db;border-radius:10px;padding:10px 12px;break-inside:avoid}
.gundem ol{padding-left:16px}.gundem li{margin-bottom:5px;font-size:9.5pt}.gundem li::marker{font-family:PM;color:#6b6e73}
.not{font-size:8.5pt;color:#6b6e73;margin-bottom:6px}
.yuk{width:100%;border-collapse:collapse;font-size:8.8pt}.yuk td{padding:2.5px 0}
.yuk td:first-child{white-space:nowrap;padding-right:6px}.yuk .r{text-align:right;padding-left:6px;white-space:nowrap}
.cub{width:42%}.cub span{display:block;height:7px;border-radius:4px;background:#9AA3AD}.cub span.ust{background:#C8532B}
.tab{width:100%;border-collapse:collapse;font-size:8.6pt}
.tab th{text-align:left;font-weight:500;color:#6b6e73;font-size:8pt;border-bottom:1px solid #1d1f22;padding:3px 5px}
.tab td{padding:3.5px 5px;border-bottom:1px solid #eeece7;vertical-align:top}
.tab tr{break-inside:avoid}
.tab .r{text-align:right;white-space:nowrap}.tab .alt{display:block;font-size:7.8pt;color:#6b6e73}
.tab .kc{font-size:7.8pt;color:#4a4d52;max-width:150px}.nw{white-space:nowrap}
thead{display:table-header-group}
.bar{display:inline-block;width:38px;height:5px;background:#e9e7e1;border-radius:3px;vertical-align:middle;margin-right:4px;overflow:hidden}.bar b{display:block;height:100%;background:#2E7D4F}
.dur{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;font-weight:500;font-size:8.3pt}.dur i{width:6px;height:6px;border-radius:50%;background:currentColor}
.detay{break-before:page}
.detay + .detay{break-before:auto;margin-top:14px}
.yontem{margin-top:12px;font-size:8.3pt;color:#4a4d52;background:#F4F3EF;border-radius:8px;padding:8px 10px}
`;
const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>${css}</style></head><body>${sayfa1}${detayUretim}${detaySevk}${detayYolda}${detayMontaj}</body></html>`;

(async () => {
  const ad = `Haftalik-Uretim-Raporu-${bugun}`;
  fs.writeFileSync(path.join(CIKTI, ad + ".html"), html);
  const b = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome" });
  const p = await b.newPage();
  await p.goto("file://" + path.join(CIKTI, ad + ".html"), { waitUntil: "load" });
  await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: path.join(CIKTI, ad + ".pdf"), format: "A4", printBackground: true, displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: `<div style="font-size:7pt;color:#6b6e73;width:100%;padding:0 13mm;display:flex;justify-content:space-between;font-family:sans-serif"><span>Osmanlı Reklam · Haftalık Üretim Raporu · ${tarih(bugun, true)} · veri: AtOlye (1.0 ile eşitlenmiş 2.0)</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    margin: { top: "14mm", bottom: "16mm", left: "13mm", right: "13mm" } });
  await b.close();
  console.log(path.join(CIKTI, ad + ".pdf"));
})();
