import { uploadFile, uploadJSON, getIPFSImageUrl } from './ipfsHelper.js';

export function showHomePage() {
    const app = document.querySelector('#app');

    app.innerHTML = `
        <header class="navbar">
            <div class="logo">CampusRent</div>

            <nav>
                <a href="#" id="home-link">Home</a>
                <a href="#" id="browse-link">Browse Equipment</a>
                <a href="#">How It Works</a>
            </nav>

            <div class="nav-buttons">

                <button class="create-listing-nav-btn" id="create-listing-button">
                    + List Equipment
                </button>

                <button class="create-listing-nav-btn" id="dashboard-button">
                    My Dashboard
                </button>




                <button class="login-btn" id="login-button">Login</button>
                <button class="register-btn" id="register-button">Register</button>
            </div>
        </header>

        <main>
            <section class="hero">
                <h1>Rent Campus Equipment Easily</h1>

                <p>
                    Find, rent and share equipment with other students
                    in your campus community.
                </p>

                <button class="browse-btn" id="browse-button">
                    Browse Equipment
                </button>
            </section>

            <section class="equipment-section" id="equipment">
                <h2>Explore Equipment</h2>

                <p>
                    Find the equipment you need for your academic
                    and personal projects.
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

        <footer>
            <p>CampusRent | Campus Equipment Rental System</p>
        </footer>
    `;

    document.querySelector('#register-button').addEventListener('click', function () {
        showRegisterPage();
    });

    document.querySelector('#login-button').addEventListener('click', function () {
        showLoginPage();
    });

    document.querySelector('#browse-button').addEventListener('click', function () {
        showBrowsePage();
        
    });

    document.querySelector('#browse-link').addEventListener('click', function (event) {
        event.preventDefault();
        showBrowsePage();
    });


    document.querySelector('#create-listing-button').addEventListener('click', function () {
    showCreateListingPage();
    });


    document.querySelector('#dashboard-button').addEventListener('click', function () {
    showDashboardPage();
    });


}


export function showRegisterPage() {
    const app = document.querySelector('#app');

    app.innerHTML = `
        <header class="navbar">
            <div class="logo">CampusRent</div>

            <nav>
                <a href="#" id="back-home">Home</a>
            </nav>
        </header>

        <main class="auth-page">
            <div class="auth-card">
                <h1>Create Your Account</h1>

                <p class="auth-subtitle">
                    Join your campus community and start renting equipment.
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
                        <label for="email">Email Address</label>
                        <input
                            type="email"
                            id="email"
                            placeholder="Enter your email"
                            required
                        >
                    </div>

                    <div class="form-group">
                        <label for="password">Password</label>
                        <input
                            type="password"
                            id="password"
                            placeholder="Create a password"
                            minlength="8"
                            required
                        >
                    </div>

                    <div class="form-group">
                        <label for="confirm-password">Confirm Password</label>
                        <input
                            type="password"
                            id="confirm-password"
                            placeholder="Enter your password again"
                            required
                        >
                    </div>

                    <div class="form-group">
                        <label for="avatar">Profile Picture (Optional)</label>
                        <input
                            type="file"
                            id="avatar"
                            accept="image/jpeg,image/png,image/webp"
                        >
                    </div>

                    <button type="submit" class="register-submit">
                        Create Account
                    </button>

                </form>

                <p class="auth-switch">
                    Already have an account?
                    <a href="#" id="login-link">Login</a>
                </p>

                <p class="auth-back">
                    <a href="#" id="back-home-bottom">Back to Homepage</a>
                </p>
            </div>
        </main>

        <footer>
            <p>CampusRent | Campus Equipment Rental System</p>
        </footer>
    `;

    document.querySelector('#back-home').addEventListener('click', function (event) {
        event.preventDefault();
        showHomePage();
    });

    document.querySelector('#back-home-bottom').addEventListener('click', function (event) {
        event.preventDefault();
        showHomePage();
    });

    document.querySelector('#login-link').addEventListener('click', function (event) {
        event.preventDefault();
        showLoginPage();
    });

    document.querySelector('#register-form').addEventListener('submit', async function (event) {
        event.preventDefault();

        const name = document.querySelector('#name').value.trim();
        const password = document.querySelector('#password').value;
        const confirmPassword = document.querySelector('#confirm-password').value;
        const avatar = document.querySelector('#avatar').files[0];

        if (password !== confirmPassword) {
            alert('Passwords do not match.');
            return;
        }

        try {
            let ipfsAvatarCID = '';

            if (avatar) {
                ipfsAvatarCID = await uploadFile(avatar);
            }

            const registrationData = {
                name: name,
                ipfsAvatarCID: ipfsAvatarCID
            };

            console.log('Registration data:', registrationData);

            alert(
                'Registration information prepared successfully!\\n\\n' +
                'Profile Picture CID: ' + (ipfsAvatarCID || 'Not provided') +
                '\\n\\nSmart contract registration will be connected later.'
            );

        } catch (error) {
            console.error('Registration error:', error);
            alert(error.message);
        }
    });
}

