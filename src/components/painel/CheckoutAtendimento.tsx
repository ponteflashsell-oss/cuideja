import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { gerarPixAtendimento, verificarPixAtendimento } from "@/lib/veopag.functions";
import { moeda } from "@/lib/proposta-horario";

export function CheckoutAtendimento({ origem, id, onPago }: { origem: "contrato" | "proposta"; id: string; onPago?: () => void }) {
  const gerar = useServerFn(gerarPixAtendimento);
  const verificar = useServerFn(verificarPixAtendimento);
  const [pix, setPix] = useState<{ qrcode: string; valor: number } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pago, setPago] = useState(false);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    let ativo = true;
    gerar({ data: { origem, id } }).then((r) => {
      if (!ativo) return;
      if ("error" in r) setErro(r.error);
      else setPix(r);
    }).catch(() => ativo && setErro("Não foi possível gerar o Pix."));
    return () => { ativo = false; };
  }, [origem, id, gerar]);

  useEffect(() => {
    if (!pix || pago) return;
    const t = setInterval(async () => {
      const r = await verificar({ data: { origem, id } }).catch(() => null);
      if (r?.status === "pago") { setPago(true); onPago?.(); }
      if (r?.status === "falhou") setErro("O pagamento não foi concluído. Gere um novo Pix.");
    }, 5000);
    return () => clearInterval(t);
  }, [pix, pago, origem, id, verificar, onPago]);

  if (erro) return <p className="rounded-lg bg-destructive/10 p-4 text-sm text-destructive">{erro}</p>;
  if (pago) return <div className="flex flex-col items-center gap-2 p-6 text-center"><Check className="size-10 text-primary" /><p className="font-semibold">Pagamento confirmado!</p><p className="text-sm text-muted-foreground">O atendimento já está reservado.</p></div>;
  if (!pix) return <div className="flex items-center justify-center gap-2 p-8 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Gerando Pix…</div>;

  return (
    <div className="flex flex-col items-center gap-4 p-2 text-center">
      <p className="text-sm text-muted-foreground">Pague <strong className="text-foreground">{moeda(pix.valor)}</strong> via Pix. A confirmação é automática.</p>
      <div className="rounded-xl bg-white p-3"><QRCodeSVG value={pix.qrcode} size={208} /></div>
      <Button variant="outline" className="w-full" onClick={async () => { await navigator.clipboard.writeText(pix.qrcode); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }}>
        {copiado ? <Check className="size-4" /> : <Copy className="size-4" />} {copiado ? "Código copiado" : "Copiar Pix Copia e Cola"}
      </Button>
      <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-3 animate-spin" /> Aguardando pagamento…</p>
    </div>
  );
}
