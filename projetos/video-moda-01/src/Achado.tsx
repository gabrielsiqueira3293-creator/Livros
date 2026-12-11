import React from "react";
import { AbsoluteFill, Audio, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont } from "@remotion/google-fonts/Poppins";
import { andamento, BorraoDirecional, Brilho, clamp01, CURVA, Decodifica, formaEntre, Forma, Grao, Halo, mix } from "./acabamento";
import { ACHADO, COR, Gancho, Peca } from "./config";

const { fontFamily } = loadFont("normal", { weights: ["500", "700", "800", "900"], subsets: ["latin", "latin-ext"] });

// ───────────────────────── mundo (px do quadro 1080×1920 quando a câmera está em zoom 1)
const BARRA_Y = 612; // centro da barra da arara
const BARRA_R = 8; // meia espessura da barra
const GANCHO_R = BARRA_R + 3; // raio interno do gancho = encosta na barra (contato de verdade)
const PESCOCO = BARRA_Y + 62; // onde a gola da camiseta começa
const XS = [210, 540, 870]; // um cabide por camiseta

// ───────────────────────── câmera: pontos-chave (quadro, centro x/y no mundo, zoom, curva até chegar nele)
type Chave = { f: number; x: number; y: number; z: number; curva?: (t: number) => number };
const QUINT = (t: number) => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2);
const CHAVES: Chave[] = [
  { f: 0, x: 540, y: 935, z: 1.34 },
  { f: 42, x: 540, y: 900, z: 1.0, curva: CURVA.entra }, // gancho: recua revelando a arara inteira
  { f: 75, x: 540, y: 900, z: 1.0 },
  { f: 90, x: XS[0], y: 900, z: 1.8, curva: CURVA.atravessa }, // push: a camiseta 1 vira a cena
  { f: 135, x: XS[0], y: 900, z: 1.8 },
  { f: 150, x: XS[1], y: 900, z: 1.8, curva: QUINT }, // whip pan
  { f: 195, x: XS[1], y: 900, z: 1.8 },
  { f: 210, x: XS[2], y: 900, z: 1.8, curva: QUINT }, // whip pan
  { f: 255, x: XS[2], y: 900, z: 1.8 },
  { f: 285, x: 540, y: 880, z: 1.0, curva: CURVA.atravessa }, // pullback: o kit inteiro
  { f: 999, x: 540, y: 880, z: 1.0 },
];

const camera = (f: number) => {
  let i = 0;
  while (i < CHAVES.length - 2 && f >= CHAVES[i + 1].f) i++;
  const a = CHAVES[i];
  const b = CHAVES[i + 1];
  const t = clamp01((f - a.f) / (b.f - a.f));
  const q = (b.curva ?? CURVA.atravessa)(t);
  // zoom exponencial parece velocidade constante ao olho
  const z = a.z * Math.pow(b.z / a.z, q);
  // flutuação de câmera na mão: ±5 px, ±0,3°
  return {
    x: mix(a.x, b.x, q) + 4 * Math.sin(f / 23),
    y: mix(a.y, b.y, q) + 3 * Math.sin(f / 31 + 1),
    z,
    rot: 0.3 * Math.sin(f / 41),
  };
};

// ───────────────────────── camiseta pendurada (desenho de prévia; com foto real usa a foto)
// origem = centro da gola; manga caída de quem está no cabide
const CAMISETA =
  "M -44 0 C -30 24, 30 24, 44 0 L 120 20 L 166 128 L 122 146 L 114 132 L 114 398 Q 0 408 -114 398 L -114 132 L -122 146 L -166 128 L -120 20 Z";

// ângulo de balanço: pêndulo amortecido em torno da barra (período ~1,3 s para ~45 cm de cabide+camiseta)
const balanco = (f: number, i: number) => {
  const A = [5.5, -4.2, 6.2][i];
  const fase = [0, 1.7, 3.1][i];
  const decai = Math.exp(-f / 38);
  return A * decai * Math.sin((2 * Math.PI * f) / 40 + fase);
};

