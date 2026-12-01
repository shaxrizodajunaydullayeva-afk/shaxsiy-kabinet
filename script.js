const USERS_KEY = 'shaxsiy_kabinet_foydalanuvchilar';
const SESSION_KEY = 'shaxsiy_kabinet_joriy_foydalanuvchi';
const REMEMBER_KEY = 'shaxsiy_kabinet_eslab_qolish';

const authView = document.querySelector('#auth-view');
const profileView = document.querySelector('#profile-view');
const registerForm = document.querySelector('#register-form');
const loginForm = document.querySelector('#login-form');
const resetForm = document.querySelector('#reset-form');
const toast = document.querySelector('#toast');
let currentUserId = null;
let toastTimer;

function readUsers() {
  try {
    const saved = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    showToast('Saqlangan hisob ma’lumotlarini o‘qib bo‘lmadi.');
    return [];
  }
}

function saveUsers(users) {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    return true;
  } catch {
    showToast('Ma’lumotlarni saqlab bo‘lmadi. Brauzer xotirasi to‘la bo‘lishi mumkin.');
    return false;
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 3600);
}

function setError(id, message) {
  document.querySelector(`#${id}`).textContent = message;
}

function clearErrors() {
  document.querySelectorAll('.form-error').forEach((item) => { item.textContent = ''; });
}

function normalizeEmail(email) {
  return email.trim().toLocaleLowerCase();
}

function normalizePhone(phone) {
  return phone.replace(/\D/g, '');
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function isValidPhone(phone) {
  return /^(998)?\d{9}$/.test(normalizePhone(phone));
}

function validatePassword(password) {
  return password.length >= 8;
}

function createSalt() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password, salt) {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Ushbu brauzer parolni xavfsiz saqlashni qo‘llab-quvvatlamaydi.');
  }
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function setMode(mode) {
  const isRegister = mode === 'register';
  const isLogin = mode === 'login';
  registerForm.classList.toggle('hidden', !isRegister);
  loginForm.classList.toggle('hidden', !isLogin);
  resetForm.classList.toggle('hidden', mode !== 'reset');
  document.querySelector('#register-tab').classList.toggle('active', isRegister);
  document.querySelector('#login-tab').classList.toggle('active', isLogin);
  document.querySelector('#register-tab').setAttribute('aria-selected', String(isRegister));
  document.querySelector('#login-tab').setAttribute('aria-selected', String(isLogin));
  document.querySelector('#form-kicker').textContent = isRegister ? 'YANGI HISOB' : isLogin ? 'XUSH KELIBSIZ' : 'HISOBNI TIKLASH';
  document.querySelector('#form-title').textContent = isRegister ? 'Xush kelibsiz!' : isLogin ? 'Yana ko‘rishganimizdan xursandmiz!' : 'Yangi parol belgilang';
  document.querySelector('#form-description').textContent = isRegister
    ? 'Hisobingizni yaratish uchun ma’lumotlarni kiriting.'
    : isLogin ? 'Shaxsiy kabinetingizga kirish uchun ma’lumotlaringizni kiriting.' : 'Hisobingiz elektron pochtasini kiriting va yangi parol yarating.';
  clearErrors();
}

function showProfile(user) {
  if (!user) return;
  currentUserId = user.id;
  authView.classList.add('hidden');
  profileView.classList.remove('hidden');
  document.querySelector('#profile-name').textContent = user.name;
  document.querySelector('#profile-email').textContent = user.email;
  document.querySelector('#profile-avatar').textContent = user.name.trim().charAt(0).toLocaleUpperCase();
  document.querySelector('#profile-name-input').value = user.name;
  document.querySelector('#profile-email-input').value = user.email;
  document.querySelector('#profile-phone-input').value = user.phone;
  clearErrors();
}

function showAuth(mode = 'register') {
  currentUserId = null;
  profileView.classList.add('hidden');
  authView.classList.remove('hidden');
  setMode(mode);
}

function findCurrentUser() {
  return readUsers().find((user) => user.id === currentUserId);
}