export function showLoginPage() {
    const app = document.querySelector('#app');

    app.innerHTML = `
        <header class="navbar">
            <div class="logo">CampusRent</div>

            <nav>
                <a href="#" id="back-home">Home</a>
            </nav>
        </header>

        <main class="auth-page">
            <div class="auth-card">

                <h1>Welcome Back</h1>

                <p class="auth-subtitle">
                    Login to continue using CampusRent.
                </p>

                <form id="login-form">

                    <div class="form-group">
                        <label for="login-email">Email Address</label>

                        <input
                            type="email"
                            id="login-email"
                            placeholder="Enter your email"
                            required
                        >
                    </div>

                    <div class="form-group">
                        <label for="login-password">Password</label>

                        <input
                            type="password"
                            id="login-password"
                            placeholder="Enter your password"
                            required
                        >
                    </div>

                    <button type="submit" class="register-submit">
                        Login
                    </button>

                </form>

                <p class="auth-switch">
                    Don't have an account?
                    <a href="#" id="register-link">Register</a>
                </p>

                <p class="auth-back">
                    <a href="#" id="back-home-bottom">
                        Back to Homepage
                    </a>
                </p>

            </div>
        </main>

        <footer>
            <p>CampusRent | Campus Equipment Rental System</p>
        </footer>
    `;

    document.querySelector('#back-home').addEventListener('click', function (event) {
        event.preventDefault();
        showHomePage();
    });

    document.querySelector('#back-home-bottom').addEventListener('click', function (event) {
        event.preventDefault();
        showHomePage();
    });

    document.querySelector('#register-link').addEventListener('click', function (event) {
        event.preventDefault();
        showRegisterPage();
    });

    document.querySelector('#login-form').addEventListener('submit', function (event) {
        event.preventDefault();

        alert('Login interface completed! Authentication will be connected later.');
    });
}

