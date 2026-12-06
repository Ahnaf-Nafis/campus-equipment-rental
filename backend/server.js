
const express = require('express');
const cors = require('cors');
const multer = require('multer');
require('dotenv').config();

const app = express();

app.use(cors({
    origin: 'http://localhost:5173'
}));

app.use(express.json());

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

app.get('/api/health', function (req, res) {
    res.json({
        success: true,
        message: 'CampusRent backend is running'
    });
});

app.post('/api/upload-json', async function (req, res) {
    try {
        if (!process.env.PINATA_JWT) {
            return res.status(500).json({
                success: false,
                message: 'Pinata credentials are not configured'
            });
        }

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
                    Authorization: `Bearer ${process.env.PINATA_JWT}`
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

        if (!process.env.PINATA_JWT) {
            return res.status(500).json({
                success: false,
                message: 'Pinata credentials are not configured'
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
                    Authorization: `Bearer ${process.env.PINATA_JWT}`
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
