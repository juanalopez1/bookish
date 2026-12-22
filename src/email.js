'use strict';
// Correos de Bookish: el diseño y el envío con Resend (https://resend.com/docs/api-reference/emails/send-email).
// Los correos se arman con tablas y estilos en línea porque Gmail y Outlook no entienden CSS moderno.
const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const SERIF = "'Playfair Display',Georgia,'Times New Roman',serif";
const SANS = "'DM Sans',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";

// Los lomos de la pantalla de inicio de sesión: [ancho, alto, color].
const SPINES = [[30, 92, '#566d59'], [20, 70, '#a9bba9'], [34, 108, '#3f5645'], [24, 80, '#738b76'], [22, 96, '#d6ab62'], [32, 86, '#4a6350'], [22, 66, '#8aa38c'], [28, 102, '#2f4034']];
const shelf = () => `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto"><tr>${SPINES.map(([w, h, c]) => `<td valign="bottom" style="padding:0 3px;vertical-align:bottom"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="${w}" height="${h}" bgcolor="${c}" style="width:${w}px;height:${h}px;background-color:${c};border-radius:3px 3px 0 0;font-size:0;line-height:0">&nbsp;</td></tr></table></td>`).join('')}</tr><tr><td colspan="${SPINES.length}" height="6" bgcolor="#566d59" style="height:6px;background-color:#566d59;font-size:0;line-height:0">&nbsp;</td></tr></table>`;

// Diseño común. De m, solo name, username y link vienen de afuera; el resto son textos fijos de este archivo.
function layout(m) {
  const l = escHtml(m.link);
  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${m.subject}</title></head>
<body style="margin:0;padding:0;background-color:#f8f9f5">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f8f9f5">${m.preview}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f8f9f5" style="background-color:#f8f9f5"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td align="center" style="padding:0 0 22px;font:700 26px ${SERIF};color:#2b312b">bookish</td></tr>
<tr><td bgcolor="#fdfefb" style="background-color:#fdfefb;border:1px solid #e3e8de;border-radius:18px;overflow:hidden">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td align="center" bgcolor="#e6ece3" style="background-color:#e6ece3;padding:34px 20px 0;border-radius:17px 17px 0 0">${shelf()}</td></tr>
<tr><td style="padding:34px 34px 8px;font:600 28px/1.25 ${SERIF};color:#2b312b">Hola, ${escHtml(m.name)}.<br>${m.title}</td></tr>
<tr><td style="padding:8px 34px 26px;font:400 16px/1.6 ${SANS};color:#4c564b">${m.before} <strong style="color:#2b312b">@${escHtml(m.username)}</strong>${m.after}</td></tr>
<tr><td style="padding:0 34px 26px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#566d59" style="background-color:#566d59;border-radius:10px"><a href="${l}" style="display:inline-block;padding:15px 28px;font:700 16px ${SANS};color:#ffffff;text-decoration:none;border-radius:10px">${m.button}</a></td></tr></table></td></tr>
<tr><td style="padding:0 34px 30px;font:400 14px/1.6 ${SANS};color:#5c675a">El enlace dura ${m.lasts}. Si el botón no anda, copiá esta dirección en tu navegador:<br><a href="${l}" style="color:#566d59;word-break:break-all">${l}</a></td></tr>
</table></td></tr>
<tr><td align="center" style="padding:22px 24px 0;font:400 13px/1.6 ${SANS};color:#5c675a">${m.footer}</td></tr>
</table></td></tr></table></body></html>`;
  const text = `Hola, ${m.name}.\n\n${m.before} @${m.username}${m.after}\n\n${m.button}: ${m.link}\n\nEl enlace dura ${m.lasts}. ${m.footer}\n`;
  return { subject: m.subject, html, text };
}
const verificationEmail = ({ name, username, link, hours }) => layout({
  name: name || username, username, link, lasts: `${hours} horas`,
  subject: 'Confirmá tu correo en Bookish', preview: 'Un toque y tu cuenta de Bookish queda confirmada.', title: 'Falta una sola página.',
  before: 'Confirmá que este correo es tuyo y tu cuenta', after: ' queda lista.', button: 'Confirmar mi correo',
  footer: '¿No creaste una cuenta en Bookish? Ignorá este correo y no pasa nada.',
});
const resetEmail = ({ name, username, link }) => layout({
  name: name || username, username, link, lasts: '1 hora',
  subject: 'Elegí una contraseña nueva en Bookish', preview: 'Con este enlace volvés a entrar a tu cuenta.', title: 'Volvé a tus libros.',
  before: 'Elegí una contraseña nueva para tu cuenta', after: '. Al guardarla, se cierra la sesión en todos tus dispositivos.', button: 'Elegir contraseña nueva',
  footer: '¿No lo pediste? Ignorá este correo: tu contraseña sigue siendo la misma.',
});

// Devuelve la función que manda correos, o null si falta configurar RESEND_API_KEY o MAIL_FROM.
// La función responde true si Resend aceptó el correo.
function makeMailer({ apiKey, from }) {
  if (!apiKey || !from) return null;
  return async ({ to, subject, html, text }) => {
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'User-Agent': 'bookish' },
        body: JSON.stringify({ from, to: [to], subject, html, text }),
        signal: AbortSignal.timeout(8000),
      });
      if (!r.ok) console.error('Resend rechazó el correo:', r.status, (await r.text()).slice(0, 300));
      return r.ok;
    } catch (e) {
      console.error('No se pudo mandar el correo:', e.message);
      return false;
    }
  };
}
module.exports = { verificationEmail, resetEmail, makeMailer };