export function showBrowsePage() {
    const app = document.querySelector('#app');
const equipment = [
    {
        name: 'Canon DSLR Camera',
        category: 'Electronics',
        fee: 0.05,
        deposit: 0.30,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=600',
        metadataCID: 'QmQySoDxH5hxEsVXviUxPVMN3c7zL7svzW2eVmCJBKiiDZ'
    },
    {
        name: 'Scientific Calculator',
        category: 'Academic Tools',
        fee: 0.01,
        deposit: 0.05,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1574607383476-f517f260d30b?w=600',
        metadataCID: 'QmRGfiunxrtfM8sjj1TesrsqeX6UGxrRzDzRvQWDoo9tZ2'
    },
    {
        name: 'Laptop',
        category: 'Electronics',
        fee: 0.08,
        deposit: 0.50,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=600'
    },
    {
        name: 'Study Books',
        category: 'Academic Tools',
        fee: 0.008,
        deposit: 0.03,
        status: 'Unavailable',
        image: 'https://images.unsplash.com/photo-1507842217343-583bb7270b66?w=600'
    },
    {
        name: 'Headphones',
        category: 'Electronics',
        fee: 0.015,
        deposit: 0.07,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600'
    },
    {
        name: 'Drawing Tablet',
        category: 'Other Equipment',
        fee: 0.03,
        deposit: 0.15,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1561816544-21ecbffa09a3?w=600'
    },
    {
        name: 'Bluetooth Speaker',
        category: 'Electronics',
        fee: 0.02,
        deposit: 0.10,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=600'
    },
    {
        name: 'Wireless Microphone',
        category: 'Electronics',
        fee: 0.025,
        deposit: 0.12,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?w=600'
    },
    {
        name: 'Projector',
        category: 'Electronics',
        fee: 0.07,
        deposit: 0.40,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1535016120720-40c646be5580?w=600'
    },
    {
        name: 'Portable Monitor',
        category: 'Electronics',
        fee: 0.035,
        deposit: 0.20,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=600'
    },
    {
        name: 'Mechanical Keyboard',
        category: 'Electronics',
        fee: 0.015,
        deposit: 0.08,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600'
    },
    {
        name: 'Computer Mouse',
        category: 'Electronics',
        fee: 0.008,
        deposit: 0.04,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1527814050087-3793815479db?w=600'
    },
    {
        name: 'Tripod Stand',
        category: 'Electronics',
        fee: 0.012,
        deposit: 0.06,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1616423640778-28d1b53229bd?w=600'
    },
    {
        name: 'USB Microphone',
        category: 'Electronics',
        fee: 0.018,
        deposit: 0.09,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=600'
    },
    {
        name: 'Extension Board',
        category: 'Electronics',
        fee: 0.005,
        deposit: 0.02,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1558008258-3256797b43f3?w=600'
    },
    {
        name: 'External Hard Drive',
        category: 'Electronics',
        fee: 0.012,
        deposit: 0.07,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?w=600'
    },
    {
        name: 'Graphing Calculator',
        category: 'Academic Tools',
        fee: 0.015,
        deposit: 0.07,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1509228468518-180dd4864904?w=600'
    },
    {
        name: 'Digital Multimeter',
        category: 'Academic Tools',
        fee: 0.01,
        deposit: 0.05,
        status: 'Available',
        image: 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=600'
    }
];


    app.innerHTML = `
        <header class="navbar">
            <div class="logo">CampusRent</div>

            <nav>
                <a href="#" id="home-link">Home</a>
                <a href="#" id="browse-link">Browse Equipment</a>
                <a href="#">How It Works</a>
            </nav>

            <div class="nav-buttons">
                <button class="login-btn" id="browse-dashboard-button">My Dashboard</button>
                <button class="login-btn" id="login-button">Login</button>
                <button class="register-btn" id="register-button">Register</button>
            </div>
        </header>

        <main class="browse-page">

            <section class="browse-heading">
                <h1>Explore Equipment</h1>
                <p>Find the equipment you need from your campus community.</p>
            </section>


        <section class="browse-controls">

            <input
                type="text"
                id="search-equipment"
                placeholder="Search equipment..."
            >

            <select id="category-filter">
                <option value="All">All Categories</option>
                <option value="Electronics">Electronics</option>
                <option value="Academic Tools">Academic Tools</option>
                <option value="Other Equipment">Other Equipment</option>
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


            <section class="equipment-grid" id="browse-grid"></section>

        </main>

        <footer>
            <p>CampusRent | Campus Equipment Rental System</p>
        </footer>
    `;




async function displayEquipment(items) {
    const grid = document.querySelector('#browse-grid');

    if (items.length === 0) {
        grid.innerHTML = '<p>No equipment found.</p>';
        return;
    }

    const equipmentCards = await Promise.all(items.map(async function (item) {
        let imageUrl = item.image;

        if (item.metadataCID) {
            try {
                imageUrl = await getIPFSImageUrl(item.metadataCID) || item.image;

                console.log('Equipment:', item.name);
                console.log('IPFS image URL:', imageUrl);
            } catch (error) {
                console.error('IPFS image loading error:', error);
            }
        }
        
        
        item.imageUrl = imageUrl;

        return `
            <div class="equipment-card browse-card">

                <img src="${imageUrl}" alt="${item.name}">

                <div class="equipment-card-content">

                    <span class="category-label">
                        ${item.category}
                    </span>

                    <h3>${item.name}</h3>

                    <p>Rental Fee: ${item.fee} ETH / day</p>

                    <p>Security Deposit: ${item.deposit} ETH</p>

                    <span class="status-label ${item.status === 'Available' ? 'available' : 'unavailable'}">
                        ${item.status}
                    </span>

                    <button class="view-equipment-btn" data-index="${equipment.indexOf(item)}">
                        View Details
                    </button>

                </div>
            </div>
        `;
    }));

    grid.innerHTML = equipmentCards.join('');
}



    function filterEquipment() {
        const search = document.querySelector('#search-equipment').value.toLowerCase();
        const category = document.querySelector('#category-filter').value;
        const availability = document.querySelector('#availability-filter').value;
        const sort = document.querySelector('#fee-sort').value;

        let filtered = equipment.filter(function (item) {
            const matchesSearch = item.name.toLowerCase().includes(search);
            const matchesCategory = category === 'All' || item.category === category;
            const matchesAvailability = availability === 'All' || item.status === availability;

            return matchesSearch && matchesCategory && matchesAvailability;
        });

        if (sort === 'LowToHigh') {
            filtered.sort(function (a, b) {
                return a.fee - b.fee;
            });
        } else if (sort === 'HighToLow') {
            filtered.sort(function (a, b) {
                return b.fee - a.fee;
            });
        }

        displayEquipment(filtered);
    }
    document.querySelector('#search-equipment').addEventListener('input', filterEquipment);

    document.querySelector('#category-filter').addEventListener('change', filterEquipment);
    document.querySelector('#availability-filter').addEventListener('change', filterEquipment);
    document.querySelector('#fee-sort').addEventListener('change', filterEquipment);

    document.querySelector('#home-link').addEventListener('click', function (event) {
        event.preventDefault();
        showHomePage();
    });

    document.querySelector('#browse-link').addEventListener('click', function (event) {
        event.preventDefault();
        showBrowsePage();
    });

    document.querySelector('#login-button').addEventListener('click', function () {
        showLoginPage();
    });

    document.querySelector('#register-button').addEventListener('click', function () {
        showRegisterPage();
    });
    document.querySelector('#browse-dashboard-button').addEventListener('click', function () {
        showDashboardPage();
    });
    displayEquipment(equipment);
    document.querySelector('#browse-grid').addEventListener('click', function (event) {

        const button = event.target.closest('.view-equipment-btn');

        if (!button) {
            return;
        }

        const index = Number(button.dataset.index);

        showEquipmentDetails(equipment[index]);
    });
}


