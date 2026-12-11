
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const express = require('express');
const cors = require('cors');
const multer = require('multer');
require('dotenv').config();

const app = express();

// Allow any local Vite dev server port (5173, 5174, ...) on localhost.
const localOriginPattern = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;

app.use(cors({
    origin: function (origin, callback) {
        if (!origin || localOriginPattern.test(origin)) {
            return callback(null, true);
        }

        return callback(new Error('Not allowed by CORS'));
    }
}));

app.use(express.json());

const pinataJwt = process.env.PINATA_JWT;
const hasPinata = Boolean(
    pinataJwt && pinataJwt.trim() !== '' && pinataJwt.trim() !== 'your_pinata_jwt_here'
);

// When no Pinata JWT is configured the backend falls back to local disk
// storage so the full app can run offline on a fresh Linux machine.
// Local content IDs are prefixed with "local-" and served from /api/file/:id.
const STORAGE_MODE = hasPinata ? 'pinata' : 'local';
const LOCAL_STORAGE_DIR = path.join(__dirname, 'storage');
const LOCAL_CID_PATTERN = /^local-[a-f0-9]{64}$/;

if (STORAGE_MODE === 'local') {
    fs.mkdirSync(LOCAL_STORAGE_DIR, { recursive: true });
    console.log('PINATA_JWT not set: using local disk storage (backend/storage/).');
    console.log('Uploads stay on this machine and are served from /api/file/<cid>.');
} else {
    console.log('PINATA_JWT detected: uploading content to Pinata.');
}

function writeLocalContent(buffer, mimetype) {
    const hash = crypto.createHash('sha256').update(buffer).digest('hex');
    const cid = `local-${hash}`;
    const filePath = path.join(LOCAL_STORAGE_DIR, cid);

    if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, buffer);
        fs.writeFileSync(
            `${filePath}.meta.json`,
            JSON.stringify({ mimetype: mimetype || 'application/octet-stream' })
        );
    }

    return cid;
}

function readLocalMeta(filePath) {
    try {
        return JSON.parse(fs.readFileSync(`${filePath}.meta.json`, 'utf8'));
    } catch (error) {
        return {};
    }
}

async function storeBuffer(buffer, mimetype) {
    if (STORAGE_MODE === 'local') {
        return writeLocalContent(buffer, mimetype);
    }

    const formData = new FormData();
    const fileBlob = new Blob([buffer], { type: mimetype });
    formData.append('file', fileBlob, 'upload');

    const pinataResponse = await fetch(
        'https://api.pinata.cloud/pinning/pinFileToIPFS',
        {
            method: 'POST',
            headers: { Authorization: `Bearer ${pinataJwt}` },
            body: formData
        }
    );

    const result = await pinataResponse.json();

    if (!pinataResponse.ok) {
        console.error('Pinata upload error:', result);
        throw new Error('Pinata file upload failed');
    }

    if (!result.IpfsHash || typeof result.IpfsHash !== 'string') {
        throw new Error('Pinata did not return an IPFS CID');
    }

    return result.IpfsHash;
}

async function storeJson(metadata) {
    if (STORAGE_MODE === 'local') {
        return writeLocalContent(
            Buffer.from(JSON.stringify(metadata)),
            'application/json'
        );
    }

    const pinataResponse = await fetch(
        'https://api.pinata.cloud/pinning/pinJSONToIPFS',
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${pinataJwt}`
            },
            body: JSON.stringify({ pinataContent: metadata })
        }
    );

    const result = await pinataResponse.json();

    if (!pinataResponse.ok) {
        console.error('Pinata JSON upload error:', result);
        throw new Error('Pinata JSON upload failed');
    }

    if (!result.IpfsHash || typeof result.IpfsHash !== 'string') {
        throw new Error('Pinata did not return an IPFS CID');
    }

    return result.IpfsHash;
}

const storage = multer.memoryStorage();

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 10 * 1024 * 1024
    },
    fileFilter: function (req, file, callback) {
        const allowedTypes = [
            'image/jpeg',
            'image/png',
            'image/webp',
            'application/pdf'
        ];

        if (allowedTypes.includes(file.mimetype)) {
            callback(null, true);
        } else {
            callback(new Error('Only JPG, PNG, WEBP and PDF files are allowed.'));
        }
    }
});

app.get('/api/health', async function (req, res) {
    if (STORAGE_MODE === 'local') {
        return res.json({
            success: true,
            message: 'CampusRent backend is running (local storage)',
            storage: 'local',
            pinataAuthenticated: false
        });
    }

    try {
        const pinataResponse = await fetch(
            'https://api.pinata.cloud/data/testAuthentication',
            {
                method: 'GET',
                headers: {
                    Authorization: `Bearer ${pinataJwt}`
                }
            }
        );

        if (!pinataResponse.ok) {
            return res.status(502).json({
                success: false,
                storage: 'pinata',
                pinataAuthenticated: false,
                message: 'Pinata authentication failed. Check PINATA_JWT.'
            });
        }

        res.json({
            success: true,
            message: 'CampusRent backend is running',
            storage: 'pinata',
            pinataAuthenticated: true
        });
    } catch (error) {
        console.error('Pinata health check error:', error.message);

        res.status(502).json({
            success: false,
            storage: 'pinata',
            pinataAuthenticated: false,
            message: 'Pinata authentication failed. Check PINATA_JWT.'
        });
    }
});

// Serve locally stored uploads. Only accepts IDs created by writeLocalContent.
app.get('/api/file/:cid', function (req, res) {
    const { cid } = req.params;

    if (!LOCAL_CID_PATTERN.test(cid)) {
        return res.status(404).json({ success: false, message: 'File not found' });
    }

    const filePath = path.join(LOCAL_STORAGE_DIR, cid);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ success: false, message: 'File not found' });
    }

    const meta = readLocalMeta(filePath);
    res.setHeader('Content-Type', meta.mimetype || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    fs.createReadStream(filePath).pipe(res);
});

app.post('/api/upload-json', async function (req, res) {
    try {
        const metadata = req.body;

        if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid metadata'
            });
        }

        const cid = await storeJson(metadata);

        res.json({ success: true, cid });
    } catch (error) {
        console.error('JSON upload error:', error);

        res.status(502).json({
            success: false,
            message: error.message || 'JSON upload failed'
        });
    }
});

app.post('/api/upload', upload.single('file'), async function (req, res) {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No file was provided'
            });
        }

        const cid = await storeBuffer(req.file.buffer, req.file.mimetype);

        res.json({ success: true, cid });
    } catch (error) {
        console.error('Upload error:', error);

        res.status(502).json({
            success: false,
            message: error.message || 'File upload failed'
        });
    }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, function () {
    console.log(`Backend server running on http://localhost:${PORT}`);
    console.log(`Storage mode: ${STORAGE_MODE}`);
});
