import { uploadFile, uploadJSON } from './ipfsHelper.js';
import * as chain from './web3/blockchain.js';
import {
    loadListingsFromChain,
    loadBookingsWithDetails,
    getBookingActions,
    summarizeListings,
    summarizeBookings,
    ipfsHttpUrl
} from './web3/equipmentService.js';
import { getSession, setSession, clearSession } from './session.js';
import { showNotification } from './notifications.js';

const ACTION_LABELS = {
    confirmPickup: 'Confirm Pickup',
    cancelBooking: 'Cancel Booking',
    expireBooking: 'Expire Booking',
    reportReturn: 'Report Return',
    approveReturn: 'Approve Return',
    openDispute: 'Open Dispute',
    resolveDispute: 'Resolve Dispute (Coordinator)'
};

const REFRESHABLE_ROUTES = ['browse', 'dashboard', 'bookings'];

let currentRoute = { name: 'home', params: {} };
let routeToken = 0;
let refreshTimer = null;

function setRoute(name, params) {
    routeToken += 1;
    currentRoute = {
        name: name,
        params: params || {}
    };

    return routeToken;
}

function isCurrentRoute(token) {
    return token === routeToken;
}

function scheduleRefresh() {
    if (refreshTimer) {
        clearTimeout(refreshTimer);
    }

    refreshTimer = setTimeout(function () {
        refreshTimer = null;

        if (currentRoute.name === 'browse') {
            showBrowsePage();
        } else if (currentRoute.name === 'dashboard') {
            showDashboardPage();
        } else if (currentRoute.name === 'bookings') {
            showBookingDashboardPage();
        }
    }, 600);
}

export function handleChainEvent(event) {
    if (!REFRESHABLE_ROUTES.includes(currentRoute.name)) {
        return;
    }

    if (currentRoute.name === 'browse' && event.name.indexOf('Listing') !== 0) {
        return;
    }

    scheduleRefresh();
}

setInterval(function () {
    if (currentRoute.name === 'dashboard' || currentRoute.name === 'bookings') {
        scheduleRefresh();
    }
}, 30000);

