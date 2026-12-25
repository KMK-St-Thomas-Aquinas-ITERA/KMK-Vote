This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

---

## Prerequisites

- **Node.js** versi `>= 20.9.0` (dibutuhkan oleh `next@16.4.6`).
- **Package manager**: `npm` (bawaan Node.js) atau `pnpm`.
- **Browser modern** (Chrome, Edge, Firefox, atau Safari versi terbaru).
- **Environment / Backend**: Pada fase frontend demo saat ini **belum memerlukan `.env.local` atau kredensial Supabase**; aplikasi berjalan dengan mock repository in-memory dan cookie sesi lokal (`sora_mock_session`).

## Running Locally

1. **Masuk ke direktori `admin/`** (jangan dijalankan dari root repository):

   ```bash
   cd admin
   ```

2. **Pasang dependensi**:

   ```bash
   npm install
   # or
   pnpm install
   ```

3. **Jalankan server pengembangan**:

   ```bash
   npm run dev
   # or
   pnpm dev
   ```

   Jika ingin menjalankan langsung dari root repository tanpa pindah folder:

   ```bash
   npm --prefix admin run dev
   ```

   Aplikasi berjalan pada **[http://localhost:3030](http://localhost:3030)** (port `3030` sesuai skrip `dev` di `admin/package.json` dan spesifikasi PRD).

4. **Akses mode demo**:

   Buka [http://localhost:3030](http://localhost:3030) — browser akan diarahkan otomatis ke `/login`. Klik **Masuk dengan Google (Demo)** untuk masuk ke `/dashboard`.

5. **Skrip verifikasi dan production build lokal**:

   ```bash
   npm run typecheck      # pemeriksaan tipe TypeScript (tsc --noEmit)
   npm run lint           # pemeriksaan ESLint
   npm run build          # production build Next.js
   npm run start -- -p 3030  # jalankan hasil build di port 3030
   ```

> **Catatan:** Data pada fase ini bersifat *in-memory* (mock repository) dan akan kembali ke data seed awal setiap kali server pengembangan di-restart.
