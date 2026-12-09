const STORAGE_KEY = 'campusrent.web3.session';

const emptySession = {
    address: '',
    name: '',
    avatarCID: '',
    isRegistered: false
};

let current = Object.assign({}, emptySession);

try {
    const saved = window.sessionStorage.getItem(STORAGE_KEY);

    if (saved) {
        current = Object.assign({}, emptySession, JSON.parse(saved));
    }
} catch (error) {
    console.warn('Could not restore the wallet session.', error);
}

function persist() {
    try {
        window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch (error) {
        console.warn('Could not save the wallet session.', error);
    }
}

export function getSession() {
    return current;
}

export function setSession(data) {
    current = Object.assign({}, current, data);
    persist();

    return current;
}

export function clearSession() {
    current = Object.assign({}, emptySession);

    try {
        window.sessionStorage.removeItem(STORAGE_KEY);
    } catch (error) {
        console.warn('Could not clear the wallet session.', error);
    }
}

export function isConnected() {
    return Boolean(current.address);
}
