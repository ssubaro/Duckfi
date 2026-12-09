import type { Metadata } from "next";
import Link from "next/link";
import { DuckMark } from "@/components/ui/DuckMark";
import { RegisterForm } from "./RegisterForm";

export const metadata: Metadata = { title: "Crear cuenta · Duckfi" };

export default function RegistroPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-[22px] px-6 pt-[59px] pb-20">
      <div className="flex flex-col items-center gap-3">
        <DuckMark />
        <h1 className="font-pixel text-[44px] leading-none">DUCKFI</h1>
        <p className="text-[13px] text-(--muted)">Crea tu cuenta con tu código de invitación</p>
      </div>
      <RegisterForm />
      <p className="text-center text-[13px]">
        ¿Ya tienes cuenta?{" "}
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center font-bold text-(--accent) underline underline-offset-4"
        >
          Entra
        </Link>
      </p>
    </main>
  );
}
