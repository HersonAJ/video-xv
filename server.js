const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const B2_KEY_ID = process.env.B2_KEY_ID;
const B2_APP_KEY = process.env.B2_APP_KEY;
const B2_BUCKET = process.env.B2_BUCKET || 'videoXV';
const B2_ENDPOINT = process.env.B2_ENDPOINT || 's3.us-west-000.backblazeb2.com';

if (!B2_KEY_ID || !B2_APP_KEY) {
  console.warn('Faltan B2_KEY_ID o B2_APP_KEY en variables de entorno');
}

// Servir archivos estáticos del frontend
app.use(express.static(__dirname));

// Proxy de fotos: /fotos/xxx.jpg -> B2 privado
app.get('/fotos/:name', async (req, res) => {
  try {
    const name = req.params.name;
    const url = `https://${B2_ENDPOINT}/file/${B2_BUCKET}/fotos/${encodeURIComponent(name)}`;

    const auth = Buffer.from(`${B2_KEY_ID}:${B2_APP_KEY}`).toString('base64');

    const upstream = await fetch(url, {
      headers: {
        Authorization: `Basic ${auth}`,
      },
    });

    if (!upstream.ok) {
      return res.status(upstream.status).send('No se pudo obtener la foto');
    }

    res.set('Content-Type', upstream.headers.get('content-type') || 'image/jpeg');
    res.set('Cache-Control', 'public, max-age=86400');

    const arrayBuffer = await upstream.arrayBuffer();
    res.send(Buffer.from(arrayBuffer));
  } catch (err) {
    console.error(err);
    res.status(500).send('Error interno');
  }
});

app.listen(PORT, () => {
  console.log(`Servidor escuchando en puerto ${PORT}`);
});