async function register(event) {
  event.preventDefault();
  clearErrors();
  const name = document.querySelector('#register-name').value.trim().replace(/\s+/g, ' ');
  const email = normalizeEmail(document.querySelector('#register-email').value);
  const phone = document.querySelector('#register-phone').value.trim();
  const password = document.querySelector('#register-password').value;
  const confirmation = document.querySelector('#register-confirm').value;
  const errorId = 'register-error';

  if (name.length < 3) return setError(errorId, 'Ism va familiyangizni to‘liq kiriting.');
  if (!isValidEmail(email)) return setError(errorId, 'Elektron pochta manzilini to‘g‘ri kiriting.');
  if (!isValidPhone(phone)) return setError(errorId, 'Telefon raqamini +998 bilan yoki 9 xonali shaklda kiriting.');
  if (!validatePassword(password)) return setError(errorId, 'Parol kamida 8 ta belgidan iborat bo‘lishi kerak.');
  if (password !== confirmation) return setError(errorId, 'Tasdiqlash paroli bir xil emas.');

  const users = readUsers();
  if (users.some((user) => user.email === email)) return setError(errorId, 'Bu elektron pochta bilan hisob allaqachon yaratilgan.');
  try {
    const salt = createSalt();
    const passwordHash = await hashPassword(password, salt);
    const user = { id: crypto.randomUUID(), name, email, phone, salt, passwordHash, createdAt: new Date().toISOString() };
    if (!saveUsers([...users, user])) return;
    try {
      sessionStorage.setItem(SESSION_KEY, user.id);
    } catch {
      return setError(errorId, 'Hisob yaratildi, lekin kirish holatini saqlab bo‘lmadi. Tizimga qayta kiring.');
    }
    registerForm.reset();
    showProfile(user);
    showToast('Hisobingiz muvaffaqiyatli yaratildi.');
  } catch (error) {
    setError(errorId, error.message || 'Hisob yaratishda xatolik yuz berdi.');
  }
}

async function login(event) {
  event.preventDefault();
  clearErrors();
  const identifier = document.querySelector('#login-identifier').value.trim();
  const password = document.querySelector('#login-password').value;
  if (!identifier || !password) return setError('login-error', 'Elektron pochta yoki telefon raqami va parolni kiriting.');
  const users = readUsers();
  const normalizedIdentifier = normalizeEmail(identifier);
  const digits = normalizePhone(identifier);
  const user = users.find((item) => item.email === normalizedIdentifier || normalizePhone(item.phone) === digits);
  if (!user) return setError('login-error', 'Kiritilgan ma’lumotlar bilan hisob topilmadi.');
  try {
    const passwordHash = await hashPassword(password, user.salt);
    if (passwordHash !== user.passwordHash) return setError('login-error', 'Parol noto‘g‘ri. Qayta urinib ko‘ring.');
    const remember = document.querySelector('#remember-me').checked;
    try {
      if (remember) {
        localStorage.setItem(REMEMBER_KEY, user.id);
        sessionStorage.removeItem(SESSION_KEY);
      } else {
        sessionStorage.setItem(SESSION_KEY, user.id);
        localStorage.removeItem(REMEMBER_KEY);
      }
    } catch {
      return setError('login-error', 'Kirish holatini saqlab bo‘lmadi. Brauzer sozlamalarini tekshiring.');
    }
    loginForm.reset();
    showProfile(user);
  } catch (error) {
    setError('login-error', error.message || 'Tizimga kirishda xatolik yuz berdi.');
  }
}

async function resetPassword(event) {
  event.preventDefault();
  clearErrors();
  const email = normalizeEmail(document.querySelector('#reset-email').value);
  const password = document.querySelector('#reset-password').value;
  if (!isValidEmail(email)) return setError('reset-error', 'Elektron pochta manzilini to‘g‘ri kiriting.');
  if (!validatePassword(password)) return setError('reset-error', 'Yangi parol kamida 8 ta belgidan iborat bo‘lishi kerak.');
  const users = readUsers();
  const userIndex = users.findIndex((user) => user.email === email);
  if (userIndex === -1) return setError('reset-error', 'Bu elektron pochta bilan hisob topilmadi.');
  try {
    const salt = createSalt();
    const passwordHash = await hashPassword(password, salt);
    users[userIndex] = { ...users[userIndex], salt, passwordHash };
    if (!saveUsers(users)) return;
    resetForm.reset();
    setMode('login');
    document.querySelector('#login-identifier').value = email;
    showToast('Parolingiz yangilandi. Yangi parol bilan tizimga kiring.');
  } catch (error) {
    setError('reset-error', error.message || 'Parolni yangilashda xatolik yuz berdi.');
  }
}

