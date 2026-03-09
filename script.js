/* ============================================================================
   LBFSA — Logic Based File Storage Application
   Complete Client-Side Engine
   ============================================================================ */

// ============================================================================
// DATABASE LAYER (IndexedDB)
// ============================================================================
// ============================================================================
// DATABASE LAYER (IndexedDB)
// ============================================================================
class Database {
    constructor() {
        this.dbName = 'LBFSA_DB';
        this.version = 1;
        this.db = null;
    }

    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve();
            };
            request.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains('users')) {
                    const userStore = db.createObjectStore('users', { keyPath: 'id' });
                    userStore.createIndex('email', 'email', { unique: true });
                }
                if (!db.objectStoreNames.contains('files')) {
                    const fileStore = db.createObjectStore('files', { keyPath: 'id' });
                    fileStore.createIndex('owner', 'owner', { unique: false });
                    fileStore.createIndex('folder', 'folder', { unique: false });
                    fileStore.createIndex('category', 'category', { unique: false });
                }
                if (!db.objectStoreNames.contains('folders')) {
                    const folderStore = db.createObjectStore('folders', { keyPath: 'id' });
                    folderStore.createIndex('owner', 'owner', { unique: false });
                    folderStore.createIndex('parent', 'parent', { unique: false });
                }
                if (!db.objectStoreNames.contains('fileData')) {
                    db.createObjectStore('fileData', { keyPath: 'id' });
                }
            };
        });
    }

    async add(store, data) {
        return this._perfomOp(store, 'readwrite', s => s.add(data));
    }

    async put(store, data) {
        return this._perfomOp(store, 'readwrite', s => s.put(data));
    }

    async get(store, id) {
        return this._perfomOp(store, 'readonly', s => s.get(id));
    }

    async getByIndex(store, indexName, value) {
        return this._perfomOp(store, 'readonly', s => s.index(indexName).get(value));
    }

    async getAll(store) {
        return this._perfomOp(store, 'readonly', s => s.getAll());
    }

    async getAllByIndex(store, indexName, value) {
        return this._perfomOp(store, 'readonly', s => s.index(indexName).getAll(value));
    }

    async delete(store, id) {
        return this._perfomOp(store, 'readwrite', s => s.delete(id));
    }

    _perfomOp(storeName, mode, callback) {
        return new Promise((resolve, reject) => {
            const tx = this.db.transaction(storeName, mode);
            const store = tx.objectStore(storeName);
            const request = callback(store);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }
}

// ============================================================================
// AI CATEGORIZATION ENGINE
// ============================================================================
const AIEngine = {
    // ... (Keep existing AIEngine logic, lines 112-170)
    CATEGORIES: {
        'application/pdf': 'document', 'application/msword': 'document',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'document',
        'text/plain': 'document', 'text/markdown': 'document', 'application/rtf': 'document',
        'application/vnd.ms-excel': 'spreadsheet',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'spreadsheet',
        'text/csv': 'spreadsheet',
        'application/vnd.ms-powerpoint': 'presentation',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'presentation',
        'image/jpeg': 'image', 'image/png': 'image', 'image/gif': 'image',
        'image/svg+xml': 'image', 'image/webp': 'image', 'image/bmp': 'image',
        'video/mp4': 'video', 'video/webm': 'video', 'video/mpeg': 'video',
        'video/quicktime': 'video',
        'audio/mpeg': 'audio', 'audio/wav': 'audio', 'audio/ogg': 'audio',
        'audio/flac': 'audio', 'audio/aac': 'audio',
        'application/zip': 'archive', 'application/x-rar-compressed': 'archive',
        'application/gzip': 'archive', 'application/x-7z-compressed': 'archive',
        'application/javascript': 'code', 'application/json': 'code',
        'text/html': 'code', 'text/css': 'code', 'text/javascript': 'code',
        'application/xml': 'code', 'text/xml': 'code',
    },

    CODE_EXT: {
        '.js': ['javascript'], '.jsx': ['react'], '.ts': ['typescript'],
        '.tsx': ['react', 'typescript'], '.py': ['python'], '.java': ['java'],
        '.cpp': ['c++'], '.c': ['c'], '.cs': ['c#'], '.rb': ['ruby'],
        '.go': ['golang'], '.rs': ['rust'], '.php': ['php'], '.swift': ['swift'],
        '.kt': ['kotlin'], '.dart': ['dart'], '.sql': ['sql'],
        '.sh': ['shell'], '.html': ['html'], '.css': ['css'],
        '.json': ['json'], '.xml': ['xml'], '.yaml': ['yaml'], '.yml': ['yaml'],
        '.md': ['markdown'],
    },

    ICONS: {
        document: '📄', image: '🖼️', video: '🎬', audio: '🎵',
        code: '💻', archive: '📦', spreadsheet: '📊', presentation: '📽️', other: '📁',
    },

    COLORS: {
        document: '#60a5fa', image: '#f472b6', video: '#fb923c', audio: '#a78bfa',
        code: '#34d399', archive: '#fbbf24', spreadsheet: '#2dd4bf', presentation: '#f97316', other: '#94a3b8',
    },

    categorize(mimeType, fileName) {
        const ext = '.' + fileName.split('.').pop().toLowerCase();
        let category = this.CATEGORIES[mimeType] || 'other';
        const tags = [category];

        if (category === 'other' && this.CODE_EXT[ext]) category = 'code';
        if (this.CODE_EXT[ext]) tags.push(...this.CODE_EXT[ext]);

        if (['image', 'video'].includes(category)) tags.push('media');
        if (['document', 'spreadsheet', 'presentation'].includes(category)) tags.push('office');
        if (ext.length > 1) tags.push(ext.substring(1));

        return { category, tags: [...new Set(tags)] };
    }
};

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================
async function hashPassword(password) {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024, sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function formatDate(dateStr) {
    if (!dateStr) return 'N/A';
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now - d;
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return Math.floor(diff / 60000) + 'm ago';
    if (diff < 86400000) return Math.floor(diff / 3600000) + 'h ago';
    if (diff < 604800000) return Math.floor(diff / 86400000) + 'd ago';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

function readFileAsText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsText(file);
    });
}

