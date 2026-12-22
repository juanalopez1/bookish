# Bookish

Primera versión ejecutable de Bookish, un diario lector social.

## Requisitos

- Node.js 20 o posterior
- Conexión a internet para buscar títulos y portadas en Open Library

## Ejecutar

Desde esta carpeta:

```sh
npm start
```

Después abrí <http://localhost:4173>. El servidor crea `data/bookish.json` la primera vez. Ese archivo guarda cuentas, lecturas, perfiles, relaciones, likes, comentarios y listas. Está excluido de Git.

Las cuentas se comparten entre quienes usan la misma instancia del servidor. Para que amistades puedan entrar desde internet, Bookish necesita publicarse en un hosting con almacenamiento persistente. La sesión se mantiene mientras corre el servidor; al reiniciarlo, cada persona debe iniciar sesión otra vez.

## Incluye

- Registro, inicio y cierre de sesión; contraseñas con hash scrypt.
- Configuración de la cuenta: cambiar la contraseña, y cambiar y confirmar el correo.
- "Olvidé mi contraseña", con un enlace por correo que dura 1 hora.
- Modo claro, nocturno o según el dispositivo, y la app en español o inglés.
- Sinopsis traducidas al idioma elegido.
- Perfil público con nombre y bio editables.
- Hasta 4 libros favoritos destacados en el perfil.
- Foto de perfil y banner, con filtro automático, reportes y una pantalla para sacar fotos.
- Buscar perfiles, seguir y dejar de seguir.
- Feed de lecturas, likes y comentarios.
- Diario con reseña, valoración de media a cinco estrellas, corazón para los libros que más te gustaron, fechas, formato y procedencia.
- Tiempo de lectura al terminar un libro, y libros abandonados con página y motivo.
- Estantería, libros sin leer y wishlist, con edición, estado físico y ubicación.
- Listas con nombre y descripción.
- Búsqueda de libros y portadas en Open Library.

## Correos de la cuenta

Los correos salen por [Resend](https://resend.com). Hacen falta dos valores:

- `RESEND_API_KEY`: la clave de la API de Resend.
- `MAIL_FROM`: el remitente, por ejemplo `Bookish <hola@tudominio.com>`. El dominio tiene que estar verificado en Resend; con `onboarding@resend.dev` solo se le puede escribir al correo de la propia cuenta de Resend.

En Cloudflare se cargan los dos como **Secret** en el Worker, en Settings → Variables and Secrets. No van en el repositorio. Mientras falten, la app anda igual y no le pide a nadie que confirme el correo ni muestra "¿Olvidaste tu contraseña?".

En la computadora, sin esos valores, `npm start` muestra cada correo en la consola con su enlace. Si la dirección no es `http://localhost:4173`, se indica con `APP_URL`.

## Idiomas

En `public/app.js` los textos se escriben en español, como `tr("Mi biblioteca")`. El inglés está en `public/en.js`, con el texto en español como clave. `npm test` avisa si falta alguno.

Las sinopsis de Open Library se traducen con [Workers AI](https://developers.cloudflare.com/workers-ai/) y cada traducción queda guardada en D1. El cupo gratis es diario: si se termina, se muestra la original hasta el día siguiente. Con `npm start` no se traducen, porque eso solo corre en Cloudflare.

Bookish es una primera versión: las lecturas, listas y perfiles son públicos para las cuentas de esta instancia; todavía no hay controles de privacidad por elemento ni edición/borrado de reseñas.

## Fotos de perfil y banner

Se guardan en R2 y las revisa un modelo de Workers AI antes de publicarlas; si el filtro falla, la foto no se publica. Para prenderlas, creá en Cloudflare un bucket de R2 llamado `bookish-fotos` y después sacá las barras de `r2_buckets` en `wrangler.jsonc`. Hacelo en ese orden: si el bucket no existe, falla la publicación.

`ADMIN_USERNAMES`, en el mismo archivo, dice qué usuarios ven las fotos reportadas y pueden sacarlas.

Para probarlas en tu computadora, sin filtro: `FOTOS_SIN_FILTRO=1 ADMIN_USERNAMES=tu_usuario npm start`.