const Gancho: React.FC<{ x: number }> = ({ x }) => {
  // haste sobe da gola, enrola por cima da barra encostando nela e a ponta desce do outro lado
  const r = GANCHO_R;
  const d = `M ${x} ${PESCOCO + 4} L ${x - r} ${BARRA_Y + 34} L ${x - r} ${BARRA_Y} A ${r} ${r} 0 0 1 ${x + r} ${BARRA_Y} L ${x + r} ${BARRA_Y + 9}`;
  return (
    <path d={d} fill="none" stroke={COR.metal} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
  );
};

const Camiseta: React.FC<{ peca: Peca; x: number; ang: number; id: string }> = ({ peca, x, ang, id }) => {
  const c = peca.cor;
  const rot = `rotate(${ang.toFixed(3)} ${x} ${BARRA_Y})`;
  const pos = `translate(${x} ${PESCOCO})`;
  return (
    <g>
      {/* sombra na parede: luz de cima à esquerda → sombra para baixo à direita, gira junto */}
      <g transform={`translate(16 22) ${rot}`} opacity={0.42} filter={`url(#sombra)`}>
        <g transform={pos}>
          <path d={CAMISETA} fill="#000" />
        </g>
      </g>
      <g transform={rot}>
        <Gancho x={x} />
        {peca.foto ? (
          <image
            href={staticFile(`produto/${peca.foto}`)}
            x={x - 180}
            y={PESCOCO - 6}
            width={360}
            height={440}
            preserveAspectRatio="xMidYMin meet"
          />
        ) : (
          <g transform={pos}>
            <defs>
              <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor={c.luz} />
                <stop offset="0.45" stopColor={c.base} />
                <stop offset="1" stopColor={c.sombra} />
              </linearGradient>
            </defs>
            <path d={CAMISETA} fill={`url(#${id}-g)`} />
            {/* dobras do tecido caindo do ombro */}
            <path d="M -70 40 C -64 160, -80 280, -66 396" stroke={c.sombra} strokeWidth={10} opacity={0.35} fill="none" filter="url(#macio)" />
            <path d="M 52 60 C 62 170, 46 300, 60 398" stroke={c.sombra} strokeWidth={9} opacity={0.3} fill="none" filter="url(#macio)" />
            <path d="M -10 40 C -4 170, -14 290, -6 400" stroke={c.luz} strokeWidth={14} opacity={0.18} fill="none" filter="url(#macio)" />
            <path d="M 114 132 C 96 118, 104 70, 120 20" stroke={c.sombra} strokeWidth={6} opacity={0.4} fill="none" filter="url(#macio)" />
            <path d="M -114 132 C -96 118, -104 70, -120 20" stroke={c.sombra} strokeWidth={6} opacity={0.35} fill="none" filter="url(#macio)" />
            {/* gola canelada e costuras */}
            <path d="M -44 0 C -30 24, 30 24, 44 0" stroke={c.linha} strokeWidth={9} fill="none" />
            <path d="M -38 6 C -26 26, 26 26, 38 6" stroke={c.sombra} strokeWidth={1.5} fill="none" opacity={0.6} />
            <path d="M -112 386 Q 0 396 112 386" stroke={c.linha} strokeWidth={2} strokeDasharray="6 5" fill="none" />
            <path d="M 160 116 L 124 132" stroke={c.linha} strokeWidth={2} strokeDasharray="5 4" fill="none" />
            <path d="M -160 116 L -124 132" stroke={c.linha} strokeWidth={2} strokeDasharray="5 4" fill="none" />
          </g>
        )}
      </g>
    </g>
  );
};

const Mundo: React.FC<{ f: number }> = ({ f }) => (
  <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", overflow: "visible" }}>
    <defs>
      <filter id="sombra" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation={14} />
      </filter>
      <filter id="macio" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation={5} />
      </filter>
      <linearGradient id="barra" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#E4E1E8" />
        <stop offset="0.5" stopColor="#8E8A94" />
        <stop offset="1" stopColor="#4A4750" />
      </linearGradient>
    </defs>
    {/* sombra da barra na parede */}
    <rect x={-900} y={BARRA_Y + 10} width={2900} height={BARRA_R * 2} fill="#000" opacity={0.35} filter="url(#sombra)" />
    {/* barra da arara: passa das bordas do quadro em qualquer zoom (os pés ficam fora de cena) */}
    <rect x={-900} y={BARRA_Y - BARRA_R} width={2900} height={BARRA_R * 2} rx={BARRA_R} fill="url(#barra)" />
    {ACHADO.pecas.map((p, i) => (
      <Camiseta key={i} id={`c${i}`} peca={p} x={XS[i]} ang={balanco(f, i)} />
    ))}
  </svg>
);

