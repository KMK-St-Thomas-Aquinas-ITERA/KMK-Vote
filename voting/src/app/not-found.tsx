import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Mascot, PageIntro } from "@/components/ui";

export default function NotFoundPage() {
  return (
    <AppShell narrow showKmkLink>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-4 text-center">
        <Mascot kind="not-found" size={168} />

        <PageIntro centered eyebrow="404 · HALAMAN TIDAK DITEMUKAN" title="Maaf, halaman ini tidak ada">
          Alamat yang kamu buka mungkin salah ketik atau halamannya sudah dipindahkan. Yuk kembali ke halaman utama
          Sora KMK.
        </PageIntro>

        <div className="flex w-full flex-col gap-2.5 pt-1">
          <Link
            href="/"
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control border-2 border-ink border-b-[4px] border-b-brand-deep bg-ink px-5 text-sm font-semibold text-canvas transition-[background-color,transform] duration-150 hover:bg-brand-hover active:translate-y-[1px] active:border-b-[3px]"
          >
            <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden />
            <span>Kembali ke halaman utama</span>
          </Link>
          <Link
            href="/tentang"
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control border-2 border-ink border-b-[4px] border-b-ink bg-surface px-5 text-sm font-semibold text-ink transition-[background-color,transform] duration-150 hover:bg-surface-warm active:translate-y-[1px] active:border-b-[3px]"
          >
            <span>Apa itu Sora KMK?</span>
          </Link>
        </div>

        <p className="flex flex-wrap items-center justify-center gap-1.5 text-center text-xs text-ink-2">
          <Mail className="size-3.5 shrink-0 text-ink-3" strokeWidth={1.75} aria-hidden />
          <span>Butuh bantuan? Hubungi</span>
          <a
            href="mailto:kmkvoting@gmail.com"
            className="font-semibold text-coral-ink underline-offset-2 hover:underline"
          >
            kmkvoting@gmail.com
          </a>
        </p>
      </div>
    </AppShell>
  );
}
