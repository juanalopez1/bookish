/// <reference types="vite/client" />
import "react";

declare global {
  // El número de versión, que vite.config.ts saca de package.json.
  const __APP_VERSION__: string;
}
// Deja usar variables de CSS, como --i, en style={{ … }}.
declare module "react" {
  interface CSSProperties {
    [variable: `--${string}`]: string | number;
  }
}
