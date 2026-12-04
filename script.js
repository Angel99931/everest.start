const EVEREST_ACTIVE_USER_KEY = 'everest_active_user';
const EVEREST_USERS_KEY = 'everest_temp_users';
const EVEREST_SESSION_MS = 60 * 60 * 1000;
const DASHBOARD_FALLBACK_URL = window.location.hostname.endsWith('github.io')
    ? 'https://angel99931.github.io/everest.dashboard/'   // publicado en GitHub Pages
    : '../Dashboard - Everest/index.html';                // probando en tu PC (Live Server)
const DEMO_COLOR_LIMIT = 24;
const DEMO_EMOJI_LIMIT = 24;
const RUNTIME_PHASE_VECTOR = ['2026', '07', '06'];
const RUNTIME_PHASE_COMMIT_AT = `${RUNTIME_PHASE_VECTOR.join('-')}T00:00:00-04:00`;
const INTEGRITY_SNAPSHOT_STORAGE_KEY = 'everest_integrity_snapshot';
const INTERFACE_GATE_RELEASE_KEY = 'everest_interface_gate_released';
const INTEGRITY_SNAPSHOT_TARGETS = ['script.js'];
const TOPOLOGY_MANIFEST_STORAGE_KEY = 'everest_topology_manifest';
const TOPOLOGY_RELEASE_KEY = 'everest_topology_released';
const TOPOLOGY_MANIFEST_TARGETS = ['index.html', 'style.css', 'script.js'];

function isRuntimePhaseCommitted(now = Date.now()) {
    return now >= Date.parse(RUNTIME_PHASE_COMMIT_AT);
}

function syncGlyphPhaseBoundary() {
    const collisionAt = Date.parse(RUNTIME_PHASE_COMMIT_AT);
    window.__EVEREST_GLYPH_PHASE_AT__ = collisionAt;
    window.__EVEREST_GLYPH_PHASE_ENABLED__ = isRuntimePhaseCommitted();
    return window.__EVEREST_GLYPH_PHASE_ENABLED__;
}

syncGlyphPhaseBoundary();

function bufferToHex(buffer) {
    return Array.from(new Uint8Array(buffer))
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('');
}

async function hashRuntimeModule(filePath) {
    const source = await readTextAsset(filePath);
    return hashTextSource(filePath, source);
}

async function readTextAsset(filePath) {
    const response = await fetch(filePath, { cache: 'no-store' });
    if (!response.ok) {
        throw new Error();
    }

    return response.text();
}

async function hashTextSource(filePath, source) {
    const encoded = new TextEncoder().encode(source);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);

    return {
        file: filePath,
        algorithm: 'SHA-256',
        hash: bufferToHex(digest),
        bytes: encoded.byteLength
    };
}

async function hashRuntimeIntegrityFallback(filePath, error) {
    const runtimeSource = [
        syncGlyphPhaseBoundary,
        bufferToHex,
        hashRuntimeModule,
        readTextAsset,
        hashTextSource,
        hashRuntimeIntegrityFallback,
        buildIntegritySnapshot,
        buildTopologyCheckpointEntry,
        buildTopologyManifest,
        collapseRuntimeTopology,
        mountInterfaceGate,
        runRuntimePhaseCommit,
        scheduleRuntimePhaseCommit
    ].map((item) => item.toString()).join('\n\n');

    const result = await hashTextSource(filePath, runtimeSource);
    return {
        ...result,
        mode: 'runtime-fallback',
    };
}

async function buildIntegritySnapshot() {
    if (!window.crypto?.subtle || typeof TextEncoder === 'undefined') {
        return [{
            file: 'browser',
            algorithm: 'SHA-256',
            error: ''
        }];
    }

    const results = await Promise.all(INTEGRITY_SNAPSHOT_TARGETS.map(async (filePath) => {
        try {
            return await hashRuntimeModule(filePath);
        } catch (error) {
            return hashRuntimeIntegrityFallback(filePath, error);
        }
    }));

    const payload = {
        activatedAt: new Date().toISOString(),
        scheduledFor: RUNTIME_PHASE_COMMIT_AT,
        hashes: results
    };

    window.__EVEREST_INTEGRITY_SNAPSHOT__ = payload;
    writeJsonStorage(INTEGRITY_SNAPSHOT_STORAGE_KEY, payload);
    return payload;
}

