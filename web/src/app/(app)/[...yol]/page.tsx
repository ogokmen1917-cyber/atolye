import { notFound } from "next/navigation";

// Tanımsız adres: gerçek 404 döner ve uygulamanın "Kayıt Bulunamadı" ekranı görünür.
export default function TanimsizAdres() {
  notFound();
}
