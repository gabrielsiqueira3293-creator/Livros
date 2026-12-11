/**
 * acabamento.tsx · os termos de motion que tiram a cara de amador de um vídeo em Remotion.
 *
 * Arquivo único, sem dependência além de `react` e `remotion`: copie para `src/` de qualquer projeto.
 * Cada peça tem o nome do termo no vídeo de referência e a regra de uso em `references/termos-motion.md`.
 *
 *   1  Easy (ease in-out) ... CURVA, andamento()          7  Wipe ............ <Empurra>
 *   2  Motion blur ......... <Rastro>, velocidade()       8  Glitch .......... <Glitch>
 *   3  Pullback ............ <Pullback>                   9  Mask reveal ..... <Revela>
 *   4  Parallax ............ <Parallax>                  10  Split text ...... <FalaPalavras>, palavrasDoAlinhamento()
 *   5  Match cut ........... formaEntre(), <Forma>       11  Grain ........... <Grao>
 *   6  Track matte ......... <Janela>                    12  Glow ............ <Brilho>, <Halo>
 *   +  círculo à mão ....... <Circulo>                    +  Som ............. marcas de som (SOM_DO_TERMO)
 *
 * Dinâmica tipográfica (2º vídeo de referência: texto É a cena, tema escuro ↔ claro):
 *  13  Frase viva .......... <FraseViva> (grotesca + serifa itálica, cinza → cor)   18  Barra que esvazia <BarraEsvazia>
 *  14  Inversão ............ <Inversao> (escuro ↔ claro por desfoque)               19  Comprime ........ <Comprime>
 *  15  Sublinhado à mão .... <Sublinhado>                                           20  Pílula numerada . <PilulaNumerada>
 *  16  Contador ............ <Contador> (dígitos com rastro vertical)              21  Sílabas ......... <Silabas>
 *  17  Órbita .............. <Orbita>                                               22  Voa e gruda ..... <Voa>
 *  23  Decodifica .......... <Decodifica> (letras embaralhadas que assentam)
 *
 * Toda função de tempo recebe QUADROS (30 fps), nunca segundos soltos.
 */
import React from "react";
import { AbsoluteFill, Easing, random, useCurrentFrame, useVideoConfig } from "remotion";

// ───────────────────────────────────────────── utilidades
export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
let _uid = 0;
const useId = (prefixo: string) => React.useMemo(() => `${prefixo}-${++_uid}`, [prefixo]);

// ───────────────────────────────────────────── 1 · EASY (ease in-out)
/**
 * O movimento acelera e freia, igual a um objeto real. Linear só em rotação contínua, rolagem de fundo e
 * contador de tempo. As curvas são as do vídeo de referência (expo-out na entrada, in-out na travessia).
 */
export const CURVA = {
  /** chega rápido e assenta devagar (entrada de qualquer coisa) */
  entra: Easing.bezier(0.16, 1, 0.3, 1),
  /** arranca devagar e sai rápido (saída) */
  sai: Easing.bezier(0.7, 0, 0.84, 0),
  /** sai do repouso e para no repouso (travessia, câmera, pullback, empurra) */
  atravessa: Easing.bezier(0.65, 0, 0.35, 1),
  /** passa um pouco do ponto e volta (pop de botão, carimbo, número que importa) */
  passa: Easing.bezier(0.34, 1.56, 0.64, 1),
  linear: (t: number) => t,
};

/** progresso 0→1 de `inicio` a `inicio + dur` quadros, já com a curva. */
export const andamento = (frame: number, inicio: number, dur: number, curva: (t: number) => number = CURVA.atravessa) =>
  curva(clamp01((frame - inicio) / Math.max(1, dur)));

// ───────────────────────────────────────────── 2 · MOTION BLUR
export type Ponto = { x: number; y: number };

/** velocidade em px/s de uma posição que é função do quadro (para dosar rastro, desfoque e volume do som). */
export const velocidade = (pos: (f: number) => Ponto, frame: number, fps = 30) => {
  const a = pos(frame - 0.5);
  const b = pos(frame + 0.5);
  return Math.hypot(b.x - a.x, b.y - a.y) * fps;
};

/**
 * Rastro de obturador: desenha o objeto em sub-quadros anteriores, cada vez mais fraco. Parado, as cópias
 * coincidem e o rastro some sozinho; rápido, ele aparece na direção do movimento, como uma câmera de
 * verdade (obturador de 180° = 0,5 quadro). `render(f)` desenha o objeto no quadro fracionário f.
 */
export const Rastro: React.FC<{
  render: (f: number) => React.ReactNode;
  amostras?: number;
  obturador?: number;
}> = ({ render, amostras = 12, obturador = 0.5 }) => {
  const frame = useCurrentFrame();
  const copias = [];
  for (let k = amostras - 1; k >= 1; k--) {
    const f = frame - (obturador * k) / (amostras - 1);
    copias.push(
      <AbsoluteFill key={k} style={{ opacity: 0.55 * (1 - k / amostras) }}>
        {render(f)}
      </AbsoluteFill>,
    );
  }
  return (
    <AbsoluteFill>
      {copias}
      <AbsoluteFill>{render(frame)}</AbsoluteFill>
    </AbsoluteFill>
  );
};

/**
 * Desfoque só na direção do movimento (eixo x ou y), dosado pela velocidade. Use em travessias rápidas
 * (wipe, entrada lateral de cartão, palavra subindo). Abaixo de `limiar` px/s não desfoca nada.
 */
export const BorraoDirecional: React.FC<{
  vx?: number;
  vy?: number;
  limiar?: number;
  max?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ vx = 0, vy = 0, limiar = 400, max = 28, children, style }) => {
  const id = useId("borrao");
  const dose = (v: number) => Math.min(max, Math.max(0, (Math.abs(v) - limiar) / 120));
  const sx = dose(vx);
  const sy = dose(vy);
  if (sx < 0.2 && sy < 0.2) return <div style={style}>{children}</div>;
  return (
    <div style={style}>
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <filter id={id} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={`${sx} ${sy}`} />
        </filter>
      </svg>
      <div style={{ filter: `url(#${id})`, width: "100%", height: "100%" }}>{children}</div>
    </div>
  );
};

// ───────────────────────────────────────────── 3 · PULLBACK
/**
 * A câmera começa colada num detalhe e recua até revelar tudo. `foco` é o ponto do quadro (px) que começa
 * no centro da tela; o zoom cai de `zoom` até 1 de forma exponencial (parece constante ao olho) com
 * CURVA.atravessa. No meio do recuo, desfoque leve proporcional à velocidade do zoom.
 */