export function showEquipmentDetails(item) {
    const app = document.querySelector('#app');

    app.innerHTML = `
        <header class="navbar">
            <div class="logo">CampusRent</div>

            <nav>
                <a href="#" id="home-link">Home</a>
                <a href="#" id="browse-link">Browse Equipment</a>
            </nav>

            <div class="nav-buttons">
                <button class="login-btn" id="login-button">Login</button>
                <button class="register-btn" id="register-button">Register</button>
            </div>
        </header>

        <main class="details-page">

            <button class="back-button" id="back-button">
                ← Back to Equipment
            </button>

            <div class="details-container">

                <div class="details-image">
                    <img src="${item.imageUrl || item.image}" alt="${item.name}">
                </div>

                <div class="details-information">

                    <span class="category-label">${item.category}</span>

                    <h1>${item.name}</h1>

                    <span class="status-label ${item.status === 'Available' ? 'available' : 'unavailable'}">
                        ${item.status}
                    </span>

                    <div class="price-box">
                        <div>
                            <p>Rental Fee</p>
                            <h2>${item.fee} ETH <span>/ day</span></h2>
                        </div>

                        <div>
                            <p>Security Deposit</p>
                            <h2>${item.deposit} ETH</h2>
                        </div>
                    </div>

                    <h3>Equipment Description</h3>

                    <p class="details-description">
                        This ${item.name.toLowerCase()} is available
                        for students to rent through the CampusRent
                        equipment rental platform.
                    </p>

                    <div class="owner-box">
                        <h3>Equipment Owner</h3>
                        <p>Student Owner</p>
                        <p>CampusRent Registered User</p>
                    </div>

                    <button class="book-equipment-btn" id="book-button"
                        ${item.status !== 'Available' ? 'disabled' : ''}>
                        ${item.status === 'Available' ? 'Book Equipment' : 'Currently Unavailable'}
                    </button>

                </div>

            </div>

        </main>

        <footer>
            <p>CampusRent | Campus Equipment Rental System</p>
        </footer>
    `;

    document.querySelector('#back-button').addEventListener('click', function () {
        showBrowsePage();
    });

    document.querySelector('#browse-link').addEventListener('click', function (event) {
        event.preventDefault();
        showBrowsePage();
    });

    document.querySelector('#home-link').addEventListener('click', function (event) {
        event.preventDefault();
        showHomePage();
    });

    document.querySelector('#login-button').addEventListener('click', function () {
        showLoginPage();
    });

    document.querySelector('#register-button').addEventListener('click', function () {
        showRegisterPage();
    });

    const bookButton = document.querySelector('#book-button');

    if (item.status === 'Available') {
        bookButton.addEventListener('click', function () {
            alert('Booking functionality will be connected to the smart contract later.');
        });
    }
}