const Parede: React.FC = () => (
  <AbsoluteFill style={{ left: -1500, top: -1500, width: 4080, height: 4920 }}>
    <AbsoluteFill style={{ background: COR.parede }} />
    {/* reboco: textura de pontos muito sutil */}
    <AbsoluteFill
      style={{ backgroundImage: "radial-gradient(rgba(255,255,255,0.035) 1.4px, transparent 1.4px)", backgroundSize: "18px 18px" }}
    />
    {/* rodapé e chão */}
    <div style={{ position: "absolute", left: 0, right: 0, top: 1500 + 1560, height: 3000, background: "linear-gradient(#100E13, #0A090C)" }} />
    <div style={{ position: "absolute", left: 0, right: 0, top: 1500 + 1546, height: 14, background: "#26222B" }} />
  </AbsoluteFill>
);

// ───────────────────────── textos (camada de interface, fora da câmera)
const Palavras: React.FC<{ texto: string; inicio: number; saida: number; tamanho: number; f: number; cor?: string }> = ({
  texto,
  inicio,
  saida,
  tamanho,
  f,
  cor = COR.texto,
}) => (
  <div style={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: `0 ${tamanho * 0.28}px` }}>
    {texto.split(" ").map((w, i) => {
      const e = andamento(f, inicio + i * 3, 9, CURVA.entra);
      const s = andamento(f, saida + i * 2, 9, CURVA.sai);
      return (
        <span
          key={i}
          style={{
            display: "inline-block",
            fontSize: tamanho,
            fontWeight: 900,
            color: cor,
            letterSpacing: -tamanho * 0.02,
            lineHeight: 1.05,
            opacity: e * (1 - s),
            transform: `translateY(${(1 - e) * tamanho * 0.35 - s * tamanho * 0.5}px)`,
            filter: `blur(${((1 - e) * 10 + s * 10).toFixed(1)}px)`,
            textShadow: "0 6px 30px rgba(0,0,0,0.55)",
          }}
        >
          {w}
        </span>
      );
    })}
  </div>
);

const Pilula: React.FC<{ texto: string; p: number; s: number; tamanho?: number }> = ({ texto, p, s, tamanho = 56 }) => (
  <div
    style={{
      display: "inline-block",
      padding: `${tamanho * 0.18}px ${tamanho * 0.5}px`,
      borderRadius: 999,
      background: COR.laranja,
      color: COR.laranjaTexto,
      fontSize: tamanho,
      fontWeight: 800,
      transform: `scale(${(p * (1 - s * 0.3)).toFixed(3)}) rotate(${mix(-6, -2, p).toFixed(2)}deg) translateY(${-s * 60}px)`,
      opacity: clamp01(p * 2) * (1 - s),
      boxShadow: "0 14px 40px rgba(255,106,19,0.35)",
    }}
  >
    {texto}
  </div>
);

const GanchoTexto: React.FC<{ f: number; g: Gancho }> = ({ f, g }) => {
  const { fps } = useVideoConfig();
  const carimbo = spring({ frame: f - 18, fps, config: { stiffness: 260, damping: 14 } });
  const s = andamento(f, 78, 10, CURVA.sai);
  return (
    <AbsoluteFill style={{ top: 290, height: 300, alignItems: "center" }}>
      <Palavras texto={g.linha1} inicio={2} saida={76} tamanho={g.linha1.length > 16 ? 78 : 96} f={f} />
      <div style={{ marginTop: 22 }}>
        <Pilula texto={g.linha2} p={carimbo} s={s} />
      </div>
    </AbsoluteFill>
  );
};