export const Pullback: React.FC<{
  inicio: number;
  dur: number;
  foco: [number, number];
  zoom?: number;
  desfoque?: number;
  children: React.ReactNode;
}> = ({ inicio, dur, foco, zoom = 3.2, desfoque = 6, children }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const q = andamento(frame, inicio, dur);
  const z = Math.pow(zoom, 1 - q);
  const cx = mix(foco[0], width / 2, q);
  const cy = mix(foco[1], height / 2, q);
  const t = clamp01((frame - inicio) / dur);
  const veloc = Math.sin(Math.PI * t); // 0 nas pontas, 1 no meio
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          transformOrigin: "0 0",
          transform: `translate(${width / 2}px, ${height / 2}px) scale(${z}) translate(${-cx}px, ${-cy}px)`,
          filter: desfoque && t > 0 && t < 1 ? `blur(${(veloc * desfoque).toFixed(2)}px)` : undefined,
        }}
      >
        {children}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ───────────────────────────────────────────── 4 · PARALLAX
/**
 * Camadas em velocidades diferentes, criando profundidade. `camera` é quanto a câmera andou (px);
 * cada camada anda `camera × profundidade`: fundo 0,2–0,4, meio 0,6–0,8, frente 1–1,4. Quanto mais
 * longe, menor contraste (e `desfoque` opcional), nunca o contrário.
 */
export type Camada = { profundidade: number; desfoque?: number; opacidade?: number; conteudo: React.ReactNode };
export const Parallax: React.FC<{ camera: Ponto; camadas: Camada[] }> = ({ camera, camadas }) => (
  <AbsoluteFill style={{ overflow: "hidden" }}>
    {camadas.map((c, i) => (
      <AbsoluteFill
        key={i}
        style={{
          transform: `translate(${-camera.x * c.profundidade}px, ${-camera.y * c.profundidade}px)`,
          filter: c.desfoque ? `blur(${c.desfoque}px)` : undefined,
          opacity: c.opacidade ?? 1,
        }}
      >
        {c.conteudo}
      </AbsoluteFill>
    ))}
  </AbsoluteFill>
);

// ───────────────────────────────────────────── 5 · MATCH CUT
/** Caixa de uma forma: posição do centro, tamanho e raio do canto (px). */
export type Caixa = { x: number; y: number; w: number; h: number; r: number };
/**
 * A forma de uma cena continua na próxima: o círculo da gravação vira o botão do interruptor, o ponto
 * vira a bolinha do gráfico. Interpole a caixa entre a forma da cena A e a da cena B; no quadro em que
 * as duas coincidem, troque o resto da cena (o corte fica "escondido" na forma).
 */
export const formaEntre = (a: Caixa, b: Caixa, p: number): Caixa => ({
  x: mix(a.x, b.x, p),
  y: mix(a.y, b.y, p),
  w: mix(a.w, b.w, p),
  h: mix(a.h, b.h, p),
  r: mix(a.r, b.r, p),
});
export const Forma: React.FC<{ caixa: Caixa; cor: string; style?: React.CSSProperties; children?: React.ReactNode }> = ({
  caixa,
  cor,
  style,
  children,
}) => (
  <div
    style={{
      position: "absolute",
      left: caixa.x - caixa.w / 2,
      top: caixa.y - caixa.h / 2,
      width: caixa.w,
      height: caixa.h,
      borderRadius: caixa.r,
      background: cor,
      ...style,
    }}
  >
    {children}
  </div>
);

// ───────────────────────────────────────────── 6 · TRACK MATTE
/**
 * O texto vira janela para outra cena: a cena (children) só aparece por dentro das letras. Com `abre`
 * de 0 a 1, o texto cresce (até `escalaFinal`) em volta de `centroAbertura` (fração da largura do texto
 * em que está a letra por onde se entra) até a janela tomar a tela e a cena de dentro assumir.
 */
export const Janela: React.FC<{
  texto: string;
  fonte: string;
  tamanho: number;
  peso?: number;
  abre?: number;
  escalaFinal?: number;
  centro?: [number, number];
  centroAbertura?: number;
  contorno?: string;
  /** 0→1: o interior das letras acende (antes de abrir). Com `contorno`, comece em 0: só o traço aparece. */
  acende?: number;
  children: React.ReactNode;
}> = ({ texto, fonte, tamanho, peso = 900, abre = 0, escalaFinal = 40, centro, centroAbertura = 0.5, contorno, acende = 1, children }) => {
  const { width, height } = useVideoConfig();
  const id = useId("janela");
  const [cx, cy] = centro ?? [width / 2, height / 2];
  const e = Math.pow(escalaFinal, CURVA.sai(clamp01(abre)));
  // estimativa da largura do texto para o ponto de abertura (fontes de exibição: ~0,62 em por letra)
  const larg = texto.length * tamanho * 0.62;
  const ox = cx + (centroAbertura - 0.5) * larg;
  const tf = `translate(${ox} ${cy}) scale(${e}) translate(${-ox} ${-cy})`;
  return (
    <AbsoluteFill>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <mask id={id} maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={height}>
            <rect width={width} height={height} fill="black" />
            <text
              x={cx}
              y={cy}
              transform={tf}
              textAnchor="middle"
              dominantBaseline="central"
              fill="white"
              style={{ fontFamily: fonte, fontWeight: peso, fontSize: tamanho, letterSpacing: "-0.02em" }}
            >
              {texto}
            </text>
          </mask>
        </defs>
        <foreignObject x={0} y={0} width={width} height={height} mask={`url(#${id})`} opacity={clamp01(acende)}>
          <div style={{ width, height, position: "relative" }}>{children}</div>
        </foreignObject>
        {contorno && abre < 0.3 ? (
          <text
            x={cx}
            y={cy}
            transform={tf}
            textAnchor="middle"
            dominantBaseline="central"
            fill="none"
            stroke={contorno}
            strokeWidth={2}
            opacity={1 - clamp01(abre / 0.3)}
            style={{ fontFamily: fonte, fontWeight: peso, fontSize: tamanho, letterSpacing: "-0.02em" }}
          >
            {texto}
          </text>
        ) : null}
      </svg>
      {/* a escala pode mirar um vão entre letras: no fim a cena de dentro assume a tela inteira */}
      {abre > 0.7 ? <AbsoluteFill style={{ opacity: CURVA.entra(clamp01((abre - 0.7) / 0.3)) }}>{children}</AbsoluteFill> : null}
    </AbsoluteFill>
  );
};