export function showCreateListingPage() {
    const app = document.querySelector('#app');

    app.innerHTML = `
        <header class="navbar">
            <div class="logo">CampusRent</div>

            <nav>
                <a href="#" id="home-link">Home</a>
                <a href="#" id="browse-link">Browse Equipment</a>
            </nav>

            <div class="nav-buttons">
                <button class="login-btn" id="login-button">Login</button>
                <button class="register-btn" id="register-button">Register</button>
            </div>
        </header>

        <main class="create-listing-page">
            <div class="listing-form-container">
                <h1>List Your Equipment</h1>
                <p class="form-subtitle">
                    Share your equipment with other students and earn ETH.
                </p>

                <form id="create-listing-form">

                    <label for="equipment-name">Equipment Name</label>
                    <input type="text" id="equipment-name"
                        placeholder="e.g. Canon DSLR Camera" required>

                    <label for="equipment-category">Category</label>
                    <select id="equipment-category" required>
                        <option value="">Select a category</option>
                        <option value="Electronics">Electronics</option>
                        <option value="Academic Tools">Academic Tools</option>
                        <option value="Other Equipment">Other Equipment</option>
                    </select>

                    <label for="equipment-description">Description</label>
                    <textarea id="equipment-description"
                        placeholder="Describe your equipment..." required></textarea>

                    <label for="equipment-condition">Condition</label>
                    <select id="equipment-condition" required>
                        <option value="">Select condition</option>
                        <option value="New">New</option>
                        <option value="Good">Good</option>
                        <option value="Fair">Fair</option>
                    </select>

                    <label for="rental-fee">Rental Fee (ETH per day)</label>
                    <input type="number" id="rental-fee"
                        placeholder="e.g. 0.05" min="0.000001"
                        step="any" required>

                    <label for="security-deposit">Security Deposit (ETH)</label>
                    <input type="number" id="security-deposit"
                        placeholder="e.g. 0.30" min="0.000001"
                        step="any" required>

                    <label for="equipment-image">Equipment Photo</label>
                    <input type="file" id="equipment-image"
                        accept="image/*" required>

                    <button type="submit" class="create-listing-btn">
                        Create Listing
                    </button>

                </form>
            </div>
        </main>

        <footer>
            <p>CampusRent | Campus Equipment Rental System</p>
        </footer>
    `;

    document.querySelector('#home-link').addEventListener('click', function (event) {
        event.preventDefault();
        showHomePage();
    });

    document.querySelector('#browse-link').addEventListener('click', function (event) {
        event.preventDefault();
        showBrowsePage();
    });

    document.querySelector('#login-button').addEventListener('click', function () {
        showLoginPage();
    });

    document.querySelector('#register-button').addEventListener('click', function () {
        showRegisterPage();
    });

  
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
            image: `ipfs://${photoCID}`,
            category: category,
            condition: condition
        };

        const ipfsDetailsCID = await uploadJSON(metadata);

        const listingData = {
            rentalFeeEth: fee,
            depositEth: deposit,
            ipfsDetailsCID: ipfsDetailsCID
        };

        console.log('Listing data prepared for Member 3:', listingData);

        alert(
            'Equipment photo and metadata uploaded successfully!\n\n' +
            'Photo CID: ' + photoCID + '\n' +
            'Metadata CID: ' + ipfsDetailsCID + '\n\n' +
            'Listing information is ready for smart contract integration.'
        );

    } catch (error) {
        console.error('Equipment listing upload error:', error);
        alert(error.message);
    }
});

}






