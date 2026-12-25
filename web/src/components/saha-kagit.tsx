// Saha dosyasının basılı kâğıtları. Ekranda önizleme, yazıcıda A4. Bilgiler formdan dolar; kontroller ve imzalar sahada elle atılır.
import { ggaayyyy } from "@/lib/ik";
import { KONTROL, SORULAR, YONTEMLER, type SahaBelge } from "@/lib/eys";
import { saatli, type SahaVeri } from "@/lib/saha-veri";
import { cn } from "@/lib/utils";

const TD = "border border-[#8FA39B] px-2 py-[5px] align-top", BAS = "border border-[#8FA39B] bg-[#E9EEF3] px-2 py-1 text-left font-semibold";
function Baslik({ ad, no }: { ad: string; no: string | null }) {
  return <table className="mb-3 w-full border-collapse"><tbody><tr><td className={cn(TD, "w-[24%] text-center align-middle")}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/osmanli-reklam.png" alt="Osmanlı Reklam" width={709} height={185} className="mx-auto h-8 w-auto" /></td><td className={cn(TD, "text-center align-middle text-[14px] font-bold")}>{ad.toLocaleUpperCase("tr")}</td><td className={cn(TD, "w-[24%] align-middle text-[10px]")}>{no ? <>Doküman No: <b>{no}</b></> : "SEÇG-K Yönetim Sistemi"}</td></tr></tbody></table>;
}
const aralik = (v: SahaVeri) => (v.randevu ? ggaayyyy(v.randevu) + (v.bitis && v.bitis > v.randevu ? " – " + ggaayyyy(v.bitis) : "") : "Belli Değil");
function Kunye({ v }: { v: SahaVeri }) {
  const S: [string, string][][] = [[["Saha", v.yer], ["Sipariş", v.no]], [["Müşteri", v.musteri], ["Tarih", aralik(v)]], [["İş", v.is], ["Ekip", [v.ekip, v.kisiler.length ? `${v.kisiler.length} kişi` : ""].filter(Boolean).join(", ")]], [["Adres", v.adres ?? ""], ["Yetkili", [v.c.yetkili, v.c.telefon].filter(Boolean).join(", ")]]];
  return <table className="mb-3 w-full table-fixed border-collapse"><tbody>{S.map((r, i) => <tr key={i}>{r.map(([k, x]) => <td key={k} className={TD}><b>{k}:</b> {x}</td>)}</tr>)}</tbody></table>;
}
function Imza({ L }: { L: [string, string][] }) {
  return <><p className="mt-4 mb-1 font-bold">Islak İmzalar</p><table className="w-full table-fixed border-collapse"><tbody>{L.map(([k, a]) => <tr key={k} className="h-[46px]"><td className={cn(TD, "w-[36%]")}><b className="block">{k}</b>{a}</td><td className={cn(TD, "text-[9px] text-[#8A8A8A]")}>İmza</td><td className={cn(TD, "w-[24%] text-[9px] text-[#8A8A8A]")}>Tarih, Saat</td></tr>)}</tbody></table></>;
}
const evet = (v: SahaVeri, k: string) => v.c[k] === "evet";

