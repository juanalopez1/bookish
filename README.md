# Bookish

Primera versión ejecutable de Bookish, un diario lector social.

## Requisitos

- Node.js 20.19 o posterior
- Conexión a internet para buscar títulos y portadas en Open Library

## Ejecutar

Desde esta carpeta, la primera vez y cada vez que cambien las dependencias:

```sh
npm install
```

Y para prender la app:

```sh
npm start
```

Después abrí <http://localhost:4173>. Los cambios en el front se ven al guardar el archivo. Si cambiás algo del backend, cortá con Ctrl+C y volvé a correr `npm start`.

El servidor crea `data/bookish.json` la primera vez. Ese archivo guarda cuentas, lecturas, perfiles, relaciones, likes, comentarios y listas. Está excluido de Git, igual que las fotos de `data/fotos/`.

## Cómo está ordenado

```
frontend/            lo que se ve: React y CSS
  index.html         la página donde se monta la app
  sw.js              deja abrir la app sin conexión y avisa cuando hay versión nueva
  public/            íconos y manifest
  src/pages/         una pantalla por archivo (inicio, diario, biblioteca, perfil…)
  src/dialogs/       las ventanas que se abren encima (ficha del libro, registrar lectura…)
  src/components/    piezas que se repiten (tarjeta, tapa, estrellas, avatar…)
  src/layout/        lo que está siempre: menú, buscador, columna derecha
  src/state/         los datos que comparten las pantallas
  src/lib/           funciones sueltas: pedidos al backend, fechas, Open Library
  src/i18n/          los textos en inglés
  src/styles/        global.css para toda la app y un archivo por pantalla
backend/             lo que responde a cada pedido: Hono
  api.ts             junta todas las rutas
  accounts.ts …      un archivo por tema: cuentas, perfiles, fotos, feed, lecturas, listas
  common/            lo que usan varios temas
  cloudflare/        el arranque en la app publicada
  local/             el arranque en tu computadora (npm start) y la página de Swagger
db/                  cómo se guardan los datos: en Cloudflare (D1) y en tu computadora (data/)
shared/              los tipos que usan el front y el back
test/                las pruebas
```

El código está en inglés, los comentarios en español, y los commits en inglés con prefijo, como `feat: add profile banner`.

## Comandos

- `npm start`: prende la app en tu computadora.
- `npm test`: revisa los tipos y corre las pruebas.
- `npm run build`: arma el front en `dist/`. Cloudflare lo hace solo al publicar.
- `npm run bump`: sube el número de versión en `package.json`. Hacelo antes de publicar, para que a la gente le aparezca el aviso "Actualizar".
- `npm run format`: acomoda el formato del código.

## API

Con `npm start` prendido, en <http://localhost:4173/swagger> están todas las rutas, con lo que recibe y devuelve cada una, y se pueden probar ahí. Esa página existe solo en tu computadora, no en la app publicada.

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
- Buscar perfiles, seguir y dejar de seguir. Cada perfil es una página con su enlace (`#perfil-<usuario>`).
- Feed de lecturas, likes y comentarios.
- Diario con reseña, valoración de media a cinco estrellas, corazón para los libros que más te gustaron, fechas, formato y procedencia.
- Borrador de la reseña: se empieza mientras leés, se guarda solo y lo ve solo quien lo escribe hasta que lo publica.
- Tiempo de lectura al terminar un libro, y libros abandonados con página y motivo.
- Estantería, libros sin leer y wishlist, con edición, estado físico y ubicación.
- Listas con nombre y descripción.
- Búsqueda de libros y portadas en Open Library.

## Correos de la cuenta

Hacen falta dos valores, que en Cloudflare se cargan como **Secret** en el Worker, en Settings → Variables and Secrets. No van en el repositorio.

- `MAIL_FROM`: el remitente, por ejemplo `Bookish <hola@ejemplo.com>`.
- La clave de uno de estos servicios:
  - `BREVO_API_KEY`: [Brevo](https://www.brevo.com) le escribe a cualquiera sin dominio propio. `MAIL_FROM` tiene que ser un remitente verificado ahí. Si es de Gmail, Brevo [lo cambia por una dirección suya](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders). Hay que [desactivar el bloqueo de IP para la API](https://help.brevo.com/hc/en-us/articles/5740111683858), porque se puede activar solo y las IP de Cloudflare cambian.
  - `RESEND_API_KEY`: [Resend](https://resend.com) necesita un dominio propio verificado.

Mientras falten, la app anda igual y no le pide a nadie que confirme el correo ni muestra "¿Olvidaste tu contraseña?". Si un correo no sale, el motivo queda en los logs del Worker.

En la computadora, sin esos valores, `npm start` muestra cada correo en la consola con su enlace. Si la dirección no es `http://localhost:4173`, se indica con `APP_URL`.

## Idiomas

En el código los textos se escriben en español, como `tr("Mi biblioteca")`. El inglés está en `frontend/src/i18n/en.ts`, con el texto en español como clave. `npm test` avisa si falta alguno.

Las sinopsis de Open Library se traducen con [Workers AI](https://developers.cloudflare.com/workers-ai/) y cada traducción queda guardada en D1. El cupo gratis es diario: si se termina, se muestra la original hasta el día siguiente. Con `npm start` no se traducen, porque eso solo corre en Cloudflare.

Bookish es una primera versión: las lecturas, listas y perfiles son públicos para las cuentas de esta instancia; todavía no hay controles de privacidad por elemento ni edición/borrado de reseñas.

## Fotos de perfil y banner

Se guardan en R2 y las revisa un modelo de Workers AI antes de publicarlas; si el filtro falla, la foto no se publica. El bucket de R2 se llama `bookish-fotos` y está conectado en `wrangler.jsonc` (`r2_buckets`). Tiene que existir en Cloudflare antes de publicar: si no, falla la publicación.

`ADMIN_USERNAMES`, en el mismo archivo, dice qué usuarios ven las fotos reportadas y pueden sacarlas.

Para probarlas en tu computadora, sin filtro: `FOTOS_SIN_FILTRO=1 ADMIN_USERNAMES=tu_usuario npm start`.