export function showDashboardPage() {
    document.querySelector('#app').innerHTML = `
        <div class="dashboard-page">

            <nav class="navbar">
                <div class="logo">CampusRent</div>

                <div class="nav-buttons">
                    <button class="login-btn" id="dashboard-home">Home</button>

                    <button class="register-btn" id="dashboard-browse">
                        Browse Equipment
                    </button>

                    <button class="login-btn" id="my-bookings-button">
                        My Bookings
                    </button>
                </div>
            </nav>

            <div class="dashboard-container">

                <div class="dashboard-heading">
                    <h1>My Dashboard</h1>
                    <p>Manage your equipment and rental activities.</p>
                </div>

                <div class="dashboard-stats">
                    <div class="dashboard-stat-card">
                        <h3>My Listings</h3>
                        <p>3</p>
                    </div>

                    <div class="dashboard-stat-card">
                        <h3>Active Rentals</h3>
                        <p>2</p>
                    </div>

                    <div class="dashboard-stat-card">
                        <h3>Completed Rentals</h3>
                        <p>5</p>
                    </div>

                    <div class="dashboard-stat-card">
                        <h3>Pending Actions</h3>
                        <p>1</p>
                    </div>
                </div>

                <div class="dashboard-section">
                    <h2>My Listed Equipment</h2>

                    <div class="dashboard-listing">
                        <div>
                            <h3>Canon DSLR Camera</h3>
                            <p>Rental Fee: 0.05 ETH / day</p>
                            <span class="dashboard-available">Available</span>
                        </div>
                        <p>Deposit: 0.30 ETH</p>
                    </div>

                    <div class="dashboard-listing">
                        <div>
                            <h3>Scientific Calculator</h3>
                            <p>Rental Fee: 0.01 ETH / day</p>
                            <span class="dashboard-available">Available</span>
                        </div>
                        <p>Deposit: 0.05 ETH</p>
                    </div>

                    <div class="dashboard-listing">
                        <div>
                            <h3>Projector</h3>
                            <p>Rental Fee: 0.07 ETH / day</p>
                            <span class="dashboard-unavailable">Unavailable</span>
                        </div>
                        <p>Deposit: 0.40 ETH</p>
                    </div>
                </div>

                <div class="dashboard-section">
                    <h2>My Rentals</h2>

                    <div class="dashboard-listing">
                        <div>
                            <h3>Wireless Headphones</h3>
                            <p>Owner: Campus Student</p>
                            <span class="dashboard-booked">Booked</span>
                        </div>
                        <p>0.015 ETH / day</p>
                    </div>

                    <div class="dashboard-listing">
                        <div>
                            <h3>Drawing Tablet</h3>
                            <p>Owner: Campus Student</p>
                            <span class="dashboard-inuse">In Use</span>
                        </div>
                        <p>0.03 ETH / day</p>
                    </div>
                </div>

            </div>
        </div>
    `;
    document.querySelector('#dashboard-home').addEventListener('click', function () {
            showHomePage();
        });

        document.querySelector('#dashboard-browse').addEventListener('click', function () {
            showBrowsePage();
        });

        document.querySelector('#my-bookings-button').addEventListener('click', function () {
            showBookingDashboardPage();
        });

    }


