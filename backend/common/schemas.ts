// Piezas para describir cada ruta. De acá sale la página de Swagger.
// Los datos se describen pero no se rechazan por el tipo: cada ruta revisa y recorta lo que recibe,
// así el mensaje de error es siempre el nuestro y en el idioma de la persona.
import { z } from "@hono/zod-openapi";

const anything = (type: "string" | "number" | "boolean", description: string) =>
  z.any().optional().openapi({ type, description });
export const text = (description: string) => anything("string", description);
export const number = (description: string) => anything("number", description);
export const yesNo = (description: string) => anything("boolean", description);
export const list = (description: string) => z.any().optional().openapi({ type: "array", items: {}, description });

export const bookBody = z
  .any()
  .optional()
  .openapi({
    type: "object",
    description: "El libro",
    example: { key: "/works/OL45804W", title: "Rayuela", author: "Julio Cortázar", cover: "" },
  });

// El cuerpo de un pedido, en JSON.
export const json = <T extends z.ZodRawShape>(fields: T) => ({
  required: true,
  content: { "application/json": { schema: z.object(fields) } },
});
// Las rutas con un identificador en la dirección, como /lists/{id}.
export const withId = z.object({ id: z.string() });

// Qué contesta la ruta cuando sale bien. Los nombres, como Reading, están explicados en shared/types.ts.
export const ok = (returns: string, status: 200 | 201 = 200) => ({
  [status]: { description: "Devuelve " + returns },
  default: { description: "Si algo falla: { error: string }, con el mensaje para mostrar" },
});