export function Kagit({ b, v }: { b: SahaBelge; v: SahaVeri }) {
  const kap = "mx-auto w-full max-w-[760px] bg-white p-7 text-[11.5px] leading-snug text-black shadow-kabarik max-sm:p-4 print:max-w-none print:break-after-page print:last:break-after-auto print:p-0 print:shadow-none";
  const y = YONTEMLER.find(([k]) => k === v.c.yontem);
  if (b.kod === "f19") {
    const izin = v.belgeler.filter((x) => x.imza && x.kod !== "f19").map((x) => x.ad).join(", ");
    const M: [string, string | null][] = [
      ["İşin kapsamı, yöntemi ve iş programı anlatıldı", `${v.is}, ${aralik(v)}`], ["Müşterinin SEÇG şartları öğrenildi", v.marka ? "Müşterinin kuralları ve izin sistemi, giriş belgesi" : "Müşterinin izin sistemi"],
      ["Tehlikeli bölgeler (Zone) ve yasak alanlar belirlendi", evet(v, "pompa") ? "Pompa ya da tank çevresinde çalışılacak, Ex uygun ekipman" : "Pompa ve tank çevresinde çalışma yok"], ["Risk değerlendirmesi ve çalışma yöntemi hazır", y ? y[1] + (y[0] === "İŞE ÖZEL" ? "" : `, ${y[0]}`) : null],
      ["Gerekli izinler belirlendi", izin], ["Kaldırma varsa kaldırma planı hazırlandı", evet(v, "vinc") ? "Kaldırma planı ekte" : "Gerekmez"], ["Ekip listesi, eğitim ve belgeler kontrol edildi", v.kisiler.length ? (v.kisiler.some((k) => k.eksik.length) ? null : `${v.kisiler.length} kişi uygun`) : v.c.ekip_elden === "evet" ? "Belgeler elden kontrol edildi" : null],
      ["Ekipman ve KKD kontrol edildi, raporlar alındı", evet(v, "platform") ? "Platform raporu ekte" : "Kiralık ekipman yok"], ["Acil durum bilgileri belirlendi", [v.c.toplanma && `Toplanma: ${v.c.toplanma}`, v.c.hastane, v.c.acilstop && `Acil stop: ${v.c.acilstop}`].filter(Boolean).join(", ") || null],
      ["İletişim kişisi ve izin onay yetkilisi belirlendi", [v.c.yetkili, v.c.onay_yetkili].filter(Boolean).join(", ") || null], ["Atıkların sahadan çıkarılması planlandı", evet(v, "sokum") ? "Sökülen malzeme fabrikaya, asbest kontrolü yapılacak" : "Ambalaj atığı fabrikaya"],
    ];
    const K = v.d?.kapanis;
    return (
      <article className={kap}><Baslik ad="Proje Başlangıç ve Kapanış Toplantı Tutanağı" no="SEÇ-F19" /><Kunye v={v} />
        <p className="mb-1 font-bold">Bölüm A, Proje Başlangıç Toplantısı</p>
        <table className="w-full border-collapse"><thead><tr><th className={cn(BAS, "w-8")}>No</th><th className={BAS}>Kontrol Maddesi</th><th className={cn(BAS, "w-[46%]")}>Durum ve Açıklama</th></tr></thead><tbody>
          {M.map(([m, a], i) => <tr key={m}><td className={TD}>{i + 1}</td><td className={TD}>{m}</td><td className={TD}>{a ? <>☑ {a}</> : <>☐ Tamamlanmadı</>}</td></tr>)}
          {["Üçüncü kişiler için alan ayırma yapıldı", "Hava sınırı ve iş durdurma kuralı hatırlatıldı", "İşi durdurma yetkisi ve olay bildirimi hatırlatıldı"].map((m, i) => <tr key={m}><td className={TD}>{i + 12}</td><td className={TD}>{m}</td><td className={TD}>☐ Ekip başı sahada işaretler</td></tr>)}
        </tbody></table>
        <p className="mt-3 mb-1 font-bold">Bölüm C, Kapanış</p>
        <table className="w-full border-collapse"><tbody>{([["kaza", "Sahada kaza ya da yaralanma olmadı"], ["alan", "Alan temizlendi, atıklar çıkarıldı"], ["sikayet", "Müşteriden SEÇG şikâyeti gelmedi"], ["izin", "Bütün izinler kapatıldı"]] as const).map(([k, m]) => <tr key={k}><td className={TD}>{m}</td><td className={cn(TD, "w-[46%]")}>{K ? (K[k] === "evet" ? "☑ Evet" : "☒ Hayır") : "☐ İş bitince"}</td></tr>)}</tbody></table>
        <Imza L={[["Müşteri Temsilcisi", v.d?.gonderen_id ? `${v.ad(v.d.gonderen_id)}, AtOlye ${saatli(v.d.gonderildi_at)}` : v.temsilci], ["İK Müdürü", v.d?.onay_at ? `${v.ad(v.d.onaylayan_id)}, AtOlye onayı ${saatli(v.d.onay_at)}` : ""], ["Ekip Başı", ""]]} />
      </article>
    );
  }
  if (b.kod === "yontem") return (
    <article className={kap}><Baslik ad="Çalışma Yöntemi" no={b.no} /><Kunye v={v} />
      <p className="mb-2">{b.no ? <>Bu işte <b>{b.no} {y?.[1]}</b> yöntemi uygulanır. Yöntemin tam metni Dokümanlar ekranındadır; çıktısı saha dosyasına konur.</> : "Bu iş için hazır yöntem yok. Yöntem SEÇ-P01’e göre bu işe özel yazılır ve dosyaya eklenir."}</p>
      <p className="mb-1 font-bold">Bu Sahada Ne Var</p><table className="w-full border-collapse"><tbody>{SORULAR.map((s) => <tr key={s.k}><td className={TD}>{s.soru}</td><td className={cn(TD, "w-[18%] font-semibold")}>{v.c[s.k] === "evet" ? "Evet" : v.c[s.k] === "hayir" ? "Hayır" : ""}</td></tr>)}</tbody></table>
    </article>
  );
  const K = KONTROL[b.kod] ?? [];
  return (
    <article className={kap}><Baslik ad={b.ad} no={b.no} /><Kunye v={v} />
      <table className="mb-3 w-full table-fixed border-collapse"><tbody><tr><td className={TD}><b>Toplanma Yeri:</b> {v.c.toplanma}</td><td className={TD}><b>Hastane:</b> {v.c.hastane}</td><td className={TD}><b>Acil Stop:</b> {v.c.acilstop}</td></tr></tbody></table>
      <table className="w-full border-collapse"><thead><tr><th className={BAS}>Kontrol</th><th className={cn(BAS, "w-16 text-center")}>Uygun</th><th className={cn(BAS, "w-20 text-center")}>Uygun Değil</th></tr></thead><tbody>{K.map((k) => <tr key={k}><td className={TD}>{k}</td><td className={cn(TD, "text-center")}>☐</td><td className={cn(TD, "text-center")}>☐</td></tr>)}</tbody></table>
      {b.kod === "sicak" ? <p className="mt-2">Gaz ölçüm sonucu: ______________ Ölçen: ______________ Saat: __________</p> : null}
      <p className="mt-2">Geçerlilik: ____ : ____ ile ____ : ____ arası. Ekip değişirse izin yenilenir. “Uygun Değil” varsa iş başlamaz.</p>
      {b.kod === "analiz" || b.kod === "yuksek" ? <><p className="mt-3 mb-1 font-bold">Ekip</p><table className="w-full table-fixed border-collapse"><tbody>{(v.kisiler.length ? v.kisiler.map((x) => x.ad) : ["", "", "", ""]).map((a, i) => <tr key={i} className="h-8"><td className={TD}>{a}</td><td className={cn(TD, "text-[9px] text-[#8A8A8A]")}>İmza</td></tr>)}</tbody></table></> : null}
      <Imza L={[["Ekip Başı (İzin Sahibi)", ""], ["İzin Onay Yetkilisi", v.c.onay_yetkili ?? ""], ["Saha Yetkilisi", v.c.yetkili ?? ""]]} />
    </article>
  );
}
