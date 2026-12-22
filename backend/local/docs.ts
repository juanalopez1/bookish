// La página de Swagger: muestra todas las rutas del backend y deja probarlas. Solo existe en tu compu.
import { swaggerUI } from "@hono/swagger-ui";
import { Hono } from "hono";
import { api } from "../api.ts";

export const docs = new Hono();
docs.get("/swagger", swaggerUI({ url: "/swagger/openapi.json", title: "Bookish · Swagger" }));
docs.get("/swagger/openapi.json", (c) =>
  c.json(
    api.getOpenAPIDocument({
      openapi: "3.0.0",
      info: {
        title: "Bookish",
        version: "1",
        description:
          "Las rutas del backend. Para probar las que piden sesión, entrá antes a Bookish en este mismo navegador o usá /api/login.",
      },
    }),
  ),
);