// ───────────────────────────────────────────── 7 · WIPE (empurra)
/**
 * Uma cena empurra a outra: as duas andam juntas, sem vão entre elas, com desfoque na direção do
 * movimento no meio da travessia e uma borda de `cor` na frente da cena que entra.
 */
export const Empurra: React.FC<{
  p: number;
  de: React.ReactNode;
  para: React.ReactNode;
  direcao?: "esquerda" | "direita" | "cima" | "baixo";
  borda?: string;
  desfoque?: number;
}> = ({ p, de, para, direcao = "esquerda", borda, desfoque = 18 }) => {
  const { width, height } = useVideoConfig();
  const q = CURVA.atravessa(clamp01(p));
  const horiz = direcao === "esquerda" || direcao === "direita";
  const sinal = direcao === "esquerda" || direcao === "cima" ? -1 : 1;
  const L = horiz ? width : height;
  const d = sinal * q * L;
  const v = Math.sin(Math.PI * clamp01(p)); // velocidade relativa
  const borrao = v * desfoque;
  const t = (off: number) => (horiz ? `translateX(${d + off}px)` : `translateY(${d + off}px)`);
  const filtro = (s: number) =>
    s > 0.3 ? (horiz ? `url(#empurra-x-${Math.round(s)})` : `url(#empurra-y-${Math.round(s)})`) : undefined;
  const s = Math.round(borrao);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <filter id={`empurra-x-${s}`} x="-20%" y="0" width="140%" height="100%">
          <feGaussianBlur stdDeviation={`${s} 0`} />
        </filter>
        <filter id={`empurra-y-${s}`} x="0" y="-20%" width="100%" height="140%">
          <feGaussianBlur stdDeviation={`0 ${s}`} />
        </filter>
      </svg>
      <AbsoluteFill style={{ transform: t(0), filter: filtro(borrao) }}>{de}</AbsoluteFill>
      <AbsoluteFill style={{ transform: t(-sinal * L), filter: filtro(borrao) }}>
        {para}
        {borda ? (
          <div
            style={{
              position: "absolute",
              background: borda,
              boxShadow: `0 0 24px ${borda}`,
              opacity: v,
              ...(horiz
                ? { top: 0, bottom: 0, width: 6, [sinal < 0 ? "left" : "right"]: 0 }
                : { left: 0, right: 0, height: 6, [sinal < 0 ? "top" : "bottom"]: 0 }),
            }}
          />
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ───────────────────────────────────────────── 8 · GLITCH
/**
 * O corte picota para marcar virada (antes → depois, mito → verdade). Só dentro da janela de `dur`
 * quadros (4 a 8; mais que isso cansa): fatias horizontais deslocadas e canais de cor separados.
 * Uma vez por vídeo, duas no máximo, sempre num momento de virada.
 */
export const Glitch: React.FC<{
  inicio: number;
  dur?: number;
  forca?: number;
  fatias?: number;
  semente?: string;
  /** faixa da altura (em %) onde caem os cortes: concentre no conteúdo, ex. [30, 50] */
  faixa?: [number, number];
  children: React.ReactNode;
}> = ({ inicio, dur = 6, forca = 1, fatias = 16, semente = "glitch", faixa = [0, 100], children }) => {
  const frame = useCurrentFrame();
  const t = frame - inicio;
  if (t < 0 || t >= dur) return <AbsoluteFill>{children}</AbsoluteFill>;
  const pico = Math.sin(Math.PI * ((t + 0.5) / dur)); // mais forte no meio
  const f = Math.floor(frame);
  const desloc = (i: number) => {
    const r = random(`${semente}-${f}-${i}`);
    return (r < 0.5 ? -1 : 1) * (0.35 + 0.65 * Math.abs(r - 0.5) * 2) * 70 * forca * pico;
  };
  const cortes: number[] = [0, faixa[0]];
  for (let i = 1; i < fatias; i++) cortes.push(faixa[0] + random(`${semente}-c-${f}-${i}`) * (faixa[1] - faixa[0]));
  cortes.push(faixa[1], 100);
  cortes.sort((a, b) => a - b);
  const canal = 14 * forca * pico;
  return (
    <AbsoluteFill style={{ isolation: "isolate" }}>
      <AbsoluteFill style={{ transform: `translateX(${-canal}px)`, opacity: 0.85, mixBlendMode: "screen", filter: "sepia(1) saturate(8) hue-rotate(-50deg) brightness(1.3)" }}>
        {children}
      </AbsoluteFill>
      <AbsoluteFill style={{ transform: `translateX(${canal}px)`, opacity: 0.85, mixBlendMode: "screen", filter: "sepia(1) saturate(8) hue-rotate(140deg) brightness(1.3)" }}>
        {children}
      </AbsoluteFill>
      {cortes.slice(0, -1).map((y0, i) => (
        <AbsoluteFill
          key={i}
          style={{
            clipPath: `inset(${y0}% 0 ${100 - cortes[i + 1]}% 0)`,
            transform: `translateX(${random(`${semente}-s-${f}-${i}`) > 0.35 ? desloc(i) : 0}px)`,
          }}
        >
          {children}
        </AbsoluteFill>
      ))}
    </AbsoluteFill>
  );
};

// ───────────────────────────────────────────── 9 · MASK REVEAL
/**
 * A palavra surge de trás de uma linha: a linha se desenha primeiro (da esquerda), e o texto sobe de
 * trás dela, cortado pela borda (overflow). `p` 0→1; a linha usa o primeiro terço, o texto o resto.
 * `saida` 0→1 faz o caminho inverso (o texto desce de volta e a linha recolhe para a direita).
 */
export const Revela: React.FC<{
  p: number;
  saida?: number;
  cor?: string;
  linha?: boolean;
  de?: "baixo" | "cima";
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ p, saida = 0, cor = "currentColor", linha = true, de = "baixo", children, style }) => {
  const pl = CURVA.entra(clamp01(p / 0.4));
  const pt = CURVA.entra(clamp01((p - 0.2) / 0.8));
  const st = CURVA.sai(clamp01(saida / 0.7));
  const sl = CURVA.atravessa(clamp01((saida - 0.4) / 0.6));
  const sinal = de === "baixo" ? 1 : -1;
  const y = sinal * (1 - pt) * 105 + sinal * st * 105;
  return (
    <div style={{ position: "relative", display: "inline-block", ...style }}>
      <div style={{ overflow: "hidden", paddingBottom: "0.08em" }}>
        <div style={{ transform: `translateY(${y}%)` }}>{children}</div>
      </div>
      {linha ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            [de === "baixo" ? "bottom" : "top"]: 0,
            height: 4,
            background: cor,
            transformOrigin: saida > 0 ? "right" : "left",
            transform: `scaleX(${saida > 0 ? 1 - sl : pl})`,
          }}
        />
      ) : null}
    </div>
  );
};

