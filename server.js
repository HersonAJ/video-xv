const express = require('express');
const path = require('path');
const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const app = express();
const PORT = process.env.PORT || 3000;

const B2_KEY_ID = process.env.B2_KEY_ID;
const B2_APP_KEY = process.env.B2_APP_KEY;
const B2_BUCKET = process.env.B2_BUCKET || 'videoXV';
const B2_REGION = process.env.B2_REGION || 'us-east-005';
const B2_ENDPOINT = process.env.B2_ENDPOINT || 'https://s3.us-east-005.backblazeb2.com';

const s3 = new S3Client({
  region: B2_REGION,
  endpoint: B2_ENDPOINT,
  credentials: {
    accessKeyId: B2_KEY_ID,
    secretAccessKey: B2_APP_KEY,
  },
  forcePathStyle: true,
});

app.use(express.static(__dirname));

app.get('/fotos/:name', async (req, res) => {
  try {
    const name = req.params.name;

    const command = new GetObjectCommand({
      Bucket: B2_BUCKET,
      Key: name,
    });

    const signedUrl = await getSignedUrl(s3, command, { expiresIn: 300 });

    const upstream = await fetch(signedUrl);

    if (!upstream.ok) {
      console.error(`B2 respondió ${upstream.status} para ${name}`);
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