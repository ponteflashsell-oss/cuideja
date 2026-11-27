import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { prepararPerfilAcesso } from "@/lib/google-acesso";

export const Route = createFileRoute("/auth/callback")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Conectando... | CuideJá" },
      { name: "description", content: "Redirecionando após login social." },
      { property: "og:title", content: "Conectando... | CuideJá" },
      { property: "og:description", content: "Redirecionando após login social." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthCallbackPage,
});

function AuthCallbackPage() {
  const navigate = useNavigate();
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    async function concluir() {
      const params = new URLSearchParams(window.location.search);
      const hash = new URLSearchParams(window.location.hash.slice(1));
      if (params.has("error") || hash.has("error")) {
        setErro("Não foi possível autorizar o acesso com Google. Volte e tente novamente.");
        return;
      }
      try {
        const tipo = await prepararPerfilAcesso("familia");
        if (!ativo) return;
        await navigate({ to: tipo === "familia" ? "/painel-familia" : "/painel-cuidadora", replace: true });
      } catch (error) {
        if (ativo) setErro(error instanceof Error ? error.message : "Não foi possível abrir seu perfil.");
      }
    }
    void concluir();
    return () => { ativo = false; };
  }, [navigate]);

  if (erro) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6">
        <p className="text-destructive">{erro}</p>
        <Link to="/entrar" className="mt-4 text-primary underline">
          Voltar para entrar
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6">
      <Loader2 className="size-8 animate-spin text-primary" />
      <p className="mt-4 text-sm text-muted-foreground">Conectando sua conta...</p>
    </div>
  );
}