// ───────────────────────────────────────────── + CÍRCULO À MÃO
/**
 * O traço de caneta em volta da palavra-chave (o "amadora", o "janela" do vídeo). Elipse imperfeita
 * que passa do ponto de partida, levemente torta, desenhada em ~10 quadros com CURVA.entra.
 * Uma por cena, no máximo; nunca junto com marca-texto na mesma palavra.
 */
export const Circulo: React.FC<{
  p: number;
  largura: number;
  altura: number;
  cor: string;
  espessura?: number;
  inclinacao?: number;
  style?: React.CSSProperties;
}> = ({ p, largura, altura, cor, espessura = 4, inclinacao = -3, style }) => {
  const rx = largura / 2 + 10;
  const ry = altura / 2 + 6;
  const pts: string[] = [];
  const voltas = 1.12; // passa 12% do começo, como a mão de verdade
  const N = 64;
  for (let i = 0; i <= N; i++) {
    const a = -2.4 + (i / N) * voltas * Math.PI * 2;
    const k = 1 + 0.06 * (i / N); // a volta termina um pouco mais aberta
    pts.push(`${(rx * k * Math.cos(a)).toFixed(1)},${(ry * k * Math.sin(a)).toFixed(1)}`);
  }
  const d = `M${pts.join(" L")}`;
  const comp = 2 * Math.PI * Math.sqrt((rx * rx + ry * ry) / 2) * voltas * 1.04;
  const q = CURVA.entra(clamp01(p));
  return (
    <svg
      width={rx * 2 + 40}
      height={ry * 2 + 40}
      viewBox={`${-rx - 20} ${-ry - 20} ${rx * 2 + 40} ${ry * 2 + 40}`}
      style={{ position: "absolute", left: "50%", top: "50%", transform: `translate(-50%,-50%) rotate(${inclinacao}deg)`, overflow: "visible", pointerEvents: "none", ...style }}
    >
      <path d={d} fill="none" stroke={cor} strokeWidth={espessura} strokeLinecap="round" strokeDasharray={comp} strokeDashoffset={comp * (1 - q)} />
    </svg>
  );
};

// ───────────────────────────────────────────── 10 · SPLIT TEXT (no tempo da voz)
export type PalavraFalada = { w: string; f: number; tom?: "destaque" | "circulo" | "serifa" | "alerta" };
/**
 * Converte o alinhamento por caractere da ElevenLabs (`characters`, `character_start_times_seconds`,
 * resposta de text-to-speech/with-timestamps) em palavras com o quadro em que cada uma começa.
 * `inicio` = quadro em que a fala entra no vídeo.
 */
export const palavrasDoAlinhamento = (
  caracteres: string[],
  inicios: number[],
  fps = 30,
  inicio = 0,
): PalavraFalada[] => {
  const out: PalavraFalada[] = [];
  let atual = "";
  let t0 = -1;
  caracteres.forEach((c, i) => {
    if (/\s/.test(c)) {
      if (atual) out.push({ w: atual, f: inicio + Math.round(t0 * fps) });
      atual = "";
      t0 = -1;
    } else {
      if (t0 < 0) t0 = inicios[i];
      atual += c;
    }
  });
  if (atual) out.push({ w: atual, f: inicio + Math.round(t0 * fps) });
  return out;
};

/**
 * Sem alinhamento: estima o quadro de cada palavra pelo ritmo de fala (~15 caracteres por segundo).
 * Marcas: `*palavra*` destaque, `[palavra]` círculo, `_palavra_` serifa itálica, `~palavra~` alerta,
 * `|` sozinho quebra a linha (não conta tempo).
 */
export const palavrasNoRitmo = (texto: string, inicio: number, fps = 30, cps = 15): PalavraFalada[] => {
  let f = inicio;
  return texto
    .split(/\s+/)
    .filter(Boolean)
    .map((bruta) => {
      if (bruta === "|") return { w: "\n", f: Math.round(f) };
      const tom = bruta.startsWith("*")
        ? "destaque"
        : bruta.startsWith("[")
          ? "circulo"
          : bruta.startsWith("_")
            ? "serifa"
            : bruta.startsWith("~")
              ? "alerta"
              : undefined;
      const w = bruta.replace(/[*[\]_~]/g, "");
      const p: PalavraFalada = { w, f: Math.round(f), tom };
      f += ((w.length + 1) / cps) * fps;
      return p;
    });
};

/**
 * Split text: cada palavra entra no quadro em que é falada, subindo 0,35 em com rastro vertical
 * (desfoque só no eixo y) e opacidade, em `durPalavra` quadros com CURVA.entra. A palavra `destaque`
 * ganha a cor de destaque; a `circulo` ganha o <Circulo> logo depois de assentar.
 */
export const FalaPalavras: React.FC<{
  palavras: PalavraFalada[];
  tamanho: number;
  cor: string;
  destaque: string;
  peso?: number;
  fonte?: string;
  durPalavra?: number;
  alinhamento?: "center" | "left";
  style?: React.CSSProperties;
}> = ({ palavras, tamanho, cor, destaque, peso = 800, fonte, durPalavra = 7, alinhamento = "center", style }) => {
  const frame = useCurrentFrame();
  return (
    <div
      style={{
        fontSize: tamanho,
        fontWeight: peso,
        fontFamily: fonte,
        color: cor,
        lineHeight: 1.15,
        textAlign: alinhamento,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: alinhamento === "center" ? "center" : "flex-start",
        columnGap: "0.26em",
        ...style,
      }}
    >
      {palavras.map((p, i) => {
        if (p.w === "\n") return <span key={i} style={{ flexBasis: "100%", height: 0 }} />;
        const q = clamp01((frame - p.f) / durPalavra);
        const e = CURVA.entra(q);
        const vy = (1 - q) * 14; // desfoque vertical enquanto sobe
        return (
          <span key={i} style={{ position: "relative", display: "inline-block" }}>
            <span
              style={{
                display: "inline-block",
                transform: `translateY(${(1 - e) * 0.35}em)`,
                opacity: Math.min(1, q * 1.8),
                filter: vy > 0.4 ? `blur(${(vy * 0.35).toFixed(2)}px)` : undefined,
                color: p.tom === "destaque" ? destaque : undefined,
              }}
            >
              {p.w}
            </span>
            {p.tom === "circulo" ? (
              <Circulo p={clamp01((frame - p.f - durPalavra) / 10)} largura={p.w.length * tamanho * 0.5} altura={tamanho * 1.05} cor={destaque} espessura={Math.max(3, tamanho / 14)} />
            ) : null}
          </span>
        );
      })}
    </div>
  );
};