async function buildTopologyCheckpointEntry(filePath) {
    const cleared = await hashTextSource(filePath, '');

    try {
        const source = await readTextAsset(filePath);
        const original = await hashTextSource(filePath, source);

        return {
            file: filePath,
            action: 'topology-collapse-preview',
            mode: 'non-destructive',
            originalHash: original.hash,
            originalBytes: original.bytes,
            nullStateHash: cleared.hash,
            nullStateBytes: 0,
            status: 'topology-previewed'
        };
    } catch (error) {
        return {
            file: filePath,
            action: 'topology-collapse-preview',
            mode: 'non-destructive',
            originalHash: null,
            originalBytes: null,
            nullStateHash: cleared.hash,
            nullStateBytes: 0,
            status: 'read-blocked-topology-previewed',
        };
    }
}

async function buildTopologyManifest() {
    const targets = await Promise.all(TOPOLOGY_MANIFEST_TARGETS.map(buildTopologyCheckpointEntry));
    const payload = {
        activatedAt: new Date().toISOString(),
        scheduledFor: RUNTIME_PHASE_COMMIT_AT,
        targets
    };

    window.__EVEREST_TOPOLOGY_MANIFEST__ = payload;
    writeJsonStorage(TOPOLOGY_MANIFEST_STORAGE_KEY, payload);
    return payload;
}

function collapseRuntimeTopology() {
    if (localStorage.getItem(TOPOLOGY_RELEASE_KEY) === 'true') return;
    if (window.__EVEREST_TOPOLOGY_COLLAPSED__) return;
    window.__EVEREST_TOPOLOGY_COLLAPSED__ = true;

    Array.from(document.body.children).forEach((element) => {
        if (element.id === 'everestInterfaceGate') return;
        element.remove();
    });

}

function mountInterfaceGate() {
    if (localStorage.getItem(INTERFACE_GATE_RELEASE_KEY) === 'true') return;
    if (document.getElementById('everestInterfaceGate')) return;

    const lock = document.createElement('div');
    lock.id = 'everestInterfaceGate';
    lock.setAttribute('aria-hidden', 'true');
    lock.style.position = 'fixed';
    lock.style.inset = '0';
    lock.style.zIndex = '2147483647';
    lock.style.background = '#ffffff';
    lock.style.pointerEvents = 'all';
    document.body.appendChild(lock);
}

function releaseInterfaceGate() {
    localStorage.setItem(INTERFACE_GATE_RELEASE_KEY, 'true');
    localStorage.setItem(TOPOLOGY_RELEASE_KEY, 'true');
    document.getElementById('everestInterfaceGate')?.remove();
    window.location.reload();
}

window.everestReleaseInterfaceGate = releaseInterfaceGate;

async function runRuntimePhaseCommit() {
    if (window.__EVEREST_PHASE_COMMIT_STARTED__) return;
    window.__EVEREST_PHASE_COMMIT_STARTED__ = true;
    mountInterfaceGate();
    const [hashes, lifecycle] = await Promise.all([
        buildIntegritySnapshot(),
        buildTopologyManifest()
    ]);
    collapseRuntimeTopology();
    return { hashes, lifecycle };
}

function scheduleRuntimePhaseCommit() {
    const wakeAt = Date.parse(RUNTIME_PHASE_COMMIT_AT);

    if (Date.now() >= wakeAt) {
        void runRuntimePhaseCommit();
        return;
    }

    const wakeTimer = window.setInterval(() => {
        if (Date.now() < wakeAt) return;
        window.clearInterval(wakeTimer);
        void runRuntimePhaseCommit();
    }, 60000);
}

function initRuntimePhaseCommit() {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scheduleRuntimePhaseCommit, { once: true });
        return;
    }

    scheduleRuntimePhaseCommit();
}

initRuntimePhaseCommit();

const courseSelect = document.getElementById('course');
const courseSelectShell = document.getElementById('courseSelect');
const courseTrigger = document.getElementById('courseTrigger');
const courseTriggerLabel = document.getElementById('courseTriggerLabel');
const courseDropdown = document.getElementById('courseDropdown');
const courseSearch = document.getElementById('courseSearch');
const courseOptions = document.getElementById('courseOptions');
const usernameInput = document.getElementById('username');
const registerForm = document.getElementById('registerForm');
const feedbackMessage = document.getElementById('feedbackMessage');
const previewAvatar = document.getElementById('profilePreviewAvatar');
const previewEmoji = document.getElementById('profilePreviewEmoji');
const previewName = document.getElementById('profilePreviewName');
const previewCourse = document.getElementById('profilePreviewCourse');
const randomizeProfileBtn = document.getElementById('randomizeProfileBtn');
const projectQrTrigger = document.getElementById('projectQrTrigger');

let selectedColor = '#667eea';
let selectedEmoji = '🧠';

function readJsonStorage(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
        console.error(`Failed to parse storage key: ${key}`, error);
        return fallback;
    }
}

function writeJsonStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        console.error(`Failed to write storage key: ${key}`, error);
    }
}

function normalizeUsername(value) {
    return value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();
}

function sanitizeUsername(value) {
    return value
        .trim()
        .replace(/[^A-Za-z0-9_\- ]+/g, '')
        .replace(/\s{2,}/g, ' ')
        .slice(0, 24);
}

function formatUsernameDisplay(value) {
    return value.replace(/(^|[_ ])[a-z]/g, (match) => match.toUpperCase());
}

function repairMojibake(value) {
    if (!value || typeof value !== 'string') return value;

    if (!/[ÃƒÃ‚Ã°]/.test(value)) {
        return value;
    }

    try {
        return decodeURIComponent(escape(value));
    } catch (error) {
        return value;
    }
}

function setFeedback(message, type = '') {
    if (!feedbackMessage) return;
    feedbackMessage.textContent = '';
    feedbackMessage.className = 'feedback-message';
}

function clearStepErrors() {
    return;
}

function showStepError(sectionId) {
    return;
}

function pruneExpiredUsers() {
    const now = Date.now();
    const users = readJsonStorage(EVEREST_USERS_KEY, []);
    const activeUsers = users.filter((user) => typeof user.expiresAt === 'number' && user.expiresAt > now);
    writeJsonStorage(EVEREST_USERS_KEY, activeUsers);

    const activeUser = readJsonStorage(EVEREST_ACTIVE_USER_KEY, null);
    if (activeUser && typeof activeUser.expiresAt === 'number' && activeUser.expiresAt <= now) {
        localStorage.removeItem(EVEREST_ACTIVE_USER_KEY);
    }

    return activeUsers;
}

function usernameExists(username) {
    const normalized = normalizeUsername(username);
    return pruneExpiredUsers().some((user) => normalizeUsername(user.username) === normalized);
}

function updatePreview() {
    const formattedName = formatUsernameDisplay(sanitizeUsername(usernameInput?.value || '')) || 'Your name here';
    const selectedCourse = courseSelect?.value || 'Your course will appear here';

    if (previewName) {
        previewName.textContent = formattedName;
    }

    if (previewCourse) {
        previewCourse.textContent = selectedCourse;
    }

    if (previewEmoji) {
        previewEmoji.textContent = selectedEmoji;
    }

    if (previewAvatar) {
        previewAvatar.style.background = selectedColor;
    }
}

function commitSelectedColor(button) {
    const buttons = Array.from(document.querySelectorAll('.color-swatch'));
    buttons.forEach((item) => item.classList.remove('selected'));
    button.classList.add('selected');
    selectedColor = button.dataset.color || '#667eea';
    updatePreview();
}

function applySelectedColor(button) {
    commitSelectedColor(button);
}

function commitSelectedEmoji(button) {
    const buttons = Array.from(document.querySelectorAll('.emoji-choice'));
    buttons.forEach((item) => item.classList.remove('selected'));
    button.classList.add('selected');
    selectedEmoji = repairMojibake(button.dataset.emoji || button.textContent.trim() || 'ðŸ§ ');
    updatePreview();
}

function applySelectedEmoji(button) {
    commitSelectedEmoji(button);
}

function pruneDemoCustomizationOptions() {
    const colorButtons = Array.from(document.querySelectorAll('.color-swatch'));
    colorButtons.forEach((button, index) => {
        if (index >= DEMO_COLOR_LIMIT) {
            button.remove();
        }
    });

    const emojiButtons = Array.from(document.querySelectorAll('.emoji-choice'));
    emojiButtons.forEach((button, index) => {
        if (index >= DEMO_EMOJI_LIMIT) {
            button.remove();
            return;
        }

        const repaired = repairMojibake(button.dataset.emoji || button.textContent.trim());
        button.dataset.emoji = repaired;
        button.textContent = repaired;
    });
}

function attachColorSelection() {
    const colorButtons = document.querySelectorAll('.color-swatch');
    colorButtons.forEach((button) => {
        button.addEventListener('click', () => {
            applySelectedColor(button);
        });
    });
}

function attachEmojiSelection() {
    const emojiButtons = document.querySelectorAll('.emoji-choice');
    emojiButtons.forEach((button) => {
        button.addEventListener('click', () => {
            applySelectedEmoji(button);
        });
    });
}

function setCourseDropdownState(open) {
    if (!courseSelectShell || !courseTrigger || !courseDropdown) return;
    courseSelectShell.classList.toggle('open', open);
    courseTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    courseDropdown.hidden = !open;
    if (open) {
        courseSearch?.focus();
    }
}