// rótulo de cada camiseta: entra quando a câmera assenta, sai junto com o whip (vai para o mesmo lado)
const Rotulo: React.FC<{ f: number; i: number; entra: number; sai: number }> = ({ f, i, entra, sai }) => {
  const e = andamento(f, entra, 10, CURVA.entra);
  const s = andamento(f, sai, 12, CURVA.sai);
  if (f < entra - 1 || f > sai + 14) return null;
  const dx = -s * 900; // a câmera vai para a direita, o texto escorrega para a esquerda
  return (
    <AbsoluteFill style={{ top: 300, height: 260, alignItems: "center" }}>
      <BorraoDirecional vx={s > 0 && s < 1 ? 3000 : 0} style={{ transform: `translateX(${dx}px)` }}>
        <div style={{ textAlign: "center", opacity: e }}>
          <div style={{ fontSize: 34, fontWeight: 700, color: COR.laranja, letterSpacing: 6, transform: `translateY(${(1 - e) * 20}px)` }}>
            {i + 1}/{ACHADO.qtd}
          </div>
          <div
            style={{
              fontSize: 120,
              fontWeight: 900,
              color: COR.texto,
              letterSpacing: -2,
              lineHeight: 1,
              transform: `translateY(${(1 - e) * 40}px)`,
              filter: `blur(${((1 - e) * 12).toFixed(1)}px)`,
              textShadow: "0 8px 30px rgba(0,0,0,0.5)",
            }}
          >
            {ACHADO.pecas[i].nome}
          </div>
        </div>
      </BorraoDirecional>
    </AbsoluteFill>
  );
};

// preço → vira o botão do carrinho (match cut de forma)
const CAIXA_PRECO = { x: 540, y: 1128, w: 740, h: 160, r: 30 }; // x/y = centro
const CAIXA_CTA = { x: 540, y: 1110, w: 840, h: 124, r: 62 };

const Carrinho: React.FC<{ tam: number; cor: string }> = ({ tam, cor }) => (
  <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke={cor} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 3h3l2.6 11.2a1.5 1.5 0 0 0 1.5 1.1h8.6a1.5 1.5 0 0 0 1.5-1.1L21 7H6.2" />
    <circle cx="9.5" cy="20" r="1.4" fill={cor} />
    <circle cx="17" cy="20" r="1.4" fill={cor} />
  </svg>
);

const PrecoECta: React.FC<{ f: number }> = ({ f }) => {
  const entra = andamento(f, 262, 14, CURVA.entra);
  const morf = andamento(f, 300, 14, CURVA.atravessa);
  const brilho = clamp01((f - 286) / 14);
  if (f < 260) return null;
  const caixa = formaEntre(CAIXA_PRECO, CAIXA_CTA, morf);
  const cor = morf < 0.5 ? "rgba(20,18,24,0.88)" : COR.laranja;
  const conteudoPreco = 1 - clamp01(morf * 3);
  const conteudoCta = clamp01((f - 309) / 6);
  const pulo = f > 318 ? Math.abs(Math.sin(((f - 318) * Math.PI) / 15)) : 0; // na batida (15 quadros)
  const cada = (parseFloat(ACHADO.preco.replace(",", ".")) / ACHADO.qtd).toFixed(2).replace(".", ",");
  return (
    <AbsoluteFill style={{ transform: `translateY(${(1 - entra) * 220}px)`, opacity: clamp01(entra * 1.5) }}>
      <Forma
        caixa={caixa}
        cor={cor}
        style={{
          border: morf < 0.5 ? `3px solid ${COR.laranja}` : "none",
          boxShadow: morf > 0.5 ? "0 18px 50px rgba(255,106,19,0.45)" : "0 18px 50px rgba(0,0,0,0.5)",
          backdropFilter: "blur(10px)",
        }}
      >
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 26, opacity: conteudoPreco }}>
          <div style={{ color: COR.apagado, fontSize: 30, fontWeight: 700, letterSpacing: 3, lineHeight: 1.2 }}>
            {ACHADO.rotuloKit.split(" ").slice(0, 2).join(" ")}
            <br />
            {ACHADO.rotuloKit.split(" ").slice(2).join(" ")}
          </div>
          <Brilho cor={COR.laranja} raio={22} p={brilho}>
            <div style={{ color: COR.texto, fontSize: 104, fontWeight: 900, letterSpacing: -2 }}>
              <span style={{ fontSize: 50, verticalAlign: "38%", marginRight: 8 }}>R$</span>
              <Decodifica texto={ACHADO.preco} p={andamento(f, 268, 20, CURVA.linear)} semente="preco" corEmbaralhada={COR.laranja} />
            </div>
          </Brilho>
        </div>
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 18,
            opacity: conteudoCta,
            color: COR.laranjaTexto,
            fontSize: 50,
            fontWeight: 900,
            letterSpacing: -0.5,
            transform: `scale(${mix(0.9, 1, conteudoCta)})`,
          }}
        >
          <Carrinho tam={58} cor={COR.laranjaTexto} />
          {ACHADO.cta}
        </div>
      </Forma>
      {/* "≈ R$ x cada" sob o preço */}
      <div
        style={{
          position: "absolute",
          top: CAIXA_PRECO.y + CAIXA_PRECO.h / 2 + 10,
          width: 1080,
          textAlign: "center",
          color: COR.texto,
          fontSize: 34,
          fontWeight: 600,
          opacity: clamp01((f - 290) / 6) * conteudoPreco,
        }}
      >
        sai ≈ R$ {cada} cada
      </div>
      {/* seta para o link do produto (canto de baixo do app) */}
      <div
        style={{
          position: "absolute",
          top: CAIXA_CTA.y + CAIXA_CTA.h / 2 + 6 + pulo * 14,
          width: 1080,
          display: "flex",
          justifyContent: "center",
          opacity: conteudoCta,
        }}
      >
        <svg width={70} height={56} viewBox="0 0 70 56">
          <path d="M8 10 L35 40 L62 10" stroke={COR.laranja} strokeWidth={10} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </AbsoluteFill>
  );
};

