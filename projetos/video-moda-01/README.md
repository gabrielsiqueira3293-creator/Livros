# Vídeo de moda 01: "Kit 3 camisetas" (pausado)

Remotion, 1080×1920, 30 fps, 12 s, 120 BPM (15 quadros por batida). Três ganchos (A, B, C) com o mesmo corpo.

- `src/config.ts`: preço, peças, cores, ganchos e CTA. **Troque pelos dados do anúncio real.**
- `src/Achado.tsx`: cenas (arara com 3 camisetas balançando, push e whip pan entre as peças, preço que vira o botão do carrinho).
- `src/acabamento.tsx`: kit de acabamento de motion (cópia do Banco de Skills Siqueira).

Falta: fotos reais sem fundo em `public/produto/` (campo `foto` de cada peça), efeitos sonoros em `public/sfx/mix.wav`,
conferência de física e render.

```bash
npm install
npx remotion studio src/index.ts
```