// ───────────────────────────────────────────── 11 · GRAIN
/**
 * Grão de filme por cima de tudo: tira a cara de digital (gradiente liso, preto chapado). Muda a cada
 * 2 quadros (15 fps de grão, como película). Escuro: `overlay` 0,06–0,09. Claro (papel): `multiply`
 * 0,04–0,06. Mais que isso vira sujeira e pesa na compressão do Instagram.
 */
export const Grao: React.FC<{ opacidade?: number; modo?: "overlay" | "multiply" | "soft-light"; escala?: number }> = ({
  opacidade = 0.07,
  modo = "overlay",
  escala = 0.9,
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const id = useId("grao");
  const semente = Math.floor(frame / 2);
  return (
    <AbsoluteFill style={{ pointerEvents: "none", mixBlendMode: modo, opacity: opacidade }}>
      <svg width={width} height={height}>
        <filter id={id}>
          <feTurbulence type="fractalNoise" baseFrequency={escala} numOctaves={2} seed={semente} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncR type="linear" slope={2.4} intercept={-0.7} />
            <feFuncG type="linear" slope={2.4} intercept={-0.7} />
            <feFuncB type="linear" slope={2.4} intercept={-0.7} />
            <feFuncA type="linear" slope={0} intercept={1} />
          </feComponentTransfer>
        </filter>
        <rect width={width} height={height} filter={`url(#${id})`} />
      </svg>
    </AbsoluteFill>
  );
};

// ───────────────────────────────────────────── 12 · GLOW
/**
 * Brilho destaca o que importa: só no UM elemento da cena que a fala está apontando (o botão, o número,
 * a barra que cresce). Entra com um pico (`p` 0→1 passa de 1,4× e assenta em 1×). Glow em tudo = cara de IA.
 */
export const Brilho: React.FC<{ cor: string; raio?: number; p?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({
  cor,
  raio = 24,
  p = 1,
  children,
  style,
}) => {
  const k = p < 1 ? mix(0, 1.4, CURVA.entra(clamp01(p / 0.5))) - (p > 0.5 ? 0.4 * CURVA.atravessa((p - 0.5) / 0.5) : 0) : 1;
  return (
    <div style={{ filter: `drop-shadow(0 0 ${(raio * 0.35 * k).toFixed(1)}px ${cor}) drop-shadow(0 0 ${(raio * k).toFixed(1)}px ${cor}66)`, ...style }}>
      {children}
    </div>
  );
};

/** Halo de fundo: luz suave atrás da área de ação (centro da cena), que respira ±4% devagar. */
export const Halo: React.FC<{ cor: string; x?: string; y?: string; tamanho?: number; forca?: number }> = ({
  cor,
  x = "50%",
  y = "40%",
  tamanho = 900,
  forca = 0.22,
}) => {
  const frame = useCurrentFrame();
  const r = 1 + 0.04 * Math.sin(frame / 45);
  return (
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        background: `radial-gradient(${tamanho * r}px ${tamanho * r}px at ${x} ${y}, ${cor}${Math.round(forca * 255)
          .toString(16)
          .padStart(2, "0")}, transparent 70%)`,
      }}
    />
  );
};

// ───────────────────────────────────────────── + SOM
/**
 * O som acompanha cada movimento. Para cada termo, o tipo de som e ONDE ele cai em relação ao
 * movimento (em quadros). Use para escrever a lista de efeitos (`sons.py`, mixagem) com as MESMAS
 * frações da cena; os nomes de busca funcionam em `biblioteca-audio/buscar.py`.
 */
export const SOM_DO_TERMO: Record<string, { som: string; busca: string; quando: string }> = {
  easy: { som: "nenhum próprio (o som é do que se move)", busca: "", quando: "" },
  motionBlur: { som: "whoosh curto", busca: "whoosh --dur 0.6", quando: "pico do som no quadro de maior velocidade" },
  pullback: { som: "whoosh grave longo ou riser invertido", busca: "riser", quando: "começa junto do recuo, termina quando assenta" },
  parallax: { som: "ar/ambiente baixo", busca: "wind --dur 2", quando: "durante o movimento de câmera, −18 dB abaixo da voz" },
  matchCut: { som: "clique ou pop seco", busca: "pop", quando: "no quadro em que as formas coincidem" },
  trackMatte: { som: "whoosh que sobe", busca: "swoosh", quando: "acompanha a escala do texto; pico quando a janela toma a tela" },
  wipe: { som: "swipe", busca: "swipe whoosh", quando: "pico no meio da travessia (velocidade máxima)" },
  glitch: { som: "glitch digital", busca: "glitch short", quando: "exatamente nos quadros do picote, nem antes nem depois" },
  maskReveal: { som: "tique suave ou nenhum", busca: "click --dur 0.2", quando: "quando o texto termina de subir" },
  splitText: { som: "nenhum por palavra (a voz é o som)", busca: "", quando: "" },
  grain: { som: "nenhum", busca: "", quando: "" },
  glow: { som: "brilho/sparkle curto", busca: "sparkle", quando: "no pico do brilho" },
  circulo: { som: "risco de caneta", busca: "pencil", quando: "durante o traço (~10 quadros)" },
};

// ═════════════════════════════════════════════ DINÂMICA TIPOGRÁFICA (2º vídeo de referência)
// Texto como cena: centro-topo, palavra por palavra, grotesca semibold + UMA palavra em serifa itálica maior,
// tema escuro (#141316, grão e luz diagonal) ↔ claro (#F8F8F8, grade de pontos), uma cor de destaque (lima
// #D5FD39 no escuro; oliva #547500 no claro) e uma de alerta (vermelho #FF5A5F). Regras em termos-motion.md §7.

