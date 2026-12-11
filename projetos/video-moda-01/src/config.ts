// Tudo o que muda de um achado para outro fica aqui. Copie os dados DO ANÚNCIO real do TikTok Shop.
export type Peca = {
  nome: string; // cor ou nome curto que aparece grande na tela
  foto?: string; // arquivo em public/produto/ (PNG sem fundo, peça pendurada). Sem foto: desenho de prévia.
  cor: { base: string; luz: string; sombra: string; linha: string };
};

export type Gancho = { linha1: string; linha2: string };

export const ACHADO = {
  // preço do kit exatamente como está no anúncio (o gancho "menos de R$60" só vale se for verdade)
  preco: "59,90",
  qtd: 3,
  rotuloKit: "KIT COM 3",
  pecas: [
    { nome: "PRETA", cor: { base: "#1F1F23", luz: "#3A3A41", sombra: "#0D0D0F", linha: "#2C2C31" } },
    { nome: "BRANCA", cor: { base: "#ECEAE4", luz: "#FFFFFF", sombra: "#C4C0B8", linha: "#D3CFC7" } },
    { nome: "CINZA", cor: { base: "#8B8D92", luz: "#A9ABB0", sombra: "#66686D", linha: "#7A7C81" } },
  ] as Peca[],
  cta: "TÁ NO CARRINHO LARANJA",
};

// 3 ganchos com o MESMO corpo: o teste A/B mede só os 2 primeiros segundos
export const GANCHOS: Record<string, Gancho> = {
  A: { linha1: "KIT 3 CAMISETAS", linha2: "por menos de R$60" },
  B: { linha1: "PRETA, BRANCA E CINZA", linha2: "num kit só" },
  C: { linha1: "PARA DE COMPRAR", linha2: "camiseta uma por uma" },
};

export const COR = {
  fundo: "#141218",
  parede: "#1B1820",
  laranja: "#FF6A13",
  laranjaTexto: "#160A03",
  texto: "#F6F4EF",
  apagado: "#8F8A96",
  metal: "#B9B6BE",
};

// 30 fps, 120 BPM → 15 quadros por batida. 360 quadros = 12 s.
export const FPS = 30;
export const BATIDA = 15;
export const DURACAO = 360;