function escapeHtml(value) {
    return String(value === undefined || value === null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function setPage(markup) {
    document.querySelector('#app').innerHTML = markup;
}

function bind(id, handler) {
    const element = document.getElementById(id);

    if (!element) {
        return;
    }

    element.addEventListener('click', function (event) {
        event.preventDefault();
        handler(event);
    });
}

function bindNavbar() {
    bind('nav-home', showHomePage);
    bind('nav-browse', showBrowsePage);
    bind('nav-login-button', showLoginPage);
    bind('nav-register-button', showRegisterPage);
    bind('nav-dashboard-button', showDashboardPage);
    bind('nav-list-button', showCreateListingPage);
    bind('nav-logout-button', function () {
        // Only the app session is cleared. The MetaMask connection stays, so
        // the next Login simply reads whichever account is selected in
        // MetaMask, with no pop-up.
        clearSession();
        showHomePage();
    });
}

function navbar() {
    const session = getSession();

    const listButton = session.isCoordinator
        ? ''
        : '<button class="create-listing-nav-btn" id="nav-list-button">+ List Equipment</button>';

    const authButtons = session.address
        ? `
            <span class="status-label available" title="${escapeHtml(session.address)}">
                ${escapeHtml(session.name || 'Connected')} · ${escapeHtml(chain.shortAddress(session.address))}
            </span>
            ${listButton}
            <button class="login-btn" id="nav-dashboard-button">My Dashboard</button>
            <button class="register-btn" id="nav-logout-button">Disconnect</button>
        `
        : `
            <button class="login-btn" id="nav-login-button">Login</button>
            <button class="register-btn" id="nav-register-button">Register</button>
        `;

    return `
        <header class="navbar">
            <div class="logo">CampusRent</div>
            <nav>
                <a href="#" id="nav-home">Home</a>
                <a href="#" id="nav-browse">Browse Equipment</a>
            </nav>
            <div class="nav-buttons">${authButtons}</div>
        </header>
    `;
}

function footer() {
    return '<footer><p>CampusRent | Campus Equipment Rental System</p></footer>';
}

function transactionMessage(result) {
    if (!result || !result.hash) {
        return 'Transaction completed.';
    }

    const url = chain.txUrl(result.hash);

    return 'Hash: ' + result.hash + (url ? '\n\nEtherscan: ' + url : '');
}

function formatUnix(unixSeconds) {
    return new Date(Number(unixSeconds) * 1000).toLocaleString();
}

function toDateTimeLocal(date) {
    const pad = function (value) {
        return String(value).padStart(2, '0');
    };

    return date.getFullYear() + '-' +
        pad(date.getMonth() + 1) + '-' +
        pad(date.getDate()) + 'T' +
        pad(date.getHours()) + ':' +
        pad(date.getMinutes());
}

function sameAddress(first, second) {
    return Boolean(first && second && first.toLowerCase() === second.toLowerCase());
}

// Reads the profile of an address from the contract and works out its role
// (registered user or coordinator). Used on login and whenever MetaMask
// switches account.
async function loadAccountSession(address) {
    const profile = await chain.fetchProfile(address);

    // The coordinator is deliberately not allowed to register on-chain, but it
    // still needs the booking dashboard to resolve disputes and claim fees.
    let isCoordinator = false;

    if (!profile.isRegistered) {
        try {
            isCoordinator = sameAddress(address, await chain.fetchCoordinator());
        } catch (error) {
            console.warn('Could not read the coordinator address.', error);
        }
    }

    const displayName = profile.name || (isCoordinator ? 'Coordinator' : '');

    setSession({
        address: address,
        name: displayName,
        avatarCID: profile.ipfsAvatarCID,
        isRegistered: profile.isRegistered,
        isCoordinator: isCoordinator
    });

    return {
        address: address,
        profile: {
            name: displayName,
            ipfsAvatarCID: profile.ipfsAvatarCID,
            isRegistered: profile.isRegistered,
            isCoordinator: isCoordinator
        }
    };
}

function describeRole(wallet) {
    if (wallet.profile.isCoordinator) {
        return 'Coordinator';
    }

    if (wallet.profile.isRegistered) {
        return wallet.profile.name + ' (registered user: Owner / Borrower)';
    }

    return 'not registered yet';
}

async function ensureWallet(options) {
    const requireProfile = !options || options.registered !== false;
    const pickAccounts = Boolean(options && options.pickAccounts);

    let address;

    try {
        address = await chain.connectWallet({ pickAccounts: pickAccounts });
    } catch (error) {
        alert(chain.friendlyError(error));
        return null;
    }

    let wallet;

    try {
        wallet = await loadAccountSession(address);
    } catch (error) {
        alert('Could not read your profile from the contract.\n\n' + chain.friendlyError(error));
        return null;
    }

    if (requireProfile && !wallet.profile.isRegistered && !wallet.profile.isCoordinator) {
        alert('This wallet is not registered yet. Please register first.');
        showRegisterPage();
        return null;
    }

    return wallet;
}

// Re-draws whatever page is open so every role-specific control matches the
// account that is now active in MetaMask. No browser reload is needed.
function rerenderCurrentRoute() {
    const name = currentRoute.name;

    if (name === 'browse') {
        showBrowsePage();
    } else if (name === 'dashboard') {
        showDashboardPage();
    } else if (name === 'bookings') {
        showBookingDashboardPage();
    } else if (name === 'login') {
        showLoginPage();
    } else if (name === 'register') {
        showRegisterPage();
    } else if (name === 'home') {
        showHomePage();
    } else if (getSession().address) {
        // Pages tied to one booking or listing (return, dispute, details, create)
        // may not be valid for the new account, so go to its dashboard.
        showDashboardPage();
    } else {
        showHomePage();
    }
}

let walletWatcherStarted = false;

async function handleAccountSwitch(address) {
    if (!getSession().address) {
        // Not logged in yet: nothing to update. The next Login click detects the account.
        return;
    }

    if (!address) {
        clearSession();
        showNotification('MetaMask is locked or disconnected. Please log in again.', { type: 'error' });
        showHomePage();
        return;
    }

    if (sameAddress(address, getSession().address)) {
        return;
    }

    try {
        const wallet = await loadAccountSession(address);

        showNotification(
            'Switched to ' + chain.shortAddress(address) + ' - ' + describeRole(wallet),
            { type: 'info' }
        );
    } catch (error) {
        clearSession();
        showNotification('Could not read the new account: ' + chain.friendlyError(error), { type: 'error' });
        showHomePage();
        return;
    }

    rerenderCurrentRoute();
}

export function startWalletWatcher() {
    if (walletWatcherStarted) {
        return;
    }

    walletWatcherStarted = true;

    chain.onWalletChange(function (change) {
        if (change.type === 'account') {
            handleAccountSwitch(change.account);
            return;
        }

        if (change.type === 'chain') {
            if (change.isCorrectChain) {
                showNotification('Network switched to ' + 'Anvil Local (chain ' + change.chainId + ').', { type: 'success' });
                rerenderCurrentRoute();
            } else {
                showNotification(
                    'Wrong network (chain ' + change.chainId + '). Switch MetaMask to Anvil Local, chain ID 31337.',
                    { type: 'error', duration: 12000 }
                );
            }
        }
    });
}

export function showHomePage() {
    setRoute('home');

    const session = getSession();

    const walletLine = session.address
        ? '<p class="auth-subtitle">Connected as ' +
            escapeHtml(session.name || 'wallet') +
            ' (' + escapeHtml(chain.shortAddress(session.address)) + ')</p>'
        : '';

    setPage(
        navbar() + `
        <main>
            <section class="hero">
                <h1>Rent Campus Equipment Easily</h1>
                <p>
                    Find, rent and share equipment with other students
                    in your campus community.
                </p>
                ${walletLine}
                <button class="browse-btn" id="hero-browse-button">
                    Browse Equipment
                </button>
            </section>

            <section class="equipment-section" id="equipment">
                <h2>Explore Equipment</h2>
                <p>
                    Listings are loaded live from the CampusEquipmentRental
                    smart contract.
                </p>

                <div class="equipment-grid">
                    <div class="equipment-card">
                        <h3>Electronics</h3>
                        <p>Cameras, calculators and other electronics.</p>
                    </div>

                    <div class="equipment-card">
                        <h3>Academic Tools</h3>
                        <p>Books, lab equipment and study materials.</p>
                    </div>

                    <div class="equipment-card">
                        <h3>Other Equipment</h3>
                        <p>Discover other useful campus equipment.</p>
                    </div>
                </div>
            </section>
        </main>
        ` + footer()
    );

    bindNavbar();
    bind('hero-browse-button', showBrowsePage);
}

export function showRegisterPage() {
    setRoute('register');

    setPage(
        navbar() + `
        <main class="auth-page">
            <div class="auth-card">
                <h1>Create Your Account</h1>

                <p class="auth-subtitle">
                    Your MetaMask wallet is your account. The name and
                    avatar are stored on-chain.
                </p>

                <form id="register-form">
                    <div class="form-group">
                        <label for="name">Full Name</label>
                        <input
                            type="text"
                            id="name"
                            placeholder="Enter your full name"
                            required
                        >
                    </div>

                    <div class="form-group">
                        <label for="avatar">Profile Picture (required)</label>
                        <input
                            type="file"
                            id="avatar"
                            accept="image/jpeg,image/png,image/webp"
                            required
                        >
                    </div>

                    <p class="return-file-hint">
                        The contract requires a non-empty avatar CID, so a
                        JPG, PNG or WEBP file is required.
                    </p>

                    <button type="submit" class="register-submit">
                        Register Wallet
                    </button>
                </form>

                <p class="auth-switch">
                    Already registered?
                    <a href="#" id="register-login-link">Login</a>
                </p>
            </div>
        </main>
        ` + footer()
    );

    bindNavbar();
    bind('register-login-link', showLoginPage);

    document.querySelector('#register-form').addEventListener('submit', async function (event) {
        event.preventDefault();

        const name = document.querySelector('#name').value.trim();
        const avatarFile = document.querySelector('#avatar').files[0];

        if (!name) {
            alert('Please enter your name.');
            return;
        }

        if (!avatarFile) {
            alert('Please choose an avatar image. The contract requires a non-empty avatar CID.');
            return;
        }

        const wallet = await ensureWallet({ registered: false });

        if (!wallet) {
            return;
        }

        if (wallet.profile.isRegistered) {
            alert('This wallet is already registered.');
            showDashboardPage();
            return;
        }

        try {
            const avatarCID = await uploadFile(avatarFile);
            const result = await chain.registerUser(name, avatarCID);
            const profile = await chain.fetchProfile(wallet.address);

            setSession({
                address: wallet.address,
                name: profile.name,
                avatarCID: profile.ipfsAvatarCID,
                isRegistered: profile.isRegistered
            });

            alert('Registration confirmed.\n\n' + transactionMessage(result));
            showDashboardPage();
        } catch (error) {
            alert(chain.friendlyError(error));
        }
    });
}

export function showLoginPage() {
    setRoute('login');

    const session = getSession();

    setPage(
        navbar() + `
        <main class="auth-page">
            <div class="auth-card">
                <h1>Wallet Login</h1>

                <p class="auth-subtitle">
                    The smart contract has no passwords. Connect the wallet
                    you registered with to log in.
                </p>

                <p class="auth-subtitle">
                    To use another account: select it in MetaMask, then click
                    Connect MetaMask again. The app reads the selected account
                    and detects whether it is the Coordinator or a registered
                    user automatically, with no extra pop-up.
                    The first time only, tick all your test accounts in the
                    MetaMask connect pop-up.
                </p>

                ${session.address ? '<p class="auth-subtitle">Currently connected: ' +
                    escapeHtml(chain.shortAddress(session.address)) + '</p>' : ''}

                <button class="register-submit" id="login-connect-button">
                    Connect MetaMask
                </button>

                <p class="auth-switch">
                    Selected account not detected?
                    <a href="#" id="login-pick-link">Choose accounts in MetaMask</a>
                </p>

                <p class="auth-switch">
                    No profile yet?
                    <a href="#" id="login-register-link">Register</a>
                </p>
            </div>
        </main>
        ` + footer()
    );

    bindNavbar();
    bind('login-register-link', showRegisterPage);
    async function finishLogin(options) {
        const wallet = await ensureWallet(Object.assign({ registered: false }, options));

        if (!wallet) {
            return;
        }

        const shortAddress = chain.shortAddress(wallet.address);

        if (wallet.profile.isCoordinator) {
            showNotification('Welcome back, Coordinator! (' + shortAddress + ')', { type: 'success' });
            showDashboardPage();
            return;
        }

        if (!wallet.profile.isRegistered) {
            showNotification(
                'Wallet ' + shortAddress + ' has no profile yet. Please register first.',
                { type: 'info' }
            );
            showRegisterPage();
            return;
        }

        showNotification(
            'Welcome back, ' + wallet.profile.name + '! (' + shortAddress + ')',
            { type: 'success' }
        );
        showDashboardPage();
    }

    bind('login-connect-button', function () {
        return finishLogin({});
    });

    bind('login-pick-link', function () {
        return finishLogin({ pickAccounts: true });
    });
}

function listingCard(item) {
    const imageMarkup = item.image
        ? '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.name) + '">'
        : '<div class="equipment-card-content"><p>No image available.</p></div>';

    return `
        <div class="equipment-card browse-card">
            ${imageMarkup}
            <div class="equipment-card-content">
                <span class="category-label">${escapeHtml(item.category)}</span>
                <h3>${escapeHtml(item.name)}</h3>
                <p>Rental Fee: ${escapeHtml(item.fee)} ETH (one-time)</p>
                <p>Security Deposit: ${escapeHtml(item.deposit)} ETH</p>
                <span class="status-label ${item.isAvailable ? 'available' : 'unavailable'}">
                    ${escapeHtml(item.status)}
                </span>
                <button class="view-equipment-btn" data-listing-id="${item.listingId}">
                    View Details
                </button>
            </div>
        </div>
    `;
}

export async function showBrowsePage() {
    const token = setRoute('browse');

    setPage(
        navbar() + `
        <main class="browse-page">
            <section class="browse-heading">
                <h1>Explore Equipment</h1>
                <p>On-chain listings joined with IPFS metadata.</p>
            </section>

            <section class="browse-controls">
                <input
                    type="text"
                    id="search-equipment"
                    placeholder="Search equipment..."
                >

                <select id="category-filter">
                    <option value="All">All Categories</option>
                </select>

                <select id="availability-filter">
                    <option value="All">All Availability</option>
                    <option value="Available">Available Only</option>
                    <option value="Unavailable">Unavailable Only</option>
                </select>

                <select id="fee-sort">
                    <option value="Default">Default Sorting</option>
                    <option value="LowToHigh">Lowest Fee First</option>
                    <option value="HighToLow">Highest Fee First</option>
                </select>
            </section>

            <section class="equipment-grid" id="browse-grid">
                <p>Loading listings from the contract...</p>
            </section>
        </main>
        ` + footer()
    );

    bindNavbar();

    let equipment = [];

    try {
        equipment = await loadListingsFromChain();
    } catch (error) {
        if (!isCurrentRoute(token)) {
            return;
        }

        const grid = document.querySelector('#browse-grid');

        if (grid) {
            grid.innerHTML = '<p>Could not load listings. ' +
                escapeHtml(chain.friendlyError(error)) + '</p>';
        }

        return;
    }

    // A refresh or a navigation may have replaced this page while the listings
    // were loading. Never touch the new page's DOM in that case.
    if (!isCurrentRoute(token)) {
        return;
    }

    const categories = Array.from(new Set(equipment.map(function (item) {
        return item.category;
    }).filter(Boolean))).sort();

    const categorySelect = document.querySelector('#category-filter');
    const grid = document.querySelector('#browse-grid');

    if (!categorySelect || !grid) {
        return;
    }

    categorySelect.innerHTML = '<option value="All">All Categories</option>' +
        categories.map(function (category) {
            return '<option value="' + escapeHtml(category) + '">' + escapeHtml(category) + '</option>';
        }).join('');

    function displayItems(items) {
        if (!isCurrentRoute(token)) {
            return;
        }

        const currentGrid = document.querySelector('#browse-grid');

        if (!currentGrid) {
            return;
        }

        if (!items.length) {
            currentGrid.innerHTML = '<p>No equipment matches the current filters.</p>';
            return;
        }

        currentGrid.innerHTML = items.map(listingCard).join('');
    }

    function filterEquipment() {
        const search = document.querySelector('#search-equipment').value.trim().toLowerCase();
        const category = document.querySelector('#category-filter').value;
        const availability = document.querySelector('#availability-filter').value;
        const sort = document.querySelector('#fee-sort').value;

        const filtered = equipment.filter(function (item) {
            const haystack = (item.name + ' ' + item.description + ' ' + item.category).toLowerCase();

            const matchesSearch = !search || haystack.includes(search);
            const matchesCategory = category === 'All' || item.category === category;
            const matchesAvailability = availability === 'All' || item.status === availability;

            return matchesSearch && matchesCategory && matchesAvailability;
        });

        if (sort === 'LowToHigh') {
            filtered.sort(function (first, second) {
                return Number(first.fee) - Number(second.fee);
            });
        } else if (sort === 'HighToLow') {
            filtered.sort(function (first, second) {
                return Number(second.fee) - Number(first.fee);
            });
        }

        displayItems(filtered);
    }

    document.querySelector('#search-equipment').addEventListener('input', filterEquipment);
    document.querySelector('#category-filter').addEventListener('change', filterEquipment);
    document.querySelector('#availability-filter').addEventListener('change', filterEquipment);
    document.querySelector('#fee-sort').addEventListener('change', filterEquipment);

    document.querySelector('#browse-grid').addEventListener('click', function (event) {
        const button = event.target.closest('.view-equipment-btn');

        if (!button) {
            return;
        }

        const listingId = Number(button.dataset.listingId);
        const item = equipment.find(function (entry) {
            return entry.listingId === listingId;
        });

        if (item) {
            showEquipmentDetails(item);
        }
    });

    displayItems(equipment);
}

export function showEquipmentDetails(item) {
    setRoute('details', { item: item });

    const session = getSession();
    const isOwner = sameAddress(session.address, item.owner);

    const now = new Date();
    const defaultPickup = new Date(now.getTime() + 60 * 60 * 1000);
    const defaultReturn = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    let bookingBox = '';

    if (!item.isAvailable) {
        bookingBox = '<button class="book-equipment-btn" disabled>Currently Unavailable</button>';
    } else if (isOwner) {
        bookingBox = '<p class="return-file-hint">This is your own listing, so you cannot book it.</p>';
    } else {
        bookingBox = `
            <form id="booking-form" class="return-report-card">
                <h3>Book This Equipment</h3>

                <label for="pickup-deadline">Pickup Deadline</label>
                <input
                    type="datetime-local"
                    id="pickup-deadline"
                    value="${toDateTimeLocal(defaultPickup)}"
                    min="${toDateTimeLocal(now)}"
                    required
                >

                <label for="return-deadline">Return Deadline</label>
                <input
                    type="datetime-local"
                    id="return-deadline"
                    value="${toDateTimeLocal(defaultReturn)}"
                    min="${toDateTimeLocal(now)}"
                    required
                >

                <p class="return-file-hint">
                    The rental fee plus the security deposit is paid in one
                    transaction. The rental fee is charged once per booking.
                </p>

                <button type="submit" class="book-equipment-btn">
                    Book Equipment
                </button>
            </form>
        `;
    }

    const imageMarkup = item.image
        ? '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.name) + '">'
        : '<p>No image available.</p>';

    setPage(
        navbar() + `
        <main class="details-page">
            <button class="back-button" id="details-back-button">
                ← Back to Equipment
            </button>

            <div class="details-container">
                <div class="details-image">${imageMarkup}</div>

                <div class="details-information">
                    <span class="category-label">${escapeHtml(item.category)}</span>
                    <h1>${escapeHtml(item.name)}</h1>
                    <span class="status-label ${item.isAvailable ? 'available' : 'unavailable'}">
                        ${escapeHtml(item.status)}
                    </span>

                    <div class="price-box">
                        <div>
                            <p>Rental Fee</p>
                            <h2>${escapeHtml(item.fee)} ETH <span>(one-time)</span></h2>
                        </div>

                        <div>
                            <p>Security Deposit</p>
                            <h2>${escapeHtml(item.deposit)} ETH</h2>
                        </div>
                    </div>

                    <h3>Equipment Description</h3>
                    <p class="details-description">${escapeHtml(item.description)}</p>

                    ${item.condition ? '<p><strong>Condition:</strong> ' + escapeHtml(item.condition) + '</p>' : ''}

                    <div class="owner-box">
                        <h3>Equipment Owner</h3>
                        <p>${escapeHtml(chain.shortAddress(item.owner))}</p>
                        <p>Listing #${item.listingId}</p>
                    </div>

                    ${bookingBox}
                </div>
            </div>
        </main>
        ` + footer()
    );

    bindNavbar();
    bind('details-back-button', showBrowsePage);

    const bookingForm = document.querySelector('#booking-form');

    if (bookingForm) {
        const pickupInput = document.querySelector('#pickup-deadline');
        const returnInput = document.querySelector('#return-deadline');

        function syncReturnMinimum() {
            if (!pickupInput || !returnInput || !pickupInput.value) {
                return;
            }

            // The return deadline must stay after the chosen pickup, not after
            // the page-load default pickup.
            returnInput.min = pickupInput.value;

            if (returnInput.value && returnInput.value <= pickupInput.value) {
                const bumped = new Date(new Date(pickupInput.value).getTime() + 60 * 60 * 1000);
                returnInput.value = toDateTimeLocal(bumped);
            }
        }

        if (pickupInput) {
            pickupInput.addEventListener('input', syncReturnMinimum);
            pickupInput.addEventListener('change', syncReturnMinimum);
            syncReturnMinimum();
        }

        bookingForm.addEventListener('submit', async function (event) {
            event.preventDefault();

            const pickupValue = document.querySelector('#pickup-deadline').value;
            const returnValue = document.querySelector('#return-deadline').value;

            const pickupDeadline = Math.floor(new Date(pickupValue).getTime() / 1000);
            const returnDeadline = Math.floor(new Date(returnValue).getTime() / 1000);
            const nowSeconds = Math.floor(Date.now() / 1000);

            if (!Number.isFinite(pickupDeadline) || !Number.isFinite(returnDeadline)) {
                alert('Please choose valid pickup and return deadlines.');
                return;
            }

            if (pickupDeadline <= nowSeconds) {
                alert('The pickup deadline must be in the future.');
                return;
            }

            if (returnDeadline <= pickupDeadline) {
                alert('The return deadline must be after the pickup deadline.');
                return;
            }

            const wallet = await ensureWallet({ registered: true });

            if (!wallet) {
                return;
            }

            if (sameAddress(wallet.address, item.owner)) {
                alert('You cannot book your own listing.');
                return;
            }

            try {
                const result = await chain.bookListing(item.listing, pickupDeadline, returnDeadline);
                alert('Booking confirmed.\n\n' + transactionMessage(result));
                showBookingDashboardPage();
            } catch (error) {
                alert(chain.friendlyError(error));
            }
        });
    }
}

export async function showCreateListingPage() {
    const wallet = await ensureWallet({ registered: true });

    if (!wallet) {
        return;
    }

    if (wallet.profile.isCoordinator) {
        alert('The coordinator account cannot create listings.');
        showDashboardPage();
        return;
    }

    setRoute('create');

    setPage(
        navbar() + `
        <main class="create-listing-page">
            <div class="listing-form-container">
                <h1>List Your Equipment</h1>
                <p class="form-subtitle">
                    Share your equipment with other students and earn ETH.
                </p>

                <form id="create-listing-form">
                    <label for="equipment-name">Equipment Name</label>
                    <input
                        type="text"
                        id="equipment-name"
                        placeholder="e.g. Canon DSLR Camera"
                        required
                    >

                    <label for="equipment-category">Category</label>
                    <select id="equipment-category" required>
                        <option value="">Select a category</option>
                        <option value="Electronics">Electronics</option>
                        <option value="Academic Tools">Academic Tools</option>
                        <option value="Other Equipment">Other Equipment</option>
                    </select>

                    <label for="equipment-description">Description</label>
                    <textarea
                        id="equipment-description"
                        placeholder="Describe your equipment..."
                        required
                    ></textarea>

                    <label for="equipment-condition">Condition</label>
                    <select id="equipment-condition" required>
                        <option value="">Select condition</option>
                        <option value="New">New</option>
                        <option value="Good">Good</option>
                        <option value="Fair">Fair</option>
                    </select>

                    <label for="rental-fee">Rental Fee (ETH, one-time)</label>
                    <input
                        type="number"
                        id="rental-fee"
                        placeholder="e.g. 0.05"
                        min="0.000001"
                        step="any"
                        required
                    >

                    <label for="security-deposit">Security Deposit (ETH)</label>
                    <input
                        type="number"
                        id="security-deposit"
                        placeholder="e.g. 0.30"
                        min="0.000001"
                        step="any"
                        required
                    >

                    <label for="equipment-image">Equipment Photo</label>
                    <input type="file" id="equipment-image" accept="image/*" required>

                    <button type="submit" class="create-listing-btn">
                        Create Listing
                    </button>
                </form>
            </div>
        </main>
        ` + footer()
    );

    bindNavbar();

    document.querySelector('#create-listing-form').addEventListener('submit', async function (event) {
        event.preventDefault();

        const name = document.querySelector('#equipment-name').value.trim();
        const category = document.querySelector('#equipment-category').value;
        const description = document.querySelector('#equipment-description').value.trim();
        const condition = document.querySelector('#equipment-condition').value;
        const fee = document.querySelector('#rental-fee').value;
        const deposit = document.querySelector('#security-deposit').value;
        const image = document.querySelector('#equipment-image').files[0];

        if (!Number.isFinite(Number(fee)) || Number(fee) <= 0 ||
            !Number.isFinite(Number(deposit)) || Number(deposit) <= 0) {
            alert('Rental fee and security deposit must be greater than zero.');
            return;
        }

        if (!image || !image.type.startsWith('image/')) {
            alert('Please select a valid image.');
            return;
        }

        try {
            const photoCID = await uploadFile(image);

            const metadata = {
                name: name,
                description: description,
                image: 'ipfs://' + photoCID,
                category: category,
                condition: condition
            };

            const ipfsDetailsCID = await uploadJSON(metadata);

            const result = await chain.createListing(fee, deposit, ipfsDetailsCID);

            alert('Listing created.\n\n' + transactionMessage(result));
            showDashboardPage();
        } catch (error) {
            alert(chain.friendlyError(error));
        }
    });
}

function renderMyListings(listings) {
    if (!listings.length) {
        return '<p>You have not listed any equipment yet.</p>';
    }

    return listings.map(function (item) {
        return `
            <div class="dashboard-listing">
                <div>
                    <h3>${escapeHtml(item.name)}</h3>
                    <p>Rental Fee: ${escapeHtml(item.fee)} ETH (one-time)</p>
                    <p>Deposit: ${escapeHtml(item.deposit)} ETH</p>
                </div>
                <span class="${item.isAvailable ? 'dashboard-available' : 'dashboard-unavailable'}">
                    ${escapeHtml(item.status)}
                </span>
            </div>
        `;
    }).join('');
}

export async function showDashboardPage() {
    const wallet = await ensureWallet({ registered: true, allowCoordinator: true });

    if (!wallet) {
        return;
    }

    const token = setRoute('dashboard');

    setPage(
        navbar() + `
        <div class="dashboard-page">
            <div class="dashboard-container">
                <h1>My Dashboard</h1>
                <p>Loading your on-chain data...</p>
            </div>
        </div>
        ` + footer()
    );

    bindNavbar();

    let listings;
    let bookings;
    let coordinator;
    let balance;

    try {
        const results = await Promise.all([
            loadListingsFromChain(),
            loadBookingsWithDetails(),
            chain.fetchCoordinator(),
            chain.fetchWithdrawableBalance(wallet.address)
        ]);

        listings = results[0];
        bookings = results[1];
        coordinator = results[2];
        balance = results[3];
    } catch (error) {
        if (!isCurrentRoute(token)) {
            return;
        }

        setPage(
            navbar() + `
            <div class="dashboard-page">
                <div class="dashboard-container">
                    <h1>My Dashboard</h1>
                    <p>Could not load your dashboard. ${escapeHtml(chain.friendlyError(error))}</p>
                </div>
            </div>
            ` + footer()
        );

        bindNavbar();
        return;
    }

    if (!isCurrentRoute(token)) {
        return;
    }

    const listingSummary = summarizeListings(listings, wallet.address);
    const bookingSummary = summarizeBookings(bookings, wallet.address);

    const pendingActions = bookingSummary.mine.reduce(function (total, booking) {
        return total + getBookingActions(booking, wallet.address, coordinator).length;
    }, 0);

    setPage(
        navbar() + `
        <div class="dashboard-page">
            <div class="dashboard-container">
                <div class="dashboard-heading">
                    <h1>My Dashboard</h1>
                    <p>
                        ${escapeHtml(wallet.profile.name)} ·
                        ${escapeHtml(chain.shortAddress(wallet.address))}
                    </p>
                </div>

                <div class="dashboard-stats">
                    <div class="dashboard-stat-card">
                        <h3>My Listings</h3>
                        <p>${listingSummary.mineCount}</p>
                    </div>

                    <div class="dashboard-stat-card">
                        <h3>Active Rentals</h3>
                        <p>${bookingSummary.active.length}</p>
                    </div>

                    <div class="dashboard-stat-card">
                        <h3>Completed Rentals</h3>
                        <p>${bookingSummary.completed.length}</p>
                    </div>

                    <div class="dashboard-stat-card">
                        <h3>Pending Actions</h3>
                        <p>${pendingActions}</p>
                    </div>
                </div>

                <div class="dashboard-section">
                    <h2>Withdrawable Balance</h2>

                    <div class="dashboard-listing">
                        <div>
                            <h3>${escapeHtml(balance)} ETH</h3>
                            <p>Pull-payment balance from rentals, deposits and refunds.</p>
                        </div>
                        <button class="booking-action-btn" id="claim-funds-button" ${Number(balance) > 0 ? '' : 'disabled'}>
                            Claim Funds
                        </button>
                    </div>
                </div>

                <div class="dashboard-section">
                    <h2>My Listed Equipment</h2>
                    ${renderMyListings(listingSummary.mine)}
                </div>

                <div class="dashboard-section">
                    <h2>My Bookings</h2>
                    <p class="return-file-hint">
                        Confirm pickups, report returns, approve returns, open
                        disputes or claim funds from the booking dashboard.
                    </p>
                    <button class="booking-action-btn" id="open-bookings-button">
                        Open Booking Dashboard
                    </button>
                </div>
            </div>
        </div>
        ` + footer()
    );

    bindNavbar();

    bind('open-bookings-button', showBookingDashboardPage);
    bind('claim-funds-button', async function () {
        try {
            const result = await chain.claimFunds();
            alert('Funds withdrawn.\n\n' + transactionMessage(result));
            showDashboardPage();
        } catch (error) {
            alert(chain.friendlyError(error));
        }
    });
}

function renderBookingCard(booking, address, coordinator) {
    const actions = getBookingActions(booking, address, coordinator);

    const actionButtons = actions.map(function (action) {
        const destructive = ['cancelBooking', 'expireBooking', 'openDispute'].includes(action) ? ' cancel' : '';

        return `
            <button
                class="booking-action-btn${destructive}"
                data-action="${action}"
                data-booking-id="${booking.bookingId}"
            >
                ${escapeHtml(ACTION_LABELS[action] || action)}
            </button>
        `;
    }).join('');

    const role = sameAddress(booking.owner, address)
        ? 'Owner'
        : (sameAddress(booking.borrower, address) ? 'Borrower' : 'Participant');

    const returnProof = booking.ipfsReturnCID
        ? '<p><strong>Return Proof:</strong> <a href="' +
            escapeHtml(ipfsHttpUrl(booking.ipfsReturnCID)) +
            '" target="_blank" rel="noopener">View</a></p>'
        : '';

    const evidence = booking.ipfsEvidenceCID
        ? '<p><strong>Dispute Evidence:</strong> <a href="' +
            escapeHtml(ipfsHttpUrl(booking.ipfsEvidenceCID)) +
            '" target="_blank" rel="noopener">View</a></p>'
        : '';

    return `
        <div class="booking-card">
            <div class="booking-card-header">
                <h2>${escapeHtml(booking.equipment)}</h2>
                <span class="booking-status">${escapeHtml(booking.status)}</span>
            </div>

            <p><strong>Booking ID:</strong> ${booking.bookingId}</p>
            <p><strong>Listing ID:</strong> ${booking.listingId}</p>
            <p><strong>Your Role:</strong> ${role}</p>
            <p><strong>Owner:</strong> ${escapeHtml(chain.shortAddress(booking.owner))}</p>
            <p><strong>Borrower:</strong> ${escapeHtml(chain.shortAddress(booking.borrower))}</p>
            <p><strong>Rental Fee:</strong> ${escapeHtml(booking.fee)} ETH</p>
            <p><strong>Deposit:</strong> ${escapeHtml(booking.deposit)} ETH</p>
            <p><strong>Pickup Deadline:</strong> ${escapeHtml(formatUnix(booking.pickupDeadline))}</p>
            <p><strong>Return Deadline:</strong> ${escapeHtml(formatUnix(booking.returnDeadline))}</p>
            ${booking.status === 'Resolved' ? '<p><strong>Deposit Awarded to Owner:</strong> ' + escapeHtml(booking.ownerDepositAward) + ' ETH</p>' : ''}
            ${returnProof}
            ${evidence}

            <div class="booking-actions">
                ${actionButtons || '<p class="return-file-hint">No actions are available for this wallet.</p>'}
            </div>
        </div>
    `;
}

async function resolveDisputeFlow(booking) {
    const deposit = Number(booking.deposit);

    const promptText = booking.returnReported
        ? 'Award part of the ' + booking.deposit + ' ETH deposit to the owner (0 - ' + booking.deposit + ').'
        : 'No return was reported, so the full ' + booking.deposit + ' ETH deposit must be awarded to the owner.';

    const defaultAward = booking.returnReported ? '0' : String(deposit);
    const input = window.prompt(promptText, defaultAward);

    if (input === null) {
        return false;
    }

    const award = Number(input);

    if (!Number.isFinite(award) || award < 0 || award > deposit) {
        alert('Enter an amount between 0 and ' + booking.deposit + ' ETH.');
        return false;
    }

    if (!booking.returnReported && Math.abs(award - deposit) > 0.0000000001) {
        alert('The full deposit must be awarded to the owner.');
        return false;
    }

    try {
        const result = await chain.resolveDispute(booking.bookingId, input);
        alert('Dispute resolved.\n\n' + transactionMessage(result));
        return true;
    } catch (error) {
        alert(chain.friendlyError(error));
        return false;
    }
}

export async function showBookingDashboardPage() {
    const wallet = await ensureWallet({ registered: true, allowCoordinator: true });

    if (!wallet) {
        return;
    }

    const token = setRoute('bookings');

    setPage(
        navbar() + `
        <div class="booking-dashboard-page">
            <div class="booking-dashboard-container">
                <h1>Booking Dashboard</h1>
                <p class="booking-dashboard-subtitle">Loading bookings from the contract...</p>
            </div>
        </div>
        ` + footer()
    );

    bindNavbar();

    let bookings;
    let coordinator;
    let balance;

    try {
        const results = await Promise.all([
            loadBookingsWithDetails(),
            chain.fetchCoordinator(),
            chain.fetchWithdrawableBalance(wallet.address)
        ]);

        bookings = results[0];
        coordinator = results[1];
        balance = results[2];
    } catch (error) {
        if (!isCurrentRoute(token)) {
            return;
        }

        setPage(
            navbar() + `
            <div class="booking-dashboard-page">
                <div class="booking-dashboard-container">
                    <h1>Booking Dashboard</h1>
                    <p>Could not load bookings. ${escapeHtml(chain.friendlyError(error))}</p>
                </div>
            </div>
            ` + footer()
        );

        bindNavbar();
        return;
    }

    if (!isCurrentRoute(token)) {
        return;
    }

    const cards = bookings.length
        ? bookings.map(function (booking) {
            return renderBookingCard(booking, wallet.address, coordinator);
        }).join('')
        : '<p>No bookings have been created yet.</p>';

    setPage(
        navbar() + `
        <div class="booking-dashboard-page">
            <div class="booking-dashboard-container">
                <h1>Booking Dashboard</h1>
                <p class="booking-dashboard-subtitle">
                    All bookings from the contract. Buttons appear only for
                    actions your wallet is allowed to perform.
                </p>

                <div class="dashboard-listing">
                    <div>
                        <h3>Withdrawable Balance: ${escapeHtml(balance)} ETH</h3>
                        <p>Claim after a return is approved or a refund is credited.</p>
                    </div>
                    <button class="booking-action-btn" id="booking-claim-button" ${Number(balance) > 0 ? '' : 'disabled'}>
                        Claim Funds
                    </button>
                </div>

                <div class="booking-list" id="booking-list">${cards}</div>

                <div class="booking-actions">
                    <button class="login-btn" id="booking-back-dashboard">Back to Dashboard</button>
                    <button class="login-btn" id="booking-browse-button">Browse Equipment</button>
                </div>
            </div>
        </div>
        ` + footer()
    );

    bindNavbar();
    bind('booking-back-dashboard', showDashboardPage);
    bind('booking-browse-button', showBrowsePage);
    bind('booking-claim-button', async function () {
        try {
            const result = await chain.claimFunds();
            alert('Funds withdrawn.\n\n' + transactionMessage(result));
            showBookingDashboardPage();
        } catch (error) {
            alert(chain.friendlyError(error));
        }
    });

    document.querySelector('#booking-list').addEventListener('click', async function (event) {
        const button = event.target.closest('button[data-action]');

        if (!button) {
            return;
        }

        const action = button.dataset.action;
        const bookingId = Number(button.dataset.bookingId);
        const booking = bookings.find(function (entry) {
            return entry.bookingId === bookingId;
        });

        if (!booking) {
            return;
        }

        if (action === 'reportReturn') {
            showReturnReportingPage(bookingId);
            return;
        }

        if (action === 'openDispute') {
            showDisputeEvidencePage(bookingId);
            return;
        }

        button.disabled = true;

        try {
            if (action === 'resolveDispute') {
                const resolved = await resolveDisputeFlow(booking);

                if (!resolved) {
                    button.disabled = false;
                    return;
                }
            } else {
                let result;

                if (action === 'confirmPickup') {
                    result = await chain.confirmPickup(bookingId);
                } else if (action === 'cancelBooking') {
                    result = await chain.cancelBooking(bookingId);
                } else if (action === 'expireBooking') {
                    result = await chain.expireBooking(bookingId);
                } else if (action === 'approveReturn') {
                    result = await chain.approveReturn(bookingId);
                } else {
                    button.disabled = false;
                    return;
                }

                alert('Transaction confirmed.\n\n' + transactionMessage(result));
            }

            showBookingDashboardPage();
        } catch (error) {
            alert(chain.friendlyError(error));
            button.disabled = false;
        }
    });
}

export async function showReturnReportingPage(bookingId) {
    const wallet = await ensureWallet({ registered: true });

    if (!wallet) {
        return;
    }

    setRoute('return', { bookingId: bookingId });

    setPage(
        navbar() + `
        <div class="booking-dashboard-page">
            <div class="booking-dashboard-container">
                <h1>Report Equipment Return</h1>
                <p class="booking-dashboard-subtitle">
                    Upload proof that you have returned the equipment.
                </p>

                <div class="return-report-card">
                    <form id="return-report-form">
                        <label for="return-booking-id">Booking ID</label>
                        <input
                            type="number"
                            id="return-booking-id"
                            value="${Number(bookingId)}"
                            readonly
                        >

                        <label for="return-proof">Return Proof</label>
                        <input
                            type="file"
                            id="return-proof"
                            accept="image/*,.pdf"
                            required
                        >

                        <p class="return-file-hint">
                            Upload a photo or PDF as return evidence.
                        </p>

                        <button type="submit" class="booking-action-btn">
                            Submit Return Report
                        </button>
                    </form>
                </div>

                <div class="booking-actions">
                    <button class="login-btn" id="return-back-button">Back to Bookings</button>
                </div>
            </div>
        </div>
        ` + footer()
    );

    bindNavbar();
    bind('return-back-button', showBookingDashboardPage);

    document.querySelector('#return-report-form').addEventListener('submit', async function (event) {
        event.preventDefault();

        const id = Number(document.querySelector('#return-booking-id').value);
        const proof = document.querySelector('#return-proof').files[0];

        if (!proof) {
            alert('Please select a return proof file.');
            return;
        }

        try {
            const booking = (await chain.fetchBookings()).find(function (entry) {
                return entry.bookingId === id;
            });

            if (!booking) {
                alert('Booking not found.');
                return;
            }

            if (booking.status !== 'InUse') {
                alert('Only bookings in In Use status can report a return. Current status: ' + booking.status);
                return;
            }

            if (!sameAddress(booking.borrower, wallet.address)) {
                alert('Only the borrower can report a return.');
                return;
            }

            const ipfsReturnCID = await uploadFile(proof);
            const result = await chain.reportReturn(id, ipfsReturnCID);

            alert('Return reported.\n\n' + transactionMessage(result));
            showBookingDashboardPage();
        } catch (error) {
            alert(chain.friendlyError(error));
        }
    });
}

export async function showDisputeEvidencePage(bookingId) {
    const wallet = await ensureWallet({ registered: true });

    if (!wallet) {
        return;
    }

    let booking;

    try {
        booking = (await chain.fetchBookings()).find(function (entry) {
            return entry.bookingId === Number(bookingId);
        });
    } catch (error) {
        alert(chain.friendlyError(error));
        return;
    }

    if (!booking) {
        alert('Booking not found.');
        return;
    }

    const now = Math.floor(Date.now() / 1000);
    const isOwner = sameAddress(booking.owner, wallet.address);
    const isBorrower = sameAddress(booking.borrower, wallet.address);

    const canDisputeReturnReported = booking.status === 'ReturnReported' && (isOwner || isBorrower);
    const canDisputeLateReturn = booking.status === 'InUse' && isOwner && now > Number(booking.returnDeadline);

    if (!canDisputeReturnReported && !canDisputeLateReturn) {
        alert('A dispute cannot be opened for this booking in its current status (' + booking.status + ').');
        showBookingDashboardPage();
        return;
    }

    setRoute('dispute', { bookingId: bookingId });

    setPage(
        navbar() + `
        <div class="booking-dashboard-page">
            <div class="booking-dashboard-container">
                <h1>Open a Dispute</h1>
                <p class="booking-dashboard-subtitle">
                    Opening a dispute also submits the evidence file. The
                    contract does not allow adding evidence afterwards.
                </p>

                <div class="return-report-card">
                    <form id="dispute-evidence-form">
                        <label for="dispute-booking-id">Booking ID</label>
                        <input
                            type="number"
                            id="dispute-booking-id"
                            value="${booking.bookingId}"
                            readonly
                        >

                        <label for="dispute-description">Description (Optional)</label>
                        <textarea
                            id="dispute-description"
                            placeholder="Explain the dispute..."
                        ></textarea>

                        <label for="dispute-evidence">Evidence File</label>
                        <input
                            type="file"
                            id="dispute-evidence"
                            accept="image/*,.pdf"
                            required
                        >

                        <p class="return-file-hint">
                            Upload an image or PDF as supporting evidence.
                        </p>

                        <button type="submit" class="booking-action-btn cancel">
                            Open Dispute
                        </button>
                    </form>
                </div>

                <div class="booking-actions">
                    <button class="login-btn" id="dispute-back-button">Back to Bookings</button>
                </div>
            </div>
        </div>
        ` + footer()
    );

    bindNavbar();
    bind('dispute-back-button', showBookingDashboardPage);

    document.querySelector('#dispute-evidence-form').addEventListener('submit', async function (event) {
        event.preventDefault();

        const description = document.querySelector('#dispute-description').value.trim();
        const evidence = document.querySelector('#dispute-evidence').files[0];

        if (!evidence) {
            alert('Please select an evidence file.');
            return;
        }

        if (!evidence.type.startsWith('image/') && evidence.type !== 'application/pdf') {
            alert('Please select an image or PDF file.');
            return;
        }

        try {
            const fileCID = await uploadFile(evidence);
            let evidenceCID = fileCID;

            if (description) {
                evidenceCID = await uploadJSON({
                    description: description,
                    file: 'ipfs://' + fileCID
                });
            }

            const result = await chain.openDispute(booking.bookingId, evidenceCID);

            alert('Dispute opened.\n\n' + transactionMessage(result));
            showBookingDashboardPage();
        } catch (error) {
            alert(chain.friendlyError(error));
        }
    });
}