// ============================================================================
// APP STATE
// ============================================================================
const db = new Database();
let currentUser = null;
let currentFolder = null;
let currentView = 'home';
let viewMode = 'grid'; // grid | list
let renameType = null;
let renameTarget = null;


// ============================================================================
// PARTICLE BACKGROUND
// ============================================================================
function initParticles() {
    const canvas = document.getElementById('particleCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let particles = [];
    const PARTICLE_COUNT = 60;

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    class Particle {
        constructor() { this.reset(); }
        reset() {
            this.x = Math.random() * canvas.width;
            this.y = Math.random() * canvas.height;
            this.size = Math.random() * 2 + 0.5;
            this.speedX = (Math.random() - 0.5) * 0.3;
            this.speedY = (Math.random() - 0.5) * 0.3;
            this.opacity = Math.random() * 0.4 + 0.1;
            this.hue = Math.random() * 60 + 230; // purple-blue range
        }
        update() {
            this.x += this.speedX;
            this.y += this.speedY;
            if (this.x < 0 || this.x > canvas.width || this.y < 0 || this.y > canvas.height) this.reset();
        }
        draw() {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
            ctx.fillStyle = `hsla(${this.hue}, 70%, 70%, ${this.opacity})`;
            ctx.fill();
            // Glow
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size * 3, 0, Math.PI * 2);
            ctx.fillStyle = `hsla(${this.hue}, 70%, 70%, ${this.opacity * 0.15})`;
            ctx.fill();
        }
    }

    for (let i = 0; i < PARTICLE_COUNT; i++) particles.push(new Particle());

    // Draw connections
    function drawConnections() {
        for (let i = 0; i < particles.length; i++) {
            for (let j = i + 1; j < particles.length; j++) {
                const dx = particles[i].x - particles[j].x;
                const dy = particles[i].y - particles[j].y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 150) {
                    ctx.beginPath();
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(particles[j].x, particles[j].y);
                    ctx.strokeStyle = `rgba(99, 102, 241, ${0.06 * (1 - dist / 150)})`;
                    ctx.lineWidth = 0.5;
                    ctx.stroke();
                }
            }
        }
    }

    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach(p => { p.update(); p.draw(); });
        drawConnections();
        requestAnimationFrame(animate);
    }
    animate();
}

