const express = require('express');
const path = require('path');
const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const app = express();
const PORT = process.env.PORT || 3000;

// --- CAMBIO 1: Variables de R2, ya no de B2 ---
const R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const R2_BUCKET = process.env.R2_BUCKET || 'quince'; // <-- pon aquí el nombre real de tu bucket en R2
const R2_ENDPOINT = process.env.R2_ENDPOINT || 'https://96144d04065de6184053cb50073d5279.r2.cloudflarestorage.com';

// --- CAMBIO 2: Región auto y endpoint de R2 ---
const s3 = new S3Client({
  region: 'auto',
  endpoint: R2_ENDPOINT,
  credentials: {
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
  },
  forcePathStyle: true,
});

app.use(express.static(__dirname));

app.get('/fotos/:name', async (req, res) => {
  try {
    const name = req.params.name;

    const command = new GetObjectCommand({
      Bucket: R2_BUCKET,
      Key: name,
    });

    const signedUrl = await getSignedUrl(s3, command, { expiresIn: 300 });

    const upstream = await fetch(signedUrl);

    if (!upstream.ok) {
      console.error(`R2 respondió ${upstream.status} para ${name}`);
      return res.status(upstream.status).send('No se pudo obtener la foto');
    }

    res.set('Content-Type', upstream.headers.get('content-type') || 'image/jpeg');
    // --- CAMBIO 3: Caché largo para no gastar de más ---
    res.set('Cache-Control', 'public, max-age=31536000, immutable');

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