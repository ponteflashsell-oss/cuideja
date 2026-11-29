import { useEffect, useRef } from "react";
import { AGENTES, type AgenteId } from "@/lib/guardiao-regras";

export type LinhaChat = { hora: string; texto: string; nivel: "ok" | "alerta" | "erro"; agente?: AgenteId };

const ROUPA: Record<AgenteId, string> = { chefe: "#1d4ed8", familia: "#0369a1", cuidadora: "#be185d", financeiro: "#15803d", juridico: "#475569" };
const NOME: Record<AgenteId, string> = { chefe: "Chefe", familia: "Família", cuidadora: "Cuidadora", financeiro: "Financeiro", juridico: "Jurídico" };
const MESAS: { id: AgenteId; x: number; y: number }[] = [
  { id: "familia", x: 90, y: 150 }, { id: "cuidadora", x: 250, y: 150 },
  { id: "chefe", x: 400, y: 95 },
  { id: "financeiro", x: 550, y: 150 }, { id: "juridico", x: 710, y: 150 },
];

function Mesa({ id, x, y, cor, falando, trabalhando }: { id: AgenteId; x: number; y: number; cor: string; falando: boolean; trabalhando: boolean }) {
  const chefe = id === "chefe";
  const s = chefe ? 1.2 : 1;
  const dur = trabalhando ? "0.25s" : falando ? "0.5s" : "2.4s";
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {/* boneco: corpo balança, cabeça vira */}
      <g>
        <animateTransform attributeName="transform" type="translate" values="0 0;0 -2;0 0" dur={chefe ? "3s" : "2.2s"} repeatCount="indefinite" />
        <path d="M-22 40 q22 -40 44 0 z" fill={ROUPA[id]} />
        <g>
          <animateTransform attributeName="transform" type="rotate" values="-6 0 10;6 0 10;-6 0 10" dur={falando ? "0.8s" : "4s"} repeatCount="indefinite" />
          <circle cx="0" cy="0" r="13" fill="#f1c27d" />
          <path d={chefe ? "M-13 -3 q13 -18 26 0" : "M-13 -2 q13 -16 26 0"} fill={id === "cuidadora" ? "#7c2d12" : "#334155"} />
          <circle cx="-5" cy="1" r="1.6" fill="#0f172a" /><circle cx="5" cy="1" r="1.6" fill="#0f172a" />
          <ellipse cx="0" cy="7" rx="3" ry={falando ? 2.5 : 0.8} fill="#7f1d1d">
            {falando && <animate attributeName="ry" values="0.6;2.6;0.6" dur="0.3s" repeatCount="indefinite" />}
          </ellipse>
          {chefe && <path d="M-3 14 l3 12 l3 -12 z" fill="#dc2626" />}
        </g>
        {/* mãos digitando */}
        <rect x="-20" y="33" width="9" height="5" rx="2" fill="#f1c27d"><animate attributeName="y" values="33;30;33" dur={dur} repeatCount="indefinite" /></rect>
        <rect x="11" y="33" width="9" height="5" rx="2" fill="#f1c27d"><animate attributeName="y" values="30;33;30" dur={dur} repeatCount="indefinite" /></rect>
      </g>
      {/* mesa + computador */}
      <rect x="-48" y="38" width="96" height="9" rx="2" fill="#78350f" />
      <rect x="-42" y="47" width="6" height="34" fill="#5b2a0c" /><rect x="36" y="47" width="6" height="34" fill="#5b2a0c" />
      <rect x="18" y="10" width="34" height="24" rx="2" fill="#0f172a" stroke="#64748b" />
      <rect x="21" y="13" width="28" height="18" fill={trabalhando ? "#064e3b" : "#082f49"}>
        <animate attributeName="opacity" values="0.6;1;0.6" dur="1.6s" repeatCount="indefinite" />
      </rect>
      {[0, 1, 2].map((i) => (
        <rect key={i} x="23" y={15 + i * 5} height="2" fill="#34d399" width="18">
          <animate attributeName="width" values="4;22;10;4" dur={`${1.5 + i * 0.4}s`} repeatCount="indefinite" />
        </rect>
      ))}
      <rect x="33" y="34" width="4" height="4" fill="#64748b" />
      {id === "juridico" && <><rect x="-44" y="30" width="16" height="8" fill="#f8fafc" /><rect x="-42" y="26" width="16" height="6" fill="#e2e8f0" /></>}
      {id === "financeiro" && <circle cx="-38" cy="33" r="5" fill="#facc15" />}
      {chefe && <><rect x="-44" y="27" width="10" height="11" rx="2" fill="#e2e8f0" /><path d="M-41 24 q3 -6 0 -10" stroke="#cbd5e1" fill="none"><animate attributeName="opacity" values="0;1;0" dur="2s" repeatCount="indefinite" /></path></>}
      {/* lâmpada de status e crachá */}
      <circle cx="-40" cy="-6" r="5" fill={cor}><animate attributeName="opacity" values="1;0.35;1" dur={cor === "#22c55e" ? "3s" : "0.9s"} repeatCount="indefinite" /></circle>
      <rect x="-30" y="86" width="60" height="14" rx="7" fill="#0f172a" opacity="0.85" />
      <text x="0" y="96" textAnchor="middle" fontSize="9" fill="#f8fafc" fontFamily="sans-serif">{NOME[id]}</text>
      {falando && (
        <g>
          <rect x="-14" y="-36" width="28" height="16" rx="6" fill="#f8fafc" /><path d="M-3 -20 l3 6 l3 -6 z" fill="#f8fafc" />
          {[-6, 0, 6].map((cx, i) => <circle key={cx} cx={cx} cy="-28" r="1.8" fill="#334155"><animate attributeName="opacity" values="0.2;1;0.2" dur="0.9s" begin={`${i * 0.2}s`} repeatCount="indefinite" /></circle>)}
        </g>
      )}
    </g>
  );
}