// ============================================================================
// TOAST NOTIFICATIONS
// ============================================================================
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icons = { success: '✓', error: '✗', info: 'ℹ' };
    toast.innerHTML = `<span>${icons[type] || 'ℹ'}</span><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ============================================================================
// AUTH FUNCTIONS
// ============================================================================
function showLogin() {
    document.getElementById('loginForm').classList.remove('hidden');
    document.getElementById('signupForm').classList.add('hidden');
}

function showSignup() {
    document.getElementById('loginForm').classList.add('hidden');
    document.getElementById('signupForm').classList.remove('hidden');
}

async function handleSignup() {
    const username = document.getElementById('signupUsername').value.trim();
    const email = document.getElementById('signupEmail').value.trim();
    const password = document.getElementById('signupPassword').value;
    const errorEl = document.getElementById('signupError');

    if (!username || !email || !password) {
        errorEl.textContent = 'All fields are required';
        errorEl.classList.remove('hidden');
        return;
    }
    if (password.length < 6) {
        errorEl.textContent = 'Password must be at least 6 characters';
        errorEl.classList.remove('hidden');
        return;
    }

    try {
        const existing = await db.getByIndex('users', 'email', email);
        if (existing) {
            errorEl.textContent = 'Email already registered';
            errorEl.classList.remove('hidden');
            return;
        }

        const hashedPassword = await hashPassword(password);
        const user = {
            id: generateId(),
            username,
            email,
            password: hashedPassword,
            role: email === 'admin123@gmail.com' ? 'admin' : 'user',
            storageUsed: 0,
            storageLimit: 16106127360, // 15 GB
            createdAt: new Date().toISOString(),
        };

        await db.add('users', user);
        currentUser = user;
        localStorage.setItem('lbfsa_session', user.id);
        showToast('Account created successfully!', 'success');
        enterApp();
    } catch (err) {
        errorEl.textContent = 'Registration failed. Try again.';
        errorEl.classList.remove('hidden');
    }
}

async function handleLogin() {
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    const errorEl = document.getElementById('loginError');

    if (!email || !password) {
        errorEl.textContent = 'All fields are required';
        errorEl.classList.remove('hidden');
        return;
    }

    try {
        const user = await db.getByIndex('users', 'email', email);
        if (!user) {
            errorEl.textContent = 'Invalid email or password';
            errorEl.classList.remove('hidden');
            return;
        }

        const hashed = await hashPassword(password);
        if (user.password !== hashed) {
            errorEl.textContent = 'Invalid email or password';
            errorEl.classList.remove('hidden');
            return;
        }

        currentUser = user;
        localStorage.setItem('lbfsa_session', user.id);
        showToast('Welcome back, ' + user.username + '!', 'success');
        enterApp();
    } catch (err) {
        errorEl.textContent = 'Login failed. Try again.';
        errorEl.classList.remove('hidden');
    }
}

async function handleLogout() {
    localStorage.removeItem('lbfsa_session');
    currentUser = null;
    document.getElementById('appScreen').classList.add('hidden');
    document.getElementById('authScreen').classList.remove('hidden');
    document.getElementById('loginEmail').value = '';
    document.getElementById('loginPassword').value = '';
    toggleProfileDropdown(true);
    showToast('Signed out successfully', 'info');
}

async function checkSession() {
    const sessionId = localStorage.getItem('lbfsa_session');
    if (sessionId) {
        const user = await db.get('users', sessionId);
        if (user) {
            currentUser = user;
            enterApp();
            return;
        }
    }
    document.getElementById('authScreen').classList.remove('hidden');
    initParticles();
}

// ============================================================================
// ENTER APP
// ============================================================================
function enterApp() {
    document.getElementById('authScreen').classList.add('hidden');
    document.getElementById('appScreen').classList.remove('hidden');

    // Set profile info
    const initial = currentUser.username.charAt(0).toUpperCase();
    document.getElementById('userAvatar').textContent = initial;
    document.getElementById('profileName').textContent = currentUser.username;
    document.getElementById('dropdownAvatar').textContent = initial;
    document.getElementById('dropdownName').textContent = currentUser.username;
    document.getElementById('dropdownEmail').textContent = currentUser.email;
    document.getElementById('roleBadge').textContent = currentUser.role;

    // Show admin link if admin
    document.getElementById('adminNavLink').style.display = currentUser.role === 'admin' ? 'flex' : 'none';

    switchView('home');
}

// ============================================================================
// NAVIGATION
// ============================================================================
function switchView(view) {
    currentView = view;
    currentFolder = null;

    // Update nav links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.toggle('active', link.dataset.view === view);
    });

    // Hide all views
    document.querySelectorAll('.view-panel').forEach(panel => panel.classList.add('hidden'));

    // Show target
    const viewMap = {
        home: 'homeView', files: 'filesView',
        categories: 'categoriesView', starred: 'starredView', admin: 'adminView',
    };
    const target = document.getElementById(viewMap[view]);
    if (target) target.classList.remove('hidden');

    // Set title
    const titles = {
        home: 'Home', files: 'My Files',
        categories: 'Categories', starred: 'Starred', admin: 'Admin Panel',
    };
    document.getElementById('viewTitle').textContent = titles[view] || 'Home';
    updateBreadcrumb();

    // Load view data
    if (view === 'home') loadDashboard();
    else if (view === 'files') loadFiles();
    else if (view === 'shared') loadSharedFiles();
    else if (view === 'categories') loadCategories();
    else if (view === 'starred') loadStarredFiles();
    else if (view === 'admin') loadAdminPanel();

    // Close sidebar on mobile
    if (window.innerWidth <= 768) closeSidebar();
}

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    sidebar.classList.toggle('open');
    let overlay = document.querySelector('.sidebar-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'sidebar-overlay';
        overlay.onclick = closeSidebar;
        document.body.appendChild(overlay);
    }
    overlay.classList.toggle('active', sidebar.classList.contains('open'));
}

function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    const overlay = document.querySelector('.sidebar-overlay');
    if (overlay) overlay.classList.remove('active');
}

function toggleProfileDropdown(forceClose) {
    const dd = document.getElementById('profileDropdown');
    if (forceClose === true) { dd.classList.add('hidden'); return; }
    dd.classList.toggle('hidden');
}

// Close dropdown on outside click
document.addEventListener('click', (e) => {
    const menu = document.getElementById('profileMenu');
    if (menu && !menu.contains(e.target)) {
        document.getElementById('profileDropdown').classList.add('hidden');
    }
});

function toggleViewMode() {
    viewMode = viewMode === 'grid' ? 'list' : 'grid';
    document.querySelectorAll('.file-grid').forEach(grid => {
        grid.classList.toggle('list-view', viewMode === 'list');
    });
}

// ============================================================================
// BREADCRUMB
// ============================================================================
async function updateBreadcrumb() {
    const bc = document.getElementById('breadcrumb');
    let html = `<a href="#" onclick="navigateToRoot(); return false;">Home</a>`;

    if (currentView === 'files' && currentFolder) {
        const path = await getFolderPath(currentFolder);
        path.forEach((folder, i) => {
            html += `<span class="breadcrumb-sep">›</span>`;
            if (i === path.length - 1) {
                html += `<span class="breadcrumb-current">${escapeHtml(folder.name)}</span>`;
            } else {
                html += `<a href="#" onclick="navigateToFolder('${folder.id}'); return false;">${escapeHtml(folder.name)}</a>`;
            }
        });
    } else if (currentView !== 'home') {
        const titles = { files: 'My Files', categories: 'Categories', starred: 'Starred', admin: 'Admin' };
        html += `<span class="breadcrumb-sep">›</span><span class="breadcrumb-current">${titles[currentView] || ''}</span>`;
    }

    bc.innerHTML = html;
}

async function getFolderPath(folderId) {
    const path = [];
    let current = folderId;
    while (current) {
        const folder = await db.get('folders', current);
        if (!folder) break;
        path.unshift(folder);
        current = folder.parent;
    }
    return path;
}

function navigateToRoot() {
    if (currentView === 'files') {
        currentFolder = null;
        loadFiles();
        updateBreadcrumb();
    } else {
        switchView('home');
    }
}

function navigateToFolder(folderId) {
    currentFolder = folderId;
    if (currentView !== 'files') switchView('files');
    else { loadFiles(); updateBreadcrumb(); }
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// ============================================================================
// DASHBOARD
// ============================================================================
async function loadDashboard() {
    const files = await db.getAllByIndex('files', 'owner', currentUser.id);
    const folders = await db.getAllByIndex('folders', 'owner', currentUser.id);

    const totalSize = files.reduce((sum, f) => sum + f.size, 0);

    document.getElementById('statTotalFiles').textContent = files.length;
    document.getElementById('statTotalFolders').textContent = folders.length;
    document.getElementById('statStorage').textContent = formatFileSize(totalSize);

    // Storage bar
    const pct = Math.min((totalSize / currentUser.storageLimit) * 100, 100);
    document.getElementById('storageBarFill').style.width = pct + '%';
    document.getElementById('storageText').textContent =
        formatFileSize(totalSize) + ' / ' + formatFileSize(currentUser.storageLimit);

    // Categories
    const catCounts = {};
    files.forEach(f => { catCounts[f.category] = (catCounts[f.category] || 0) + 1; });

    const catGrid = document.getElementById('categoriesGrid');
    catGrid.innerHTML = Object.entries(AIEngine.ICONS).map(([cat, icon]) => `
    <div class="category-card" onclick="filterByCategory('${cat}')">
      <div class="category-icon" style="background:${AIEngine.COLORS[cat]}22; color:${AIEngine.COLORS[cat]}">${icon}</div>
      <div class="category-name">${cat.charAt(0).toUpperCase() + cat.slice(1)}</div>
      <div class="category-count">${catCounts[cat] || 0} files</div>
    </div>
  `).join('');

    // Recent files
    const recent = files.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 8);
    document.getElementById('recentFiles').innerHTML = recent.map(f => renderFileCard(f)).join('');
    document.getElementById('recentFiles').classList.toggle('list-view', viewMode === 'list');
}

function filterByCategory(cat) {
    switchView('categories');
    setTimeout(() => {
        const btns = document.querySelectorAll('.category-filter-btn');
        btns.forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
        loadCategoryFiles(cat);
    }, 50);
}

// ============================================================================
// FILE OPERATIONS
// ============================================================================
async function loadFiles() {
    const folderId = currentFolder;
    const folders = (await db.getAllByIndex('folders', 'owner', currentUser.id))
        .filter(f => (f.parent || null) === folderId);
    const files = (await db.getAllByIndex('files', 'owner', currentUser.id))
        .filter(f => (f.folder || null) === folderId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    // Render folders
    const foldersContainer = document.getElementById('foldersContainer');
    foldersContainer.innerHTML = folders.map(f => `
    <div class="folder-card" ondblclick="navigateToFolder('${f.id}')">
      <span class="folder-icon" style="color:${f.color || '#6366f1'}">📂</span>
      <span class="folder-name">${escapeHtml(f.name)}</span>
      <div class="folder-actions">
        <button class="folder-action-btn" onclick="event.stopPropagation(); showRenameModal('${f.id}', 'folder', '${escapeHtml(f.name)}')" title="Rename">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
        <button class="folder-action-btn" onclick="event.stopPropagation(); deleteFolder('${f.id}')" title="Delete">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    </div>
  `).join('');

    // Render files
    const filesContainer = document.getElementById('filesContainer');
    filesContainer.innerHTML = files.map(f => renderFileCard(f)).join('');
    filesContainer.classList.toggle('list-view', viewMode === 'list');

    // Empty state
    document.getElementById('emptyState').classList.toggle('hidden', folders.length > 0 || files.length > 0);
}

function renderFileCard(file) {
    const icon = AIEngine.ICONS[file.category] || '📁';
    const color = AIEngine.COLORS[file.category] || '#94a3b8';
    const isImage = file.category === 'image';
    const starClass = file.isStarred ? 'star-active' : '';

    let preview = `<span class="file-type-icon">${icon}</span>`;
    if (isImage && file.thumbnail) {
        preview = `<img src="${file.thumbnail}" alt="${escapeHtml(file.originalName)}" loading="lazy">`;
    }

    const tags = (file.tags || []).slice(0, 3).map(t =>
        `<span class="file-tag" style="background:${color}22; color:${color}">${t}</span>`
    ).join('');

    return `
    <div class="file-card" onclick="previewFile('${file.id}')">
      <div class="file-card-preview">${preview}</div>
      <div class="file-card-body">
        <div class="file-card-name" title="${escapeHtml(file.originalName)}">${escapeHtml(file.originalName)}</div>
        <div class="file-card-meta">
          <span>${formatFileSize(file.size)}</span>
          <span>${formatDate(file.createdAt)}</span>
        </div>
        <div class="file-card-tags">${tags}</div>
      </div>
      <div class="file-card-actions">
        <button class="file-action-btn ${starClass}" onclick="event.stopPropagation(); toggleStar('${file.id}')" title="Star">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="${file.isStarred ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        </button>
        <button class="file-action-btn" onclick="event.stopPropagation(); copyFileLink('${file.id}')" title="Copy Link">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
        </button>
        <button class="file-action-btn" onclick="event.stopPropagation(); showRenameModal('${file.id}', 'file', '${escapeHtml(file.originalName).replace(/'/g, "\\'")}')" title="Rename">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
        <button class="file-action-btn" onclick="event.stopPropagation(); downloadFile('${file.id}')" title="Download">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
        </button>
        <button class="file-action-btn" onclick="event.stopPropagation(); deleteFile('${file.id}')" title="Delete">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    </div>\`;`;
}