const Reprise: React.FC<{ f: number; g: Gancho }> = ({ f, g }) => {
  if (f < 300) return null;
  return (
    <AbsoluteFill style={{ top: 330, height: 200, alignItems: "center" }}>
      <Palavras texto={g.linha1} inicio={304} saida={9999} tamanho={g.linha1.length > 16 ? 72 : 86} f={f} />
    </AbsoluteFill>
  );
};

// ───────────────────────── composição
export const Achado: React.FC<{ gancho: Gancho; som?: string }> = ({ gancho, som }) => {
  const f = useCurrentFrame();
  const c = camera(f);
  const vx = (camera(f + 0.5).x - camera(f - 0.5).x) * c.z * 30;
  const mundoT = `translate(540px, 960px) rotate(${c.rot}deg) scale(${c.z}) translate(${-c.x}px, ${-c.y}px)`;
  // parede um pouco atrás da arara: anda 85% da câmera (paralaxe curta, a arara está encostada)
  const pz = 1 + (c.z - 1) * 0.85;
  const px = 540 + (c.x - 540) * 0.85;
  const py = 960 + (c.y - 960) * 0.85;
  const paredeT = `translate(540px, 960px) rotate(${c.rot}deg) scale(${pz}) translate(${-px}px, ${-py}px)`;
  // pulso de luz em cada corte
  const pulso = [90, 150, 210, 285].reduce((acc, k) => acc + Math.max(0, 1 - Math.abs(f - k) / 8), 0);
  return (
    <AbsoluteFill style={{ background: COR.fundo, fontFamily, overflow: "hidden" }}>
      <BorraoDirecional vx={vx} limiar={500} max={30} style={{ position: "absolute", inset: 0 }}>
        <AbsoluteFill style={{ transformOrigin: "0 0", transform: paredeT }}>
          <Parede />
        </AbsoluteFill>
        <Halo cor={COR.laranja} y="44%" tamanho={760} forca={0.13 + pulso * 0.08} />
        <AbsoluteFill style={{ transformOrigin: "0 0", transform: mundoT }}>
          <Mundo f={f} />
        </AbsoluteFill>
      </BorraoDirecional>
      {/* vinheta: escurece topo e base para o texto e a interface do app */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 26%, rgba(0,0,0,0) 62%, rgba(0,0,0,0.6) 100%)",
        }}
      />
      <GanchoTexto f={f} g={gancho} />
      <Rotulo f={f} i={0} entra={92} sai={136} />
      <Rotulo f={f} i={1} entra={152} sai={196} />
      <Rotulo f={f} i={2} entra={212} sai={256} />
      <PrecoECta f={f} />
      <Reprise f={f} g={gancho} />
      <Grao opacidade={0.07} />
      {som ? <Audio src={staticFile(som)} /> : null}
    </AbsoluteFill>
  );
};
