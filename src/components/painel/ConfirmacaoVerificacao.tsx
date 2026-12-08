import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { dossieCadastro } from "@/lib/admin.functions";
import { checklistCadastro } from "@/lib/admin-seguranca";
import { erroAdmin } from "@/lib/erros-admin";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type DecisaoPendente = { verificacaoId: string; userId: string; nome: string; decisao: "aprovado" | "reprovado" };

export function ConfirmacaoVerificacao({ decisao, salvando, onClose, onConfirmar }: {
  decisao: DecisaoPendente; salvando: boolean; onClose: () => void;
  onConfirmar: (data: { verificacaoId: string; userId: string; decisao: "aprovado" | "reprovado"; motivo: string; observacoes: string }) => void;
}) {
  const [motivo, setMotivo] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [conferido, setConferido] = useState(false);
  const buscar = useServerFn(dossieCadastro);
  const dossie = useQuery({ queryKey: ["admin", "dossie", decisao.userId], queryFn: () => buscar({ data: { userId: decisao.userId } }) });
  const d = dossie.data;
  const checklist = d?.perfil ? checklistCadastro(d.perfil, d.documentos, d.verificacoes[0]) : [];
  const aprovar = decisao.decisao === "aprovado";
  return <Dialog open onOpenChange={(o) => !o && !salvando && onClose()}>
    <DialogContent className="max-h-[85vh] overflow-y-auto">
      <DialogHeader><DialogTitle>{aprovar ? "Aprovar" : "Reprovar"} {decisao.nome}</DialogTitle>
        <DialogDescription>{aprovar ? "O acesso será liberado e os documentos ficarão protegidos contra alterações pelo titular." : "O acesso continuará restrito e a pessoa receberá o motivo para corrigir e reenviar os documentos."}</DialogDescription>
      </DialogHeader>
      {dossie.isPending ? <p>Conferindo cadastro…</p> : dossie.isError ? <p role="alert" className="text-destructive">{erroAdmin(dossie.error)}</p> : <>
        <h3 className="text-sm font-semibold">Conferência do cadastro</h3>
        <ul className="divide-y text-sm">{checklist.map((c) => <li key={c.nome} className="flex justify-between gap-3 py-1"><span>{c.nome}</span><span className={c.ok ? "text-primary" : "text-destructive"}>{c.ok ? "Informado" : "Pendente"}</span></li>)}</ul>
        <p className="text-xs text-muted-foreground">{d?.perfil?.tipo === "familia" ? "Endereço do atendimento" : "Chave Pix"}: informação não disponível neste cadastro; não conferida.</p>
        {!aprovar && <div className="space-y-2"><Label htmlFor="motivo-reprovacao">Motivo obrigatório</Label>
          <Select value={motivo} onValueChange={setMotivo}><SelectTrigger id="motivo-reprovacao"><SelectValue placeholder="Escolha o motivo" /></SelectTrigger><SelectContent>
            {[
              ["Foto escura. Refaça as fotos em um local bem iluminado.", "Foto escura"],
              ["Documento cortado. Fotografe o documento inteiro, com dados legíveis.", "Documento cortado"],
              ["Rosto não confere. Refaça a foto mostrando seu rosto junto ao seu documento.", "Rosto não confere"],
              ["Documento vencido. Envie um documento oficial válido.", "Documento vencido"],
            ].map(([valor, rotulo]) => valor && <SelectItem key={valor} value={valor}>{rotulo}</SelectItem>)}
          </SelectContent></Select>
        </div>}
        <Label htmlFor="observacoes-decisao">Orientação adicional (opcional)</Label>
        <Input id="observacoes-decisao" value={observacoes} maxLength={400} onChange={(e) => setObservacoes(e.target.value)} />
        <label className="flex items-start gap-2 text-sm"><Checkbox checked={conferido} onCheckedChange={(v) => setConferido(v === true)} />Conferi as fotos, documentos e pendências deste cadastro.</label>
      </>}
      <div className="flex justify-end gap-2"><Button variant="outline" disabled={salvando} onClick={onClose}>Cancelar</Button>
        <Button disabled={salvando || !conferido || !d?.perfil || (!aprovar && !motivo)} onClick={() => onConfirmar({ verificacaoId: decisao.verificacaoId, userId: decisao.userId, decisao: decisao.decisao, motivo, observacoes })}>{salvando ? "Salvando…" : "Confirmar decisão"}</Button>
      </div>
    </DialogContent>
  </Dialog>;
}