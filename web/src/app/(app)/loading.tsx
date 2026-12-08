export default function Yukleniyor() {
  return (
    <div aria-busy="true" aria-label="Yükleniyor">
      <div className="h-9 w-40 animate-pulse rounded-lg bg-border" />
      <div className="mt-6 h-64 animate-pulse rounded-2xl border bg-card" />
    </div>
  );
}
