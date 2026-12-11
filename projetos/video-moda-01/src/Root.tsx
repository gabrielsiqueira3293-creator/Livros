import React from "react";
import { Composition } from "remotion";
import { Achado } from "./Achado";
import { DURACAO, FPS, GANCHOS } from "./config";

export const Root: React.FC = () => (
  <>
    {Object.entries(GANCHOS).map(([k, g]) => (
      <Composition
        key={k}
        id={`Achado-${k}`}
        component={Achado}
        durationInFrames={DURACAO}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={{ gancho: g, som: "sfx/mix.wav" }}
      />
    ))}
  </>
);
