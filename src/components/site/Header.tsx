import { Link } from "@tanstack/react-router";
import { HeartHandshake, LogIn, Menu } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SUPORTE_NUMERO, SuporteWhatsAppLink } from "@/components/site/SuporteWhatsApp";

const nav = [
  { to: "/cuidadores", label: "Encontrar cuidadores" },
  { to: "/para-profissionais", label: "Para profissionais" },
  { to: "/seguranca", label: "Segurança e verificação" },
  { to: "/termos", label: "Termos" },
] as const;


export function Header() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-5 py-4">
        <Link to="/" className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <HeartHandshake className="size-5" />
          </span>
          <span className="font-display text-lg font-semibold tracking-tight">CuideJá</span>
        </Link>

        <nav className="hidden items-center gap-7 text-sm text-muted-foreground lg:flex">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeProps={{ className: "text-foreground font-semibold" }}
              className="transition-colors hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Button asChild variant="ghost" size="sm">
            <Link to="/entrar">Sou cuidadora</Link>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <Link to="/familia-entrar">Sou família</Link>
          </Button>

          <Button asChild variant="outline" size="sm" className="border-2 px-4 font-semibold">
            <Link to="/familia-entrar">
              <LogIn className="size-4" />
              Login
            </Link>
          </Button>

          <Button asChild size="sm">
            <Link to="/cuidadores">Buscar agora</Link>
          </Button>
        </div>


        <div className="flex items-center gap-2 lg:hidden">
          <Button asChild variant="outline" size="sm" className="border-2 px-3 font-semibold">
            <Link to="/familia-entrar">
              <LogIn className="size-4" />
              Login
            </Link>
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Abrir menu"
            onClick={() => setOpen((v) => !v)}
          >
            <Menu className="size-4" />
          </Button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border bg-background px-5 pb-5 pt-3 lg:hidden">
          <div className="flex flex-col gap-3 text-sm">
            {nav.map((item) => (
              <Link key={item.to} to={item.to} onClick={() => setOpen(false)}>
                {item.label}
              </Link>
            ))}
            <Link to="/entrar" onClick={() => setOpen(false)}>
              Sou cuidadora · Entrar
            </Link>
            <Link to="/familia-entrar" onClick={() => setOpen(false)}>
              Sou família · Entrar
            </Link>

            <Button asChild size="sm" className="mt-2">
              <Link to="/cuidadores" onClick={() => setOpen(false)}>
                Buscar agora
              </Link>
            </Button>

            <SuporteWhatsAppLink className="mt-2 text-sm" mensagem="Olá! Preciso de suporte no CuideJá." />
            <p className="text-xs text-muted-foreground">Suporte a famílias e cuidadores · {SUPORTE_NUMERO}</p>

          </div>
        </div>
      )}
    </header>
  );
}
