import { useEffect, useRef } from "react";
import { AGENTES, type AgenteId } from "@/lib/guardiao-regras";

export type LinhaChat = { hora: string; texto: string; nivel: "ok" | "alerta" | "erro"; agente?: AgenteId };

const ROUPA: Record<AgenteId, string> = { chefe: "var(--office-chefe)", familia: "var(--office-familia)", cuidadora: "var(--office-cuidadora)", financeiro: "var(--office-financeiro)", juridico: "var(--office-juridico)", ti: "var(--office-ti)" };
const NOME: Record<AgenteId, string> = { chefe: "Chefe", familia: "Família", cuidadora: "Cuidadora", financeiro: "Financeiro", juridico: "Jurídico", ti: "TI" };
const MESAS: { id: AgenteId; x: number; y: number }[] = [
  { id: "familia", x: 90, y: 150 }, { id: "cuidadora", x: 250, y: 150 },
  { id: "chefe", x: 400, y: 95 },
  { id: "financeiro", x: 550, y: 150 }, { id: "juridico", x: 710, y: 150 },
  { id: "ti", x: 400, y: 280 },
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
          <circle cx="0" cy="0" r="13" fill="var(--office-skin)" />
          <path d={chefe ? "M-13 -3 q13 -18 26 0" : "M-13 -2 q13 -16 26 0"} fill={id === "cuidadora" ? "var(--office-hair)" : "var(--office-hair-dark)"} />
          <circle cx="-5" cy="1" r="1.6" fill="var(--office-ink)" /><circle cx="5" cy="1" r="1.6" fill="var(--office-ink)" />
          <ellipse cx="0" cy="7" rx="3" ry={falando ? 2.5 : 0.8} fill="var(--office-mouth)">
            {falando && <animate attributeName="ry" values="0.6;2.6;0.6" dur="0.3s" repeatCount="indefinite" />}
          </ellipse>
          {chefe && <path d="M-3 14 l3 12 l3 -12 z" fill="var(--office-error)" />}
        </g>
        {/* mãos digitando */}
        <rect x="-20" y="33" width="9" height="5" rx="2" fill="var(--office-skin)"><animate attributeName="y" values="33;30;33" dur={dur} repeatCount="indefinite" /></rect>
        <rect x="11" y="33" width="9" height="5" rx="2" fill="var(--office-skin)"><animate attributeName="y" values="30;33;30" dur={dur} repeatCount="indefinite" /></rect>
      </g>
      {/* mesa + computador */}
      <rect x="-48" y="38" width="96" height="9" rx="2" fill="var(--office-desk)" />
      <rect x="-42" y="47" width="6" height="34" fill="var(--office-desk-leg)" /><rect x="36" y="47" width="6" height="34" fill="var(--office-desk-leg)" />
      <rect x="18" y="10" width="34" height="24" rx="2" fill="var(--office-ink)" stroke="var(--office-muted)" />
      <rect x="21" y="13" width="28" height="18" fill={trabalhando ? "var(--office-screen-active)" : "var(--office-screen)"}>
        <animate attributeName="opacity" values="0.6;1;0.6" dur="1.6s" repeatCount="indefinite" />
      </rect>
      {[0, 1, 2].map((i) => (
        <rect key={i} x="23" y={15 + i * 5} height="2" fill="var(--office-ok)" width="18">
          <animate attributeName="width" values="4;22;10;4" dur={`${1.5 + i * 0.4}s`} repeatCount="indefinite" />
        </rect>
      ))}
      <rect x="33" y="34" width="4" height="4" fill="var(--office-muted)" />
      {id === "juridico" && <><rect x="-44" y="30" width="16" height="8" fill="var(--office-text)" /><rect x="-42" y="26" width="16" height="6" fill="var(--office-paper)" /></>}
      {id === "ti" && <g aria-label="Rack de servidores"><rect x="-90" y="4" width="28" height="70" rx="3" fill="var(--office-ink)" stroke="var(--office-muted)" />{[14, 30, 46].map((y) => <g key={y}><rect x="-85" y={y} width="18" height="10" fill="var(--office-wall)" /><circle cx="-70" cy={y + 5} r="2" fill={cor} /></g>)}</g>}
      {id === "financeiro" && <circle cx="-38" cy="33" r="5" fill="var(--office-warning)" />}
      {chefe && <><rect x="-44" y="27" width="10" height="11" rx="2" fill="var(--office-paper)" /><path d="M-41 24 q3 -6 0 -10" stroke="var(--office-muted)" fill="none"><animate attributeName="opacity" values="0;1;0" dur="2s" repeatCount="indefinite" /></path></>}
      {/* lâmpada de status e crachá */}
      <circle cx="-40" cy="-6" r="5" fill={cor}><animate attributeName="opacity" values="1;0.35;1" dur={cor === "var(--office-ok)" ? "3s" : "0.9s"} repeatCount="indefinite" /></circle>
      <rect x="-30" y="86" width="60" height="14" rx="7" fill="var(--office-ink)" opacity="0.85" />
      <text x="0" y="96" textAnchor="middle" fontSize="9" fill="var(--office-text)" fontFamily="sans-serif">{NOME[id]}</text>
      {falando && (
        <g>
          <rect x="-14" y="-36" width="28" height="16" rx="6" fill="var(--office-text)" /><path d="M-3 -20 l3 6 l3 -6 z" fill="var(--office-text)" />
          {[-6, 0, 6].map((cx, i) => <circle key={cx} cx={cx} cy="-28" r="1.8" fill="var(--office-hair-dark)"><animate attributeName="opacity" values="0.2;1;0.2" dur="0.9s" begin={`${i * 0.2}s`} repeatCount="indefinite" /></circle>)}
        </g>
      )}
    </g>
  );
}

