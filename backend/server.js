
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

if (!pinataJwt || pinataJwt.trim() === '' || pinataJwt.trim() === 'your_pinata_jwt_here') {
    console.error('PINATA_JWT is not set. Create backend/.env from backend/.env.example and set PINATA_JWT, or run start-demo.cmd and paste your key when asked.');
    process.exit(1);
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

app.post('/api/upload-json', async function (req, res) {
    try {
        const metadata = req.body;

        if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid metadata'
            });
        }

        const pinataResponse = await fetch(
            'https://api.pinata.cloud/pinning/pinJSONToIPFS',
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${pinataJwt}`
                },
                body: JSON.stringify({
                    pinataContent: metadata
                })
            }
        );

        const result = await pinataResponse.json();

        if (!pinataResponse.ok) {
            console.error('Pinata JSON upload error:', result);

            return res.status(502).json({
                success: false,
                message: 'Pinata JSON upload failed'
            });
        }

        if (!result.IpfsHash || typeof result.IpfsHash !== 'string') {
            return res.status(502).json({
                success: false,
                message: 'Pinata did not return an IPFS CID'
            });
        }

        res.json({
            success: true,
            cid: result.IpfsHash
        });

    } catch (error) {
        console.error('JSON upload error:', error);

        res.status(500).json({
            success: false,
            message: 'JSON upload failed'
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

        const formData = new FormData();

        const fileBlob = new Blob(
            [req.file.buffer],
            { type: req.file.mimetype }
        );

        formData.append('file', fileBlob, req.file.originalname);

        const pinataResponse = await fetch(
            'https://api.pinata.cloud/pinning/pinFileToIPFS',
            {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${pinataJwt}`
                },
                body: formData
            }
        );

        const result = await pinataResponse.json();

        if (!pinataResponse.ok) {
            console.error('Pinata upload error:', result);

            return res.status(502).json({
                success: false,
                message: 'Pinata file upload failed'
            });
        }

        if (!result.IpfsHash || typeof result.IpfsHash !== 'string') {
            return res.status(502).json({
                success: false,
                message: 'Pinata did not return an IPFS CID'
            });
        }

        res.json({
            success: true,
            cid: result.IpfsHash
        });

    } catch (error) {
        console.error('Upload error:', error);

        res.status(500).json({
            success: false,
            message: 'File upload failed'
        });
    }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, function () {
    console.log(`Backend server running on http://localhost:${PORT}`);
});