// ============================================================================
// FILE UPLOAD
// ============================================================================

async function handleFileUpload(filesList) {
    if (!filesList || filesList.length === 0) return;
    const progress = document.getElementById('uploadProgress');
    const progressText = document.getElementById('uploadProgressText');
    progress.classList.remove('hidden');

    for (let i = 0; i < filesList.length; i++) {
        const file = filesList[i];
        progressText.textContent = `Uploading ${i + 1}/${filesList.length}: ${file.name}`;

        try {
            const { category, tags } = AIEngine.categorize(file.type, file.name);
            const dataUrl = await readFileAsDataURL(file);

            const fileId = generateId();
            const fileRecord = {
                id: fileId,
                originalName: file.name,
                mimeType: file.type,
                size: file.size,
                owner: currentUser.id,
                folder: currentFolder || null,
                category,
                tags,
                isStarred: false,
                sharedWith: [],
                createdAt: new Date().toISOString(),
            };

            await db.add('files', fileRecord);
            await db.put('fileData', { id: fileId, data: dataUrl });

            // Update user storage
            currentUser.storageUsed += file.size;
            await db.put('users', currentUser);
        } catch (err) {
            console.error(err);
            showToast(`Failed to upload ${file.name}`, 'error');
        }
    }

    progress.classList.add('hidden');
    showToast(`${filesList.length} file(s) uploaded with AI categorization`, 'success');

    // Reset file input
    document.getElementById('fileInput').value = '';

    // Refresh
    refreshCurrentView();
}

