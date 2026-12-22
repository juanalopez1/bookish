// Lo que se guarda en este navegador. Si el navegador no deja guardar, la app sigue andando igual.
function safely<T>(action: () => T, fallback: T): T {
  try {
    return action();
  } catch {
    return fallback;
  }
}
export const readLocal = (name: string) => safely(() => localStorage.getItem("bookish." + name), null);
export const saveLocal = (name: string, value: string) =>
  safely(() => localStorage.setItem("bookish." + name, value), undefined);
export const readSession = (name: string) => safely(() => sessionStorage.getItem("bookish." + name), null);
export const saveSession = (name: string, value: string) =>
  safely(() => sessionStorage.setItem("bookish." + name, value), undefined);

// Una preferencia con opciones fijas: si lo guardado no es una de ellas, vale la primera.
export function readPref<T extends string>(name: string, options: T[]): T {
  const value = readLocal(name) as T;
  return options.includes(value) ? value : options[0];
}
export const savePref = saveLocal;
