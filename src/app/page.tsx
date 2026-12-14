import { APP_TITLE } from "@/lib/app-info";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">{APP_TITLE}</h1>
      <p className="mt-2 text-sm text-slate-600">Application scaffold ready.</p>
    </main>
  );
}