// Drag and drop
function handleDragOver(e) {
    e.preventDefault();
    e.currentTarget.classList.add('drag-over');
}

function handleDragLeave(e) {
    e.currentTarget.classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    e.currentTarget.classList.remove('drag-over');
    handleFileUpload(e.dataTransfer.files);
}

// Global drag-and-drop for files view
document.addEventListener('dragover', (e) => {
    if (currentView === 'files' && currentUser) e.preventDefault();
});

document.addEventListener('drop', (e) => {
    if (currentView === 'files' && currentUser) {
        e.preventDefault();
        if (e.dataTransfer.files.length > 0) handleFileUpload(e.dataTransfer.files);
    }
});

// ============================================================================
// FILE ACTIONS
// ============================================================================
async function toggleStar(fileId) {
    const file = await db.get('files', fileId);
    if (file) {
        file.isStarred = !file.isStarred;
        await db.put('files', file);
        showToast(file.isStarred ? 'File starred' : 'Star removed', 'info');
        refreshCurrentView();
    }
}

async function deleteFile(fileId) {
    if (!confirm('Delete this file?')) return;
    const file = await db.get('files', fileId);
    if (file) {
        await db.delete('files', fileId);
        await db.delete('fileData', fileId);
        currentUser.storageUsed = Math.max(0, currentUser.storageUsed - file.size);
        await db.put('users', currentUser);
        showToast('File deleted', 'success');
        refreshCurrentView();
    }
}

