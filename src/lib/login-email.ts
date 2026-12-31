// Bukan APP_URL, karena Gmail tidak bisa mengambil gambar dari localhost
const SITE_URL = "https://magangjelas.web.id";

const font =
  "font-family:'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif";
const muted = `${font};color:#62574b;font-size:14px;line-height:20px`;

export function loginEmail(url: string) {
  const href = url.replaceAll("&", "&amp;");

  return {
    subject: "Masuk ke MagangJelas",
    text: `Buka tautan ini untuk masuk ke MagangJelas:\n\n${url}\n\nTautannya berlaku 15 menit dan hanya bisa dipakai sekali. Kalau kamu tidak memintanya, abaikan email ini.`,
    html: `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#f3eeea">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3eeea"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;text-align:left">
<tr><td style="padding-bottom:20px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right:10px"><img src="${SITE_URL}/apple-icon.png" alt="" width="32" height="32" style="display:block;border-radius:8px"></td>
<td style="${font};color:#2e2822;font-size:19px;font-weight:800;line-height:28px">MagangJelas</td>
</tr></table></td></tr>
<tr><td style="padding:32px;background:#ffffff;border:1px solid #ebe3d5;border-radius:12px">
<h1 style="${font};margin:0;color:#2e2822;font-size:24px;font-weight:800;line-height:32px">Masuk ke MagangJelas</h1>
<p style="${font};margin:8px 0 24px;color:#62574b;font-size:16px;line-height:24px">Tekan tombol ini untuk masuk. Berlaku 15 menit dan hanya bisa dipakai sekali.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="background:#2e2822;border-radius:10px"><a href="${href}" style="${font};display:block;padding:14px;color:#ffffff;font-size:16px;font-weight:700;line-height:24px;text-decoration:none">Masuk sekarang</a></td></tr></table>
<p style="${muted};margin:24px 0 0;padding-top:24px;border-top:1px solid #ebe3d5">Tombolnya tidak bisa ditekan? Buka tautan ini:<br><a href="${href}" style="color:#2e2822;text-decoration:underline;word-break:break-all">${href}</a></p>
</td></tr>
<tr><td style="${muted};padding-top:20px">Tidak meminta email ini? Abaikan saja, akunmu tetap aman.</td></tr>
<tr><td style="${muted};padding-top:20px"><a href="${SITE_URL}" style="color:#2e2822;font-weight:700;text-decoration:underline">magangjelas.web.id</a></td></tr>
</table>
</td></tr></table>
</body></html>`,
  };
}