export function EscritorioCena({ cores, falando, trabalhando }: { cores: Record<AgenteId, string>; falando: AgenteId | null; trabalhando: boolean }) {
  return (
    <svg viewBox="0 0 800 270" className="w-full" role="img" aria-label="Escritório com o Chefe e os quatro agentes">
      <rect width="800" height="200" fill="#1e293b" />
      <rect y="200" width="800" height="70" fill="#3f2a1d" />
      {[120, 340, 560].map((x) => <g key={x}><rect x={x} y="18" width="110" height="50" rx="3" fill="#0f172a" stroke="#475569" /><line x1={x + 55} y1="18" x2={x + 55} y2="68" stroke="#475569" /></g>)}
      <circle cx="150" cy="38" r="7" fill="#fde68a" opacity="0.5" />
      <rect x="10" y="120" width="14" height="80" fill="#14532d" rx="6" /><circle cx="17" cy="112" r="14" fill="#166534" />
      <rect x="772" y="120" width="14" height="80" fill="#14532d" rx="6" /><circle cx="779" cy="112" r="14" fill="#166534" />
      {MESAS.map((m) => <Mesa key={m.id} {...m} cor={cores[m.id]} falando={falando === m.id} trabalhando={trabalhando} />)}
    </svg>
  );
}

type Msg = { de: AgenteId; texto: string; nivel: LinhaChat["nivel"]; hora: string };

/** Converte o registro de vistorias em conversa: agente reporta, chefe responde. */
export function montarConversa(linhas: LinhaChat[]): Msg[] {
  const out: Msg[] = [];
  for (const l of linhas) {
    const de = l.agente ?? "chefe";
    const texto = l.texto.replace(/^\[[^\]]+\]\s*/, "");
    out.push({ de, texto, nivel: l.nivel, hora: l.hora });
    if (de === "chefe") continue;
    const resp = l.nivel === "ok" ? `Ok, ${NOME[de]}. Pode seguir. 👍`
      : l.nivel === "erro" ? `${NOME[de]}, isso é urgente! Abri incidente para o administrador.`
      : `Entendido, ${NOME[de]}. Registre e mande resolver.`;
    out.push({ de: "chefe", texto: resp, nivel: l.nivel, hora: l.hora });
  }
  return out;
}

export function ChatEscritorio({ mensagens }: { mensagens: Msg[] }) {
  const fim = useRef<HTMLDivElement>(null);
  useEffect(() => { fim.current?.scrollIntoView({ block: "nearest" }); }, [mensagens.length]);
  return (
    <div className="h-72 space-y-2 overflow-y-auto rounded-md bg-black/40 p-3">
      {mensagens.length === 0 && <p className="text-sm text-slate-400">Ninguém falou ainda. Clique em "Varredura geral" para reunir a equipe.</p>}
      {mensagens.map((m, i) => {
        const chefe = m.de === "chefe";
        const tom = m.nivel === "erro" ? "border-red-400/60" : m.nivel === "alerta" ? "border-yellow-300/60" : "border-transparent";
        return (
          <div key={i} className={`flex ${chefe ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] min-w-0 rounded-2xl border px-3 py-2 text-sm ${tom} ${chefe ? "rounded-br-sm bg-blue-600 text-white" : "rounded-bl-sm bg-slate-100 text-slate-900"}`}>
              <p className="text-[11px] font-semibold opacity-80">
                <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: ROUPA[m.de] }} />
                {chefe ? "Chefe" : AGENTES.find((a) => a.id === m.de)?.nome}
                <span className="ml-2 font-normal">{new Date(m.hora).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
              </p>
              <p className="break-words">{m.texto}</p>
            </div>
          </div>
        );
      })}
      <div ref={fim} />
    </div>
  );
}