async function downloadFile(fileId) {
    const file = await db.get('files', fileId);
    const data = await db.get('fileData', fileId);
    if (file && data) {
        const a = document.createElement('a');
        a.href = data.data;
        a.download = file.originalName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        showToast('Downloading ' + file.originalName, 'info');
    }
}

function copyFileLink(fileId) {
    const url = new URL(window.location.href);
    url.searchParams.set('fileId', fileId);
    const link = url.toString();

    navigator.clipboard.writeText(link).then(() => {
        showToast('File link copied to clipboard!', 'success');
    }).catch(err => {
        showToast('Failed to copy link', 'error');
    });
}

async function previewFile(fileId) {
    const file = await db.get('files', fileId);
    const data = await db.get('fileData', fileId);
    if (!file || !data) return;

    document.getElementById('previewTitle').textContent = file.originalName;
    const body = document.getElementById('previewBody');
    const meta = document.getElementById('previewMeta');

    meta.innerHTML = `${formatFileSize(file.size)} · ${file.mimeType} · ${formatDate(file.createdAt)}`;
    document.getElementById('previewDownloadBtn').onclick = () => downloadFile(fileId);

    const url = data.data;

    if (file.category === 'image') {
        body.innerHTML = `<img class="preview-image" src="${url}" alt="${escapeHtml(file.originalName)}">`;
    } else if (file.category === 'video') {
        body.innerHTML = `<video class="preview-video" controls src="${url}"></video>`;
    } else if (file.category === 'audio') {
        body.innerHTML = `<audio controls src="${url}" style="width:100%; margin-top:20px;"></audio>`;
    } else if (file.mimeType === 'application/pdf') {
        body.innerHTML = `<iframe src="${url}" style="width:100%;height:400px;border:none;border-radius:8px;"></iframe>`;
    } else if ((file.category === 'document' || file.category === 'code') && file.mimeType.startsWith('text')) {
        try {
            const text = atob(url.split(',')[1]);
            body.innerHTML = `<pre class="preview-text">${escapeHtml(text)}</pre>`;
        } catch {
            body.innerHTML = `<div class="preview-unsupported"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg><p>Preview not available</p></div>`;
        }
    } else {
        body.innerHTML = `<div class="preview-unsupported"><svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg><p>Preview not available for this file type</p><span>Download to view</span></div>`;
    }

    document.getElementById('previewModal').classList.remove('hidden');
}