function showBookingDashboardPage() {

    const bookings = [
        {
            bookingId: 1,
            listingId: 1,
            equipment: 'Canon DSLR Camera',
            owner: '0x1234...5678',
            borrower: '0x9876...4321',
            fee: '0.02 ETH',
            deposit: '0.08 ETH',
            pickupDeadline: 'Dec 10, 2026',
            returnDeadline: 'Dec 15, 2026',
            status: 'Booked'
        },
        {
            bookingId: 2,
            listingId: 3,
            equipment: 'Projector',
            owner: '0x4567...1234',
            borrower: '0x8765...4321',
            fee: '0.01 ETH',
            deposit: '0.05 ETH',
            pickupDeadline: 'Dec 8, 2026',
            returnDeadline: 'Dec 12, 2026',
            status: 'InUse'
        },
        {
            bookingId: 3,
            listingId: 2,
            equipment: 'Scientific Calculator',
            owner: '0x1111...2222',
            borrower: '0x3333...4444',
            fee: '0.005 ETH',
            deposit: '0.02 ETH',
            pickupDeadline: 'Dec 5, 2026',
            returnDeadline: 'Dec 9, 2026',
            status: 'ReturnReported'
        },
        {
            bookingId: 4,
            listingId: 4,
            equipment: 'Wireless Microphone',
            owner: '0x5555...6666',
            borrower: '0x7777...8888',
            fee: '0.025 ETH',
            deposit: '0.12 ETH',
            pickupDeadline: 'Dec 6, 2026',
            returnDeadline: 'Dec 11, 2026',
            status: 'Disputed'
        }
    ];

    document.querySelector('#app').innerHTML = `
        <div class="booking-dashboard-page">

            <nav class="navbar">
                <div class="logo">CampusRent</div>

                <div class="nav-buttons">
                    <button class="login-btn" id="booking-home-button">
                        Home
                    </button>

                    <button class="login-btn" id="booking-dashboard-button">
                        My Dashboard
                    </button>
                </div>
            </nav>

            <div class="booking-dashboard-container">

                <h1>Booking Dashboard</h1>

                <p class="booking-dashboard-subtitle">
                    View and manage your equipment rental bookings.
                </p>

                <div class="booking-list">

                    ${bookings.map(booking => `
                        <div class="booking-card">

                            <div class="booking-card-header">
                                <h2>${booking.equipment}</h2>
                                <span class="booking-status">
                                    ${booking.status}
                                </span>
                            </div>

                            <p><strong>Booking ID:</strong> ${booking.bookingId}</p>
                            <p><strong>Listing ID:</strong> ${booking.listingId}</p>
                            <p><strong>Owner:</strong> ${booking.owner}</p>
                            <p><strong>Borrower:</strong> ${booking.borrower}</p>
                            <p><strong>Rental Fee:</strong> ${booking.fee}</p>
                            <p><strong>Deposit:</strong> ${booking.deposit}</p>
                            <p><strong>Pickup Deadline:</strong> ${booking.pickupDeadline}</p>
                            <p><strong>Return Deadline:</strong> ${booking.returnDeadline}</p>

                            <div class="booking-actions">
                                ${booking.status === 'Booked' ? `
                                    <button class="booking-action-btn">
                                        Confirm Pickup
                                    </button>
                                    <button class="booking-action-btn cancel">
                                        Cancel Booking
                                    </button>
                                ` : ''}
                                ${booking.status === 'InUse' ? `
                                    <button class="booking-action-btn report-return-btn"
                                        data-booking-id="${booking.bookingId}">
                                        Report Return
                                    </button>
                                ` : ''}

                                ${booking.status === 'ReturnReported' ? `
                                    <button class="booking-action-btn">
                                        View Return Proof
                                    </button>
                                ` : ''}

                                ${booking.status === 'Disputed' ? `
                                    <button
                                        class="booking-action-btn dispute-evidence-btn"
                                        data-booking-id="${booking.bookingId}">
                                        Submit Evidence
                                    </button>
                                ` : ''}
                            </div>

                        </div>
                    `).join('')}

                </div>
            </div>
        </div>
    `;


    document.querySelectorAll('.report-return-btn').forEach(function (button) {
    button.addEventListener('click', function () {
        const bookingId = button.dataset.bookingId;
        showReturnReportingPage(bookingId);
        });
    });


    document.querySelectorAll('.dispute-evidence-btn').forEach(function (button) {
    button.addEventListener('click', function () {
        const bookingId = button.dataset.bookingId;
        showDisputeEvidencePage(bookingId);
        });
    });

    document.querySelector('#booking-home-button').addEventListener('click', function () {
        showHomePage();
    });

    document.querySelector('#booking-dashboard-button').addEventListener('click', function () {
        showDashboardPage();
    });
}

    
function showReturnReportingPage(bookingId) {

    document.querySelector('#app').innerHTML = `
        <div class="booking-dashboard-page">

            <nav class="navbar">
                <div class="logo">CampusRent</div>

                <div class="nav-buttons">
                    <button class="login-btn" id="return-home-button">
                        Home
                    </button>

                    <button class="login-btn" id="return-bookings-button">
                        My Bookings
                    </button>
                </div>
            </nav>

            <div class="booking-dashboard-container">

                <h1>Report Equipment Return</h1>

                <p class="booking-dashboard-subtitle">
                    Upload proof that you have returned the equipment.
                </p>

                <div class="return-report-card">

                    <form id="return-report-form">

                        <label for="return-booking-id">
                            Booking ID
                        </label>

                        <input
                            type="number"
                            id="return-booking-id"
                            value="${bookingId}"
                            readonly
                        >

                        <label for="return-proof">
                            Return Proof
                        </label>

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

            </div>
        </div>
    `;

    document.querySelector('#return-home-button').addEventListener('click', function () {
        showHomePage();
    });

    document.querySelector('#return-bookings-button').addEventListener('click', function () {
        showBookingDashboardPage();
    });


    document.querySelector('#return-report-form').addEventListener('submit', async function (event) {
        event.preventDefault();

        const bookingId = document.querySelector('#return-booking-id').value;
        const proof = document.querySelector('#return-proof').files[0];

        if (!proof) {
            alert('Please select a return proof file.');
            return;
        }

        try {
            const ipfsReturnCID = await uploadFile(proof);

            const returnData = {
                bookingId: bookingId,
                ipfsReturnCID: ipfsReturnCID
            };

            console.log('Return report data prepared for Member 3:', returnData);

            alert(
                'Return proof uploaded successfully!\n\n' +
                'Booking ID: ' + bookingId + '\n' +
                'File CID: ' + ipfsReturnCID + '\n\n' +
                'Ready for smart contract integration.'
            );

        } catch (error) {
            console.error('Return proof upload error:', error);
            alert(error.message);
        }
    });

}

