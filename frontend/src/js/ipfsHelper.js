import { IPFS_GATEWAY as CONFIGURED_IPFS_GATEWAY } from './web3/config.js';

const env = import.meta.env || {};

const API_URL = (env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/$/, '');

const IPFS_GATEWAY = String(
    env.VITE_IPFS_GATEWAY || CONFIGURED_IPFS_GATEWAY || 'https://gateway.pinata.cloud/ipfs/'
).replace(/\/?$/, '/');

export function validateFile(file) {
    if (!file) {
        throw new Error('Please select a file.');
    }

    const allowedTypes = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'application/pdf'
    ];

    if (!allowedTypes.includes(file.type)) {
        throw new Error('Only JPG, PNG, WEBP and PDF files are allowed.');
    }

    if (file.size > 10 * 1024 * 1024) {
        throw new Error('File size must be 10 MB or less.');
    }

    return true;
}

export async function uploadFile(file) {
    validateFile(file);

    const formData = new FormData();

    formData.append('file', file);

    const response = await fetch(`${API_URL}/upload`, {
        method: 'POST',
        body: formData
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
        throw new Error(result.message || 'File upload failed.');
    }

    return result.cid;
}

export async function uploadJSON(metadata) {
    const response = await fetch(`${API_URL}/upload-json`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(metadata)
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
        throw new Error(result.message || 'Metadata upload failed.');
    }

    return result.cid;
}

// Uploads made without a Pinata JWT are stored by the backend and get a
// "local-" CID. Those are served from the backend instead of an IPFS gateway,
// so a fresh Linux machine can run the whole app offline.
const LOCAL_CID_PATTERN = /^local-[a-f0-9]{64}$/;

export function getIPFSUrl(value) {
    if (!value) {
        return '';
    }

    // Accept bare CIDs, ipfs:// CIDs and plain http(s) URLs. Listings created
    // through the UI store a bare CID, but the deployment guide and manual
    // seeding commonly use the ipfs:// form.
    let cid = String(value).trim();

    if (cid.startsWith('ipfs://')) {
        cid = cid.slice('ipfs://'.length);
    }

    if (cid.startsWith('http://') || cid.startsWith('https://')) {
        return cid;
    }

    if (LOCAL_CID_PATTERN.test(cid)) {
        return `${API_URL}/file/${cid}`;
    }

    return `${IPFS_GATEWAY}${cid}`;
}
export async function getIPFSImageUrl(metadataCID) {
    if (!metadataCID) {
        return '';
    }

    const metadataUrl = getIPFSUrl(metadataCID);

    const response = await fetch(metadataUrl);

    if (!response.ok) {
        throw new Error('Failed to load equipment metadata.');
    }

    const metadata = await response.json();

    if (!metadata.image) {
        return '';
    }

    const imageCID = metadata.image.replace('ipfs://', '');

    return getIPFSUrl(imageCID);
}