// ============================================================================
// FOLDER OPERATIONS
// ============================================================================
function showNewFolderModal() {
    document.getElementById('folderNameInput').value = '';
    document.getElementById('newFolderModal').classList.remove('hidden');
    setTimeout(() => document.getElementById('folderNameInput').focus(), 100);
}

async function createFolder() {
    const name = document.getElementById('folderNameInput').value.trim();
    if (!name) { showToast('Folder name is required', 'error'); return; }

    const folder = {
        id: generateId(),
        name,
        parent: currentFolder || null,
        owner: currentUser.id,
        color: '#6366f1',
        createdAt: new Date().toISOString(),
    };

    await db.add('folders', folder);
    closeModal('newFolderModal');
    showToast('Folder created', 'success');
    refreshCurrentView();
}

async function deleteFolder(folderId) {
    if (!confirm('Delete this folder? Files inside will be moved to root.')) return;

    // Move files to root
    const files = await db.getAllByIndex('files', 'folder', folderId);
    for (const f of files) {
        f.folder = null;
        await db.put('files', f);
    }

    // Delete subfolders recursively
    const subfolders = await db.getAllByIndex('folders', 'parent', folderId);
    for (const sf of subfolders) {
        await deleteFolder(sf.id);
    }

    await db.delete('folders', folderId);
    showToast('Folder deleted', 'success');
    refreshCurrentView();
}

// ============================================================================
// RENAME
// ============================================================================
function showRenameModal(id, type, currentName) {
    renameTarget = id;
    renameType = type;
    document.getElementById('renameInput').value = currentName;
    document.getElementById('renameModal').classList.remove('hidden');
    setTimeout(() => document.getElementById('renameInput').focus(), 100);
}

async function confirmRename() {
    const newName = document.getElementById('renameInput').value.trim();
    if (!newName) { showToast('Name is required', 'error'); return; }

    if (renameType === 'file') {
        const file = await db.get('files', renameTarget);
        if (file) { file.originalName = newName; await db.put('files', file); }
    } else {
        const folder = await db.get('folders', renameTarget);
        if (folder) { folder.name = newName; await db.put('folders', folder); }
    }

    closeModal('renameModal');
    showToast('Renamed successfully', 'success');
    refreshCurrentView();
}

// ============================================================================
// CATEGORIES
// ============================================================================
async function loadCategories() {
    const cats = Object.keys(AIEngine.ICONS);
    const filterContainer = document.getElementById('categoryFilters');
    filterContainer.innerHTML = `
    <button class="category-filter-btn active" data-cat="all" onclick="loadCategoryFiles('all'); setActiveCat(this)">All</button>
    ${cats.map(c => `<button class="category-filter-btn" data-cat="${c}" onclick="loadCategoryFiles('${c}'); setActiveCat(this)">${AIEngine.ICONS[c]} ${c.charAt(0).toUpperCase() + c.slice(1)}</button>`).join('')}
  `;
    loadCategoryFiles('all');
}

function setActiveCat(btn) {
    document.querySelectorAll('.category-filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

async function loadCategoryFiles(cat) {
    const files = await db.getAllByIndex('files', 'owner', currentUser.id);
    const filtered = cat === 'all' ? files : files.filter(f => f.category === cat);
    const container = document.getElementById('categoryFiles');
    container.innerHTML = filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(f => renderFileCard(f)).join('');
    container.classList.toggle('list-view', viewMode === 'list');
}

// ============================================================================
// STARRED
// ============================================================================
async function loadStarredFiles() {
    const files = (await db.getAllByIndex('files', 'owner', currentUser.id)).filter(f => f.isStarred);
    const container = document.getElementById('starredFiles');
    container.innerHTML = files.map(f => renderFileCard(f)).join('');
    container.classList.toggle('list-view', viewMode === 'list');
    document.getElementById('starredEmpty').classList.toggle('hidden', files.length > 0);
}

// ============================================================================
// SEARCH
// ============================================================================
async function handleSearch(query) {
    const sugEl = document.getElementById('searchSuggestions');
    if (!query || query.length < 2) { sugEl.classList.add('hidden'); return; }

    const q = query.toLowerCase();
    const files = await db.getAllByIndex('files', 'owner', currentUser.id);
    const results = files.filter(f =>
        f.originalName.toLowerCase().includes(q) ||
        (f.tags || []).some(t => t.toLowerCase().includes(q)) ||
        f.category.toLowerCase().includes(q)
    ).slice(0, 6);

    if (results.length === 0) { sugEl.classList.add('hidden'); return; }

    sugEl.innerHTML = results.map(f =>
        `<div class="suggestion-item" onclick="previewFile('${f.id}'); document.getElementById('searchSuggestions').classList.add('hidden');">
      ${AIEngine.ICONS[f.category] || '📁'} ${escapeHtml(f.originalName)}
      <span style="float:right; font-size:0.75rem; color:var(--text-muted)">${f.category}</span>
    </div>`
    ).join('');
    sugEl.classList.remove('hidden');
}

// Close suggestions on outside click
document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-container')) {
        document.getElementById('searchSuggestions').classList.add('hidden');
    }
});

