'use strict';
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const multer = require('multer');
const sharp = require('sharp');
const { randomUUID } = require('crypto');

const CONFIGURED = !!(
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    process.env.AWS_S3_BUCKET
);

let s3 = null;
if (CONFIGURED) {
    const opts = {
        region: process.env.AWS_REGION || 'us-east-1',
        credentials: {
            accessKeyId:     process.env.AWS_ACCESS_KEY_ID,
            secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        },
    };
    if (process.env.AWS_S3_ENDPOINT) {
        opts.endpoint = process.env.AWS_S3_ENDPOINT;
        opts.forcePathStyle = true;
    }
    s3 = new S3Client(opts);
}

const BUCKET  = process.env.AWS_S3_BUCKET || '';
const CDN_URL = (process.env.CDN_URL || '').replace(/\/$/, '');

const IMG_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const ALL_MIME = new Set([...IMG_MIME, 'application/pdf']);

const imgFilter = (req, file, cb) =>
    IMG_MIME.has(file.mimetype)
        ? cb(null, true)
        : cb(new Error('Tipo de arquivo não permitido. Use JPEG, PNG, WebP ou GIF.'));

const docFilter = (req, file, cb) =>
    ALL_MIME.has(file.mimetype)
        ? cb(null, true)
        : cb(new Error('Tipo de arquivo não permitido. Use JPEG, PNG, WebP, GIF ou PDF.'));

const upload    = multer({ storage: multer.memoryStorage(), fileFilter: imgFilter, limits: { fileSize: 10 * 1024 * 1024 } });
const uploadDoc = multer({ storage: multer.memoryStorage(), fileFilter: docFilter, limits: { fileSize: 10 * 1024 * 1024 } });

// Image resize presets (all output as WebP)
const PRESETS = {
    avatar:  { width: 400,  height: 400,  fit: 'cover',  quality: 85 },
    banner:  { width: 1400, height: 500,  fit: 'cover',  quality: 82 },
    passeio: { width: 1400, height: 940,  fit: 'inside', quality: 85 },
    gallery: { width: 1200, height: 800,  fit: 'inside', quality: 80 },
    blog:    { width: 1200, height: 630,  fit: 'inside', quality: 83 },
    doc:     null, // no resize for PDFs / verification docs
};

async function uploadFile(file, folder, preset = 'passeio') {
    if (!file) throw Object.assign(new Error('Nenhum arquivo recebido.'), { status: 400 });

    let buffer;
    let contentType;
    let ext;

    const p = PRESETS[preset];
    if (!p) {
        buffer      = file.buffer;
        contentType = file.mimetype;
        const dot   = file.originalname.lastIndexOf('.');
        ext = dot >= 0 ? file.originalname.slice(dot).toLowerCase() : '';
    } else {
        buffer      = await sharp(file.buffer)
            .resize(p.width, p.height, { fit: p.fit, withoutEnlargement: true })
            .webp({ quality: p.quality })
            .toBuffer();
        contentType = 'image/webp';
        ext         = '.webp';
    }

    const key = `${folder}/${randomUUID()}${ext}`;

    if (!CONFIGURED) {
        console.warn('[upload] S3 não configurado — modo local:', key);
        return `/uploads/${key}`;
    }

    await s3.send(new PutObjectCommand({
        Bucket:       BUCKET,
        Key:          key,
        Body:         buffer,
        ContentType:  contentType,
        CacheControl: 'public, max-age=31536000, immutable',
    }));

    return CDN_URL ? `${CDN_URL}/${key}` : `https://${BUCKET}.s3.amazonaws.com/${key}`;
}

async function deleteFile(url) {
    if (!CONFIGURED || !url) return;
    const prefix = CDN_URL || `https://${BUCKET}.s3.amazonaws.com`;
    if (!url.startsWith(prefix)) return;
    const key = url.slice(prefix.length).replace(/^\//, '');
    try {
        await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
    } catch (err) {
        console.error('[upload] deleteFile:', err.message);
    }
}

module.exports = { upload, uploadDoc, uploadFile, deleteFile };