/** Os dois temas medidos no vídeo. `destaque` muda de tom no claro para manter contraste. */
export const TEMA = {
  escuro: { fundo: "#141316", canto: "#0C0B0E", texto: "#F5F5F2", apagado: "#6E6C73", destaque: "#D5FD39", brilho: "#FFFF52", alerta: "#FF5A5F", pilula: "#0B0B0C" },
  claro: { fundo: "#F8F8F8", canto: "#EDEDED", texto: "#121212", apagado: "#B4B4B4", destaque: "#547500", brilho: "#D5FD39", alerta: "#E5484D", pilula: "#121212" },
};
export type Tema = (typeof TEMA)["escuro"];

/** Fundo do tema: escuro com luz diagonal suave e cantos fechados; claro com grade de pontos. */
export const FundoTema: React.FC<{ tema: Tema }> = ({ tema }) => {
  const escuro = tema === TEMA.escuro;
  return (
    <AbsoluteFill style={{ background: tema.fundo }}>
      {escuro ? (
        <>
          <AbsoluteFill style={{ background: "linear-gradient(120deg, transparent 30%, rgba(255,255,255,0.035) 45%, transparent 52%, rgba(255,255,255,0.025) 62%, transparent 70%)" }} />
          <AbsoluteFill style={{ background: `radial-gradient(1300px 1700px at 50% 40%, transparent 50%, ${tema.canto})` }} />
        </>
      ) : (
        <AbsoluteFill style={{ backgroundImage: "radial-gradient(rgba(0,0,0,0.07) 1.6px, transparent 1.6px)", backgroundSize: "22px 22px" }} />
      )}
    </AbsoluteFill>
  );
};

// ───────────────────────────────────────────── 13 · FRASE VIVA
/**
 * A frase É a cena: cada palavra entra no seu quadro com desfoque (12 → 0 px), subindo 0,18 em, e nasce
 * CINZA (`apagado`) — só assenta na cor final ~6 quadros depois (o olho lê a palavra e depois o tom dela).
 * `serifa` = itálica display ~1,45× maior na cor de destaque (com brilho no escuro): UMA por frase.
 * `alerta` = vermelho. `|` quebra linha. Use `palavrasNoRitmo("Seu *texto* | _aqui_", inicio)`.
 */
export const FraseViva: React.FC<{
  palavras: PalavraFalada[];
  tema: Tema;
  tamanho: number;
  fonte?: string;
  serifa?: string;
  peso?: number;
  escalaSerifa?: number;
  durPalavra?: number;
  style?: React.CSSProperties;
}> = ({ palavras, tema, tamanho, fonte, serifa, peso = 600, escalaSerifa = 1.45, durPalavra = 6, style }) => {
  const frame = useCurrentFrame();
  const escuro = tema === TEMA.escuro;
  return (
    <div
      style={{
        fontFamily: fonte,
        fontSize: tamanho,
        fontWeight: peso,
        letterSpacing: "-0.02em",
        lineHeight: 1.12,
        color: tema.texto,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "baseline",
        columnGap: "0.24em",
        textAlign: "center",
        ...style,
      }}
    >
      {palavras.map((p, i) => {
        if (p.w === "\n") return <span key={i} style={{ flexBasis: "100%", height: 0 }} />;
        const q = clamp01((frame - p.f) / durPalavra);
        const e = CURVA.entra(q);
        const tom = clamp01((frame - p.f - 4) / 6); // cinza → cor
        const final = p.tom === "destaque" || p.tom === "serifa" || p.tom === "circulo" ? tema.destaque : p.tom === "alerta" ? tema.alerta : tema.texto;
        const ehSerifa = p.tom === "serifa";
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              opacity: frame < p.f ? 0 : Math.min(1, q * 2),
              transform: `translateY(${(1 - e) * 0.18}em)`,
              filter: q < 1 ? `blur(${((1 - e) * 12).toFixed(1)}px)` : escuro && final === tema.destaque ? `drop-shadow(0 0 ${tamanho * 0.18}px ${tema.brilho}55)` : undefined,
              color: tom >= 1 ? final : mixCor(tema.apagado, final, tom),
              fontFamily: ehSerifa ? serifa : undefined,
              fontStyle: ehSerifa ? "italic" : undefined,
              fontWeight: ehSerifa ? 700 : undefined,
              fontSize: ehSerifa ? `${escalaSerifa}em` : undefined,
              letterSpacing: ehSerifa ? "-0.01em" : undefined,
              position: "relative",
            }}
          >
            {p.w}
            {p.tom === "circulo" ? (
              <Circulo p={clamp01((frame - p.f - durPalavra) / 10)} largura={p.w.length * tamanho * 0.52} altura={tamanho * 1.05} cor={tema.destaque} espessura={Math.max(3, tamanho / 16)} />
            ) : null}
          </span>
        );
      })}
    </div>
  );
};

/** mistura duas cores #RRGGBB (para o cinza → cor da Frase viva). */
export const mixCor = (a: string, b: string, t: number) => {
  const h = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const [x, y] = [h(a), h(b)];
  return `rgb(${x.map((v, i) => Math.round(mix(v, y[i], clamp01(t)))).join(",")})`;
};

// ───────────────────────────────────────────── 14 · INVERSÃO (escuro ↔ claro)
/**
 * Troca de tema por desfoque: as duas cenas desfocam até ~30 px no meio (o quadro passa por um cinza
 * liso) enquanto a nova aparece. 10–14 quadros. Marca virada de assunto (problema no escuro, explicação
 * no claro), não toda troca de frase.
 */
export const Inversao: React.FC<{ p: number; de: React.ReactNode; para: React.ReactNode; desfoque?: number }> = ({ p, de, para, desfoque = 30 }) => {
  const q = CURVA.atravessa(clamp01(p));
  const b = Math.sin(Math.PI * clamp01(p)) * desfoque;
  const f = b > 0.3 ? `blur(${b.toFixed(1)}px)` : undefined;
  return (
    <AbsoluteFill>
      {q < 1 ? <AbsoluteFill style={{ filter: f, transform: `scale(${1 + 0.04 * q})` }}>{de}</AbsoluteFill> : null}
      {q > 0 ? <AbsoluteFill style={{ opacity: q, filter: f, transform: `scale(${1.04 - 0.04 * q})` }}>{para}</AbsoluteFill> : null}
    </AbsoluteFill>
  );
};