function showDisputeEvidencePage(bookingId) {

    document.querySelector('#app').innerHTML = `
        <div class="booking-dashboard-page">

            <nav class="navbar">
                <div class="logo">CampusRent</div>

                <div class="nav-buttons">
                    <button class="login-btn" id="dispute-home-button">
                        Home
                    </button>

                    <button class="login-btn" id="dispute-bookings-button">
                        My Bookings
                    </button>
                </div>
            </nav>

            <div class="booking-dashboard-container">

                <h1>Submit Dispute Evidence</h1>

                <p class="booking-dashboard-subtitle">
                    Upload evidence related to your equipment rental dispute.
                </p>

                <div class="return-report-card">

                    <form id="dispute-evidence-form">

                        <label for="dispute-booking-id">
                            Booking ID
                        </label>

                        <input
                            type="number"
                            id="dispute-booking-id"
                            value="${bookingId}"
                            readonly
                        >

                        <label for="dispute-description">
                            Description (Optional)
                        </label>

                        <textarea
                            id="dispute-description"
                            placeholder="Explain the dispute..."
                        ></textarea>

                        <label for="dispute-evidence">
                            Evidence File
                        </label>

                        <input
                            type="file"
                            id="dispute-evidence"
                            accept="image/*,.pdf"
                            required
                        >

                        <p class="return-file-hint">
                            Upload an image or PDF as supporting evidence.
                        </p>

                        <button type="submit" class="booking-action-btn">
                            Submit Evidence
                        </button>

                    </form>

                </div>

            </div>
        </div>
    `;

    document.querySelector('#dispute-home-button').addEventListener('click', function () {
        showHomePage();
    });

    document.querySelector('#dispute-bookings-button').addEventListener('click', function () {
        showBookingDashboardPage();
    });


    document.querySelector('#dispute-evidence-form').addEventListener('submit', async function (event) {
        event.preventDefault();

        const bookingId = document.querySelector('#dispute-booking-id').value;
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
            const ipfsEvidenceCID = await uploadFile(evidence);

            const evidenceData = {
                bookingId: bookingId,
                ipfsEvidenceCID: ipfsEvidenceCID,
                description: description
            };

            console.log('Dispute evidence data prepared for Member 3:', evidenceData);

            alert(
                'Dispute evidence uploaded successfully!\n\n' +
                'Booking ID: ' + bookingId + '\n' +
                'File CID: ' + ipfsEvidenceCID + '\n\n' +
                'Ready for smart contract integration.'
            );

        } catch (error) {
            console.error('Dispute evidence upload error:', error);
            alert(error.message);
        }
    });

}