export function EscritorioCena({ cores, falando, trabalhando }: { cores: Record<AgenteId, string>; falando: AgenteId | null; trabalhando: boolean }) {
  const cena = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => { if (media.matches) cena.current?.pauseAnimations(); else cena.current?.unpauseAnimations(); };
    sync(); media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return (
    <div className="overflow-x-auto"><svg ref={cena} viewBox="0 0 800 410" className="w-full min-w-[640px]" role="img" aria-label="Escritório com o Chefe e cinco agentes, incluindo TI">
      <rect width="800" height="200" fill="var(--office-wall)" />
      <rect y="200" width="800" height="210" fill="var(--office-floor)" />
      {[120, 340, 560].map((x) => <g key={x}><rect x={x} y="18" width="110" height="50" rx="3" fill="var(--office-ink)" stroke="var(--office-juridico)" /><line x1={x + 55} y1="18" x2={x + 55} y2="68" stroke="var(--office-juridico)" /></g>)}
      <circle cx="150" cy="38" r="7" fill="var(--office-warning)" opacity="0.5" />
      <rect x="10" y="120" width="14" height="80" fill="var(--office-plant)" rx="6" /><circle cx="17" cy="112" r="14" fill="var(--office-plant)" />
      <rect x="772" y="120" width="14" height="80" fill="var(--office-plant)" rx="6" /><circle cx="779" cy="112" r="14" fill="var(--office-plant)" />
      {MESAS.map((m) => <Mesa key={m.id} {...m} cor={cores[m.id]} falando={falando === m.id} trabalhando={trabalhando} />)}
    </svg></div>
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
      : l.nivel === "erro" ? `${NOME[de]}, houve uma falha. Registre para revisão do administrador.`
      : `Entendido, ${NOME[de]}. Registre e mande resolver.`;
    out.push({ de: "chefe", texto: resp, nivel: l.nivel, hora: l.hora });
  }
  return out;
}

export function ChatEscritorio({ mensagens }: { mensagens: Msg[] }) {
  const fim = useRef<HTMLDivElement>(null);
  useEffect(() => { fim.current?.scrollIntoView({ block: "nearest" }); }, [mensagens.length]);
  return (
    <div className="h-72 space-y-2 overflow-y-auto rounded-md bg-office-ink/40 p-3">
      {mensagens.length === 0 && <p className="text-sm text-office-muted">Ninguém falou ainda. Clique em "Varredura geral" para reunir a equipe.</p>}
      {mensagens.map((m, i) => {
        const chefe = m.de === "chefe";
        const tom = m.nivel === "erro" ? "border-office-error/60" : m.nivel === "alerta" ? "border-office-warning/60" : "border-transparent";
        return (
          <div key={i} className={`flex ${chefe ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] min-w-0 rounded-lg border px-3 py-2 text-sm ${tom} ${chefe ? "rounded-br-sm bg-office-chefe text-office-text" : "rounded-bl-sm bg-office-text text-office-ink"}`}>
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