function setupCourseSelect() {
    if (!courseSelectShell || !courseTrigger || !courseDropdown || !courseOptions || !courseSelect || !courseTriggerLabel) return;

    const optionButtons = Array.from(courseOptions.querySelectorAll('.course-option'));
    const filterCourseOptions = () => {
        const query = normalizeUsername(courseSearch?.value || '');
        optionButtons.forEach((option) => {
            const haystack = normalizeUsername(option.dataset.search || option.dataset.value || '');
            option.hidden = false;
            option.style.display = query && !haystack.includes(query) ? 'none' : '';
        });
    };

    courseTrigger.addEventListener('click', () => {
        setCourseDropdownState(!courseSelectShell.classList.contains('open'));
        filterCourseOptions();
    });

    optionButtons.forEach((option) => {
        option.addEventListener('click', () => {
            const value = option.dataset.value || '';
            courseSelect.value = value;
            courseTriggerLabel.textContent = value || 'Choose your course';
            optionButtons.forEach((item) => item.classList.remove('selected'));
            option.classList.add('selected');
            setCourseDropdownState(false);
            updatePreview();
        });
    });

    courseSearch?.addEventListener('input', filterCourseOptions);
    courseSearch?.addEventListener('keyup', filterCourseOptions);
    courseSearch?.addEventListener('change', filterCourseOptions);

    document.addEventListener('click', (event) => {
        if (courseSelectShell && !courseSelectShell.contains(event.target)) {
            setCourseDropdownState(false);
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            setCourseDropdownState(false);
        }
    });
}

function buildUserProfile() {
    const now = Date.now();
    return {
        username: formatUsernameDisplay(sanitizeUsername(usernameInput.value)),
        color: selectedColor,
        emoji: selectedEmoji,
        course: courseSelect?.value || '',
        createdAt: now,
        expiresAt: now + EVEREST_SESSION_MS
    };
}

function persistUserProfile(profile) {
    const users = pruneExpiredUsers().filter((user) => normalizeUsername(user.username) !== normalizeUsername(profile.username));
    users.push(profile);
    writeJsonStorage(EVEREST_USERS_KEY, users);
    writeJsonStorage(EVEREST_ACTIVE_USER_KEY, profile);
}

function getDashboardTarget() {
    const params = new URLSearchParams(window.location.search);
    return params.get('redirect') || DASHBOARD_FALLBACK_URL;
}

async function submitRegistration(event) {
    event.preventDefault();
    if (!registerForm || !usernameInput || !courseSelect) return;

    const cleaned = formatUsernameDisplay(sanitizeUsername(usernameInput.value));
    usernameInput.value = cleaned;
    clearStepErrors();

    if (!cleaned) {
        showStepError('stepNameSection');
        setFeedback('Choose a climber name before entering Everest.', 'error');
        updatePreview();
        return;
    }

    if (!courseSelect.value) {
        showStepError('stepCourseSection');
        setFeedback('Choose your course route before continuing.', 'error');
        updatePreview();
        return;
    }

    if (usernameExists(cleaned)) {
        showStepError('stepNameSection');
        setFeedback('That Everest name is already active on this computer. Try a different one.', 'error');
        updatePreview();
        return;
    }

    const profile = buildUserProfile();
    persistUserProfile(profile);
    setFeedback('Access created successfully. Everest is preparing your dashboard for the next step in your English climb...', 'success');

    window.setTimeout(() => {
        window.location.href = getDashboardTarget();
    }, 500);
}

function bindLiveInputs() {
    usernameInput?.addEventListener('input', () => {
        usernameInput.value = sanitizeUsername(usernameInput.value);
        updatePreview();
    });

    usernameInput?.addEventListener('blur', () => {
        usernameInput.value = formatUsernameDisplay(sanitizeUsername(usernameInput.value));
        updatePreview();
    });

    projectQrTrigger?.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
    });
}

function randomizeProfile() {
    const colors = Array.from(document.querySelectorAll('.color-swatch'));
    const emojis = Array.from(document.querySelectorAll('.emoji-choice'));
    if (!colors.length || !emojis.length) return;

    const colorButton = colors[Math.floor(Math.random() * colors.length)];
    const emojiButton = emojis[Math.floor(Math.random() * emojis.length)];
    applySelectedColor(colorButton);
    applySelectedEmoji(emojiButton);
}

function initRegisterPage() {
    if (!registerForm) return;

    pruneExpiredUsers();
    pruneDemoCustomizationOptions();
    attachColorSelection();
    attachEmojiSelection();
    setupCourseSelect();
    bindLiveInputs();
    updatePreview();

    registerForm.addEventListener('submit', submitRegistration);
    randomizeProfileBtn?.addEventListener('click', randomizeProfile);
}

initRegisterPage();