// ============================================================================
// ADMIN PANEL
// ============================================================================
async function loadAdminPanel() {
    if (currentUser.role !== 'admin') return;

    const users = await db.getAll('users');
    const allFiles = await db.getAll('files');
    const allFolders = await db.getAll('folders');
    const totalSize = allFiles.reduce((sum, f) => sum + f.size, 0);

    document.getElementById('adminStats').innerHTML = `
    <div class="stat-card glass-card">
      <div class="stat-icon stat-icon-blue"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></div>
      <div><p class="stat-value">${users.length}</p><p class="stat-label">Users</p></div>
    </div>
    <div class="stat-card glass-card">
      <div class="stat-icon stat-icon-purple"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg></div>
      <div><p class="stat-value">${allFiles.length}</p><p class="stat-label">Files</p></div>
    </div>
    <div class="stat-card glass-card">
      <div class="stat-icon stat-icon-green"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div>
      <div><p class="stat-value">${formatFileSize(totalSize)}</p><p class="stat-label">Total Storage</p></div>
    </div>
  `;

    const tbody = document.getElementById('adminUsersBody');
    let rows = '';
    for (const u of users) {
        const userFiles = allFiles.filter(f => f.owner === u.id);
        rows += `<tr>
      <td><div style="display:flex;align-items:center;gap:10px;">
        <div class="avatar" style="width:28px;height:28px;font-size:0.75rem;">${u.username.charAt(0).toUpperCase()}</div>
        ${escapeHtml(u.username)}
      </div></td>
      <td>${escapeHtml(u.email)}</td>
      <td><span class="role-badge">${u.role}</span></td>
      <td>${userFiles.length}</td>
      <td>${formatDate(u.createdAt)}</td>
      <td>
        ${u.id !== currentUser.id ? `
          <button class="btn btn-sm btn-ghost" onclick="toggleUserRole('${u.id}')">${u.role === 'admin' ? 'Demote' : 'Promote'}</button>
          <button class="btn btn-sm btn-danger" onclick="deleteUser('${u.id}')">Delete</button>
        ` : '<span style="color:var(--text-muted)">You</span>'}
      </td>
    </tr>`;
    }
    tbody.innerHTML = rows;
}

async function toggleUserRole(userId) {
    const user = await db.get('users', userId);
    if (user) {
        user.role = user.role === 'admin' ? 'user' : 'admin';
        await db.put('users', user);
        showToast(`${user.username} is now ${user.role}`, 'success');
        loadAdminPanel();
    }
}

async function deleteUser(userId) {
    if (!confirm('Delete this user and all their data?')) return;
    const files = await db.getAllByIndex('files', 'owner', userId);
    for (const f of files) {
        await db.delete('files', f.id);
        await db.delete('fileData', f.id);
    }
    const folders = await db.getAllByIndex('folders', 'owner', userId);
    for (const f of folders) await db.delete('folders', f.id);
    await db.delete('users', userId);
    showToast('User deleted', 'success');
    loadAdminPanel();
}

// ============================================================================
// MODAL HELPERS
// ============================================================================
function closeModal(modalId, event) {
    if (event && event.target !== event.currentTarget) return;
    document.getElementById(modalId).classList.add('hidden');
}

// ============================================================================
// REFRESH
// ============================================================================
function refreshCurrentView() {
    if (currentView === 'home') loadDashboard();
    else if (currentView === 'files') loadFiles();
    else if (currentView === 'categories') loadCategories();
    else if (currentView === 'starred') loadStarredFiles();
    else if (currentView === 'admin') loadAdminPanel();
}



// ============================================================================
// INITIALIZATION
// ============================================================================
async function init() {
    initParticles();
    await db.init();
    await checkSession();

    // Check for fileId in URL
    const urlParams = new URLSearchParams(window.location.search);
    const fileId = urlParams.get('fileId');
    if (fileId && currentUser) {
        previewFile(fileId);
    }
}

init();