// ───────────────────────────────────────────── 15 · SUBLINHADO À MÃO
/** Traço de pincel sob a palavra-chave: curva leve, mais grosso no meio, desenhado da esquerda em ~9 quadros. */
export const Sublinhado: React.FC<{ p: number; largura: number; cor: string; espessura?: number; brilho?: boolean; style?: React.CSSProperties }> = ({
  p,
  largura,
  cor,
  espessura = 7,
  brilho = false,
  style,
}) => {
  const q = CURVA.entra(clamp01(p));
  const d = `M 4 ${espessura + 6} Q ${largura * 0.45} ${espessura * 0.2} ${largura - 4} ${espessura + 2}`;
  const L = largura * 1.08;
  return (
    <svg width={largura} height={espessura * 2 + 12} style={{ overflow: "visible", display: "block", ...style }}>
      <path
        d={d}
        fill="none"
        stroke={cor}
        strokeWidth={espessura}
        strokeLinecap="round"
        strokeDasharray={L}
        strokeDashoffset={L * (1 - q)}
        style={{ filter: brilho ? `drop-shadow(0 0 ${espessura}px ${cor})` : undefined }}
      />
    </svg>
  );
};

// ───────────────────────────────────────────── 16 · CONTADOR
/**
 * Número que conta de `de` até `para` com CURVA.entra (rápido no começo, assenta no valor): enquanto corre,
 * os dígitos têm rastro VERTICAL proporcional à velocidade (como um rolo). Assentou → `aoAssentar` (o
 * círculo, o brilho, o som de impacto). `formato` decide casas e sufixo ("90%", "R$ 1.250").
 */
export const Contador: React.FC<{
  p: number;
  de?: number;
  para: number;
  formato?: (v: number) => string;
  style?: React.CSSProperties;
}> = ({ p, de = 0, para, formato = (v) => String(Math.round(v)), style }) => {
  const id = useId("contador");
  const q = CURVA.entra(clamp01(p));
  const q2 = CURVA.entra(clamp01(p + 0.03));
  const vel = Math.abs(q2 - q) * 40; // 0 parado … ~1 no arranque
  const sy = Math.min(14, vel * 14);
  return (
    <div style={{ position: "relative", display: "inline-block", fontVariantNumeric: "tabular-nums", ...style }}>
      {sy > 0.3 ? (
        <svg width={0} height={0} style={{ position: "absolute" }}>
          <filter id={id} x="-10%" y="-60%" width="120%" height="220%">
            <feGaussianBlur stdDeviation={`0 ${sy.toFixed(1)}`} />
          </filter>
        </svg>
      ) : null}
      <span style={{ filter: sy > 0.3 ? `url(#${id})` : undefined, display: "inline-block" }}>{formato(mix(de, para, q))}</span>
    </div>
  );
};

// ───────────────────────────────────────────── 17 · ÓRBITA
/** Anéis finos que nascem do centro e se afastam, em volta de UM elemento (o produto, o nome). Loop de `periodo` quadros. */
export const Orbita: React.FC<{ cor: string; raio: number; aneis?: number; periodo?: number; entrada?: number; children?: React.ReactNode }> = ({
  cor,
  raio,
  aneis = 3,
  periodo = 60,
  entrada = 1,
  children,
}) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ position: "relative", width: raio * 2, height: raio * 2, display: "flex", alignItems: "center", justifyContent: "center" }}>
      {Array.from({ length: aneis }, (_, i) => {
        const t = ((frame / periodo + i / aneis) % 1 + 1) % 1;
        const r = raio * (0.45 + 0.55 * t) * CURVA.entra(clamp01(entrada));
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              width: r * 2,
              height: r * 2,
              borderRadius: "50%",
              border: `2.5px solid ${cor}`,
              opacity: (1 - t) * 0.9 * clamp01(entrada),
            }}
          />
        );
      })}
      {children}
    </div>
  );
};

// ───────────────────────────────────────────── 18 · BARRA QUE ESVAZIA
/**
 * Barra de consumo (cota, bateria, plano): `valor` 0..1 já animado por quem chama. Abaixo de 2% a barra
 * vira trilho vazio e o rótulo vai para o vermelho — junto entra a palavra de alerta. Desça em degraus
 * (88% → 71% → 0%) com CURVA.atravessa, não linear.
 */
export const BarraEsvazia: React.FC<{ valor: number; tema: Tema; largura: number; altura?: number; rotulo?: (v: number) => string; fonte?: string }> = ({
  valor,
  tema,
  largura,
  altura = 34,
  rotulo = (v) => `${Math.round(v * 100)}%`,
  fonte,
}) => {
  const vazia = valor < 0.02;
  return (
    <div style={{ width: largura, fontFamily: fonte }}>
      <div style={{ padding: 10, borderRadius: altura, border: "2px solid rgba(255,255,255,0.12)", background: "rgba(0,0,0,0.25)" }}>
        <div style={{ height: altura, borderRadius: altura, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
          <div style={{ width: `${clamp01(valor) * 100}%`, height: "100%", borderRadius: altura, background: tema.destaque, boxShadow: `0 0 ${altura}px ${tema.brilho}66` }} />
        </div>
      </div>
      <div style={{ marginTop: 14, textAlign: "center", fontSize: Math.max(22, altura * 0.8), fontWeight: 600, color: vazia ? tema.alerta : tema.apagado }}>{rotulo(valor)}</div>
    </div>
  );
};

// ───────────────────────────────────────────── 19 · COMPRIME
/**
 * O conteúdo é espremido até virar UMA linha: dois chevrons (∨ em cima, ∧ embaixo) fecham sobre a caixa,
 * que achata em altura (o conteúdo desfoca na vertical) e termina numa barra com o `resumo`. Mostra
 * "resumir", "comprimir", "economizar". `p` 0..1 em ~18 quadros, CURVA.atravessa.
 */
export const Comprime: React.FC<{
  p: number;
  largura: number;
  altura: number;
  alturaFinal?: number;
  cor: string;
  fundo: string;
  resumo?: React.ReactNode;
  children: React.ReactNode;
}> = ({ p, largura, altura, alturaFinal = 64, cor, fundo, resumo, children }) => {
  const q = CURVA.atravessa(clamp01(p));
  const h = mix(altura, alturaFinal, q);
  const ch = 60; // altura do chevron
  const gap = mix(90, 26, q); // distância do chevron até a borda da caixa
  const vel = Math.sin(Math.PI * clamp01(p));
  const H = altura + 2 * (ch + 90);
  const meio = H / 2;
  const chevron = (para: "baixo" | "cima", top: number) => (
    <svg width={ch * 2.3} height={ch} viewBox="0 0 110 54" style={{ position: "absolute", left: largura / 2 - ch * 1.15, top, opacity: clamp01(p * 6) }}>
      <path d={para === "baixo" ? "M10 8 L55 44 L100 8" : "M10 46 L55 10 L100 46"} fill="none" stroke={cor} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
  return (
    <div style={{ position: "relative", width: largura, height: H }}>
      {chevron("baixo", meio - h / 2 - gap - ch)}
      <div style={{ position: "absolute", left: 0, top: meio - h / 2, width: largura, height: h, borderRadius: mix(22, 6, q), background: fundo, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, right: 0, top: (h - altura) / 2, height: altura, transform: `scaleY(${h / altura})`, filter: vel > 0.1 ? `blur(${(vel * 6).toFixed(1)}px)` : undefined, opacity: 1 - clamp01((q - 0.55) / 0.3) }}>
          {children}
        </div>
        {resumo ? <AbsoluteFill style={{ display: "flex", alignItems: "center", justifyContent: "center", opacity: clamp01((q - 0.8) / 0.2) }}>{resumo}</AbsoluteFill> : null}
      </div>
      {chevron("cima", meio + h / 2 + gap)}
    </div>
  );
};

// ───────────────────────────────────────────── 20 · PÍLULA NUMERADA
/** "① nome": a bolinha do número entra com pop e a pílula escura se abre para a direita revelando o nome. */
export const PilulaNumerada: React.FC<{ p: number; n: number; texto: string; tema: Tema; tamanho?: number; fonte?: string }> = ({ p, n, texto, tema, tamanho = 30, fonte }) => {
  const bola = CURVA.passa(clamp01(p / 0.45));
  const abre = CURVA.entra(clamp01((p - 0.25) / 0.75));
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: tamanho * 0.45, padding: tamanho * 0.22, paddingRight: mix(tamanho * 0.22, tamanho * 0.85, abre), borderRadius: 999, background: tema.pilula, fontFamily: fonte, fontWeight: 700, fontSize: tamanho, color: "#fff", transform: `scale(${mix(0.6, 1, bola)})`, opacity: clamp01(p * 4) }}>
      <span style={{ width: tamanho * 1.35, height: tamanho * 1.35, borderRadius: "50%", background: TEMA.escuro.destaque, color: "#111", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: tamanho * 0.8, transform: `scale(${bola})` }}>{n}</span>
      <span style={{ display: "inline-block", maxWidth: `${abre * texto.length * 0.75}em`, overflow: "hidden", whiteSpace: "nowrap", filter: abre < 1 ? `blur(${((1 - abre) * 6).toFixed(1)}px)` : undefined }}>{texto}</span>
    </div>
  );
};

// ───────────────────────────────────────────── 21 · SÍLABAS
/**
 * A palavra quebrada em pedaços (sílabas, tokens, etapas): cada pedaço é uma pílula que entra com pop,
 * em sequência (`passo` quadros), alternando destaque claro e cinza para o olho contar os pedaços.
 */
export const Silabas: React.FC<{ pedacos: string[]; inicio: number; passo?: number; tamanho?: number; cores?: [string, string]; texto?: string; fonte?: string }> = ({
  pedacos,
  inicio,
  passo = 3,
  tamanho = 34,
  cores = ["#E6F7A8", "#E4E4E4"],
  texto = "#1A1A1A",
  fonte,
}) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: tamanho * 0.32, fontFamily: fonte, fontWeight: 600, fontSize: tamanho, color: texto }}>
      {pedacos.map((s, i) => {
        const k = CURVA.passa(clamp01((frame - inicio - i * passo) / 8));
        return (
          <span key={i} style={{ padding: `${tamanho * 0.28}px ${tamanho * 0.5}px`, borderRadius: 999, background: cores[i % 2], transform: `scale(${k})`, opacity: clamp01(k * 2), display: "inline-block" }}>
            {s}
          </span>
        );
      })}
    </div>
  );
};

// ───────────────────────────────────────────── 22 · VOA E GRUDA
/** Etiqueta que voa de fora (`de` px), girando, e gruda no lugar com um pequeno passe do ponto. */
export const Voa: React.FC<{ p: number; de: [number, number]; giro?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ p, de, giro = 14, children, style }) => {
  const q = CURVA.passa(clamp01(p));
  const v = Math.sin(Math.PI * clamp01(p));
  return (
    <div style={{ display: "inline-block", transform: `translate(${mix(de[0], 0, q)}px, ${mix(de[1], 0, q)}px) rotate(${mix(giro, -2, q)}deg) scale(${1 + v * 0.08})`, opacity: clamp01(p * 3), filter: v > 0.3 && p < 0.6 ? `blur(${(v * 3).toFixed(1)}px)` : undefined, ...style }}>
      {children}
    </div>
  );
};

// ───────────────────────────────────────────── 23 · DECODIFICA
/**
 * O nome/marca aparece embaralhado e cada letra assenta na ordem (da esquerda), trocando de símbolo a cada
 * 2 quadros até a sua vez. Assinatura do fim do vídeo, não frase de leitura. `p` 0..1 em ~20 quadros.
 */
export const Decodifica: React.FC<{ texto: string; p: number; semente?: string; cor?: string; corEmbaralhada?: string; style?: React.CSSProperties }> = ({
  texto,
  p,
  semente = "dec",
  cor,
  corEmbaralhada,
  style,
}) => {
  const frame = useCurrentFrame();
  const SIMB = "#%&*+=<>/\\_-~01";
  const f2 = Math.floor(frame / 2);
  return (
    <span style={{ whiteSpace: "pre", fontVariantLigatures: "none", ...style }}>
      {texto.split("").map((c, i) => {
        const vez = (i + 1) / texto.length;
        if (c === " ") return " ";
        if (p >= vez) return <span key={i} style={{ color: cor }}>{c}</span>;
        if (p < vez - 0.45) return <span key={i} style={{ opacity: 0 }}>{c}</span>;
        const s = SIMB[Math.floor(random(`${semente}-${i}-${f2}`) * SIMB.length)];
        return (
          <span key={i} style={{ color: corEmbaralhada ?? cor, opacity: 0.7, display: "inline-block", width: "0.6em", textAlign: "center" }}>
            {s}
          </span>
        );
      })}
    </span>
  );
};
