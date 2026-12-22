// Si la persona pide menos movimiento, todo queda quieto.
export const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
