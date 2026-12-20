"use client";
// Toplantı için masayı yazdırır ya da PDF olarak kaydettirir (tarayıcının yazdırma penceresi).
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Yazdir() {
  return <Button variant="outline" className="h-10 px-3" onClick={() => window.print()}><Printer aria-hidden />Yazdır / PDF</Button>;
}
