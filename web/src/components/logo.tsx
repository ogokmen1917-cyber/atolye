import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <span>
        At<span className="text-primary">O</span>lye
      </span>
      <span className="rounded-md border border-current/30 px-1.5 text-[0.6em] font-medium opacity-80">2.0</span>
    </span>
  );
}
