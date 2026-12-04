const EVEREST_ACTIVE_USER_KEY = 'everest_active_user';
const EVEREST_USERS_KEY = 'everest_temp_users';
const EVEREST_SESSION_MS = 60 * 60 * 1000;
const DASHBOARD_FALLBACK_URL = window.location.hostname.endsWith('github.io')
    ? 'https://angel99931.github.io/everest.dashboard/'   // publicado en GitHub Pages
    : '../Dashboard - Everest/index.html';                // probando en tu PC (Live Server)
const DEMO_COLOR_LIMIT = 24;
const DEMO_EMOJI_LIMIT = 24;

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
const projectQrModal = document.getElementById('projectQrModal');
const projectQrClose = document.getElementById('projectQrClose');
const projectQrBackdrop = projectQrModal ? projectQrModal.querySelector('.project-qr-backdrop') : null;
const projectQrImage = document.getElementById('projectQrImage');
const EVEREST_START_URL = 'https://angel99931.github.io/everest.start/';
let projectQrCloseTimer = null;
let projectQrCodeInstance = null;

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

    setupProjectQrModal();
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

// ===== Ventana del QR (restaurada) =====
function renderProjectQrCode() {
    if (!projectQrImage) return;

    projectQrImage.classList.remove('is-fallback');
    projectQrImage.replaceChildren();

    if (typeof window.QRCodeStyling !== 'function') {
        projectQrImage.classList.add('is-fallback');
        return;
    }

    if (!projectQrCodeInstance) {
        projectQrCodeInstance = new window.QRCodeStyling({
            width: 256,
            height: 256,
            type: 'canvas',
            data: EVEREST_START_URL,
            margin: 12,
            qrOptions: {
                errorCorrectionLevel: 'Q'
            },
            dotsOptions: {
                type: 'rounded',
                color: '#4b74f0'
            },
            cornersSquareOptions: {
                color: '#4b74f0',
                type: 'extra-rounded'
            },
            cornersDotOptions: {
                color: '#4b74f0',
                type: 'dot'
            },
            backgroundOptions: {
                color: '#ffffff'
            }
        });
    } else {
        projectQrCodeInstance.update({
            data: EVEREST_START_URL
        });
    }

    projectQrCodeInstance.append(projectQrImage);
}

function openProjectQrModal() {
    if (!projectQrModal) return;

    if (projectQrCloseTimer) {
        window.clearTimeout(projectQrCloseTimer);
        projectQrCloseTimer = null;
    }

    renderProjectQrCode();

    projectQrModal.hidden = false;
    projectQrModal.classList.remove('is-closing');
    projectQrModal.setAttribute('aria-hidden', 'false');
    projectQrTrigger?.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
}

function closeProjectQrModal() {
    if (!projectQrModal) return;

    if (projectQrCloseTimer) {
        window.clearTimeout(projectQrCloseTimer);
        projectQrCloseTimer = null;
    }

    projectQrModal.classList.add('is-closing');
    projectQrTrigger?.setAttribute('aria-expanded', 'false');

    projectQrCloseTimer = window.setTimeout(() => {
        projectQrModal.hidden = true;
        projectQrModal.classList.remove('is-closing');
        projectQrModal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        projectQrCloseTimer = null;
    }, 220);
}

function setupProjectQrModal() {
    if (!projectQrTrigger || !projectQrModal) return;

    projectQrTrigger.addEventListener('click', (event) => {
        event.preventDefault();
        openProjectQrModal();
    });

    projectQrClose?.addEventListener('click', (event) => {
        event.preventDefault();
        closeProjectQrModal();
    });

    projectQrBackdrop?.addEventListener('click', () => {
        closeProjectQrModal();
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && projectQrModal && !projectQrModal.hidden) {
            closeProjectQrModal();
        }
    });
}