function updateProfile(event) {
  event.preventDefault();
  clearErrors();
  const user = findCurrentUser();
  if (!user) return showAuth('login');
  const name = document.querySelector('#profile-name-input').value.trim().replace(/\s+/g, ' ');
  const email = normalizeEmail(document.querySelector('#profile-email-input').value);
  const phone = document.querySelector('#profile-phone-input').value.trim();
  if (name.length < 3) return setError('profile-error', 'Ism va familiyangizni to‘liq kiriting.');
  if (!isValidEmail(email)) return setError('profile-error', 'Elektron pochta manzilini to‘g‘ri kiriting.');
  if (!isValidPhone(phone)) return setError('profile-error', 'Telefon raqamini +998 bilan yoki 9 xonali shaklda kiriting.');
  const users = readUsers();
  if (users.some((item) => item.id !== user.id && item.email === email)) {
    return setError('profile-error', 'Bu elektron pochta boshqa hisobga tegishli.');
  }
  const updatedUser = { ...user, name, email, phone };
  if (!saveUsers(users.map((item) => item.id === user.id ? updatedUser : item))) return;
  showProfile(updatedUser);
  showToast('Profil ma’lumotlaringiz saqlandi.');
}

async function changePassword(event) {
  event.preventDefault();
  clearErrors();
  const user = findCurrentUser();
  if (!user) return showAuth('login');
  const currentPassword = document.querySelector('#current-password').value;
  const newPassword = document.querySelector('#new-password').value;
  if (!currentPassword || !newPassword) return setError('password-error', 'Amaldagi va yangi parolni kiriting.');
  if (!validatePassword(newPassword)) return setError('password-error', 'Yangi parol kamida 8 ta belgidan iborat bo‘lishi kerak.');
  try {
    if (await hashPassword(currentPassword, user.salt) !== user.passwordHash) {
      return setError('password-error', 'Amaldagi parol noto‘g‘ri.');
    }
    const salt = createSalt();
    const passwordHash = await hashPassword(newPassword, salt);
    const users = readUsers();
    if (!saveUsers(users.map((item) => item.id === user.id ? { ...item, salt, passwordHash } : item))) return;
    document.querySelector('#change-password-form').reset();
    showToast('Parolingiz muvaffaqiyatli yangilandi.');
  } catch (error) {
    setError('password-error', error.message || 'Parolni yangilashda xatolik yuz berdi.');
  }
}

function logOut() {
  try {
    localStorage.removeItem(REMEMBER_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    showToast('Chiqish holatini saqlab bo‘lmadi. Sahifani yangilang.');
    return;
  }
  showAuth('login');
  showToast('Hisobingizdan chiqdingiz.');
}

document.querySelectorAll('[data-mode]').forEach((button) => {
  button.addEventListener('click', () => setMode(button.dataset.mode));
});

document.querySelectorAll('[data-toggle-password]').forEach((button) => {
  button.addEventListener('click', () => {
    const input = document.getElementById(button.dataset.togglePassword);
    const visible = input.type === 'text';
    input.type = visible ? 'password' : 'text';
    button.setAttribute('aria-label', visible ? 'Parolni ko‘rsatish' : 'Parolni yashirish');
    button.textContent = visible ? '◉' : '◎';
  });
});

registerForm.addEventListener('submit', register);
loginForm.addEventListener('submit', login);
resetForm.addEventListener('submit', resetPassword);
document.querySelector('#profile-form').addEventListener('submit', updateProfile);
document.querySelector('#change-password-form').addEventListener('submit', changePassword);
document.querySelector('#logout-button').addEventListener('click', logOut);

try {
  const rememberedId = localStorage.getItem(REMEMBER_KEY);
  const sessionId = sessionStorage.getItem(SESSION_KEY);
  const existingUser = readUsers().find((user) => user.id === (rememberedId || sessionId));
  if (existingUser) showProfile(existingUser);
} catch {
  showToast('Avvalgi kirish holatini o‘qib bo‘lmadi. Qayta tizimga kiring.');
}