import { useRouterState } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

/** Número oficial de suporte do CuideJá (famílias e cuidadores). */
export const SUPORTE_NUMERO = "(47) 99106-4635";
const NUMERO_COMPLETO = "5547991064635";

export function linkSuporte(
  mensagem = "Olá! Preciso de ajuda com o CuideJá.",
): string {
  return `https://wa.me/${NUMERO_COMPLETO}?text=${encodeURIComponent(mensagem)}`;
}

export const SUPORTE_URL = linkSuporte();

export function WhatsAppGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 9.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z" />
    </svg>
  );
}

/** Botão flutuante de suporte: acompanha o visitante em todo o site e nos painéis. */
export function SuporteWhatsApp() {
  const caminho = useRouterState({ select: (s) => s.location.pathname });
  if (caminho.startsWith("/admin")) return null;

  return (
    <a
      href={SUPORTE_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Suporte no WhatsApp: ${SUPORTE_NUMERO}`}
      className="fixed bottom-5 left-5 z-50 flex items-center gap-2.5 rounded-full bg-whatsapp px-4 py-3 text-whatsapp-foreground shadow-lift ring-1 ring-foreground/10 transition hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <WhatsAppGlyph className="size-6 shrink-0" />
      <span className="text-sm font-semibold leading-tight">
        Suporte
        <span className="block text-[11px] font-medium opacity-90">{SUPORTE_NUMERO}</span>
      </span>
    </a>
  );
}

/** Link de suporte para usar dentro de cards, rodapés e formulários. */
export function SuporteWhatsAppLink({
  className,
  mensagem,
  texto,
}: {
  className?: string;
  mensagem?: string;
  texto?: string;
}) {
  return (
    <a
      href={linkSuporte(mensagem)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-1.5 font-semibold text-primary underline-offset-4 hover:underline",
        className,
      )}
    >
      <WhatsAppGlyph className="size-3.5 shrink-0" />
      {texto ?? `Suporte no WhatsApp ${SUPORTE_NUMERO}`}
    </a>
  );
}
