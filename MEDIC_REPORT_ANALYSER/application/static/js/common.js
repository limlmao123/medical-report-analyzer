
function qs(sel, root=document){ return root.querySelector(sel); }
function qsa(sel, root=document){ return [...root.querySelectorAll(sel)]; }

async function fetchJSON(url, options={}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.error || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

function getCurrentEmail() {
  return localStorage.getItem('medic_current_email') || '';
}

function setCurrentEmail(email) {
  if (email) localStorage.setItem('medic_current_email', email);
  else localStorage.removeItem('medic_current_email');
  window.dispatchEvent(new CustomEvent('userchange', { detail: email }));
}

function clearCurrentEmail() {
  localStorage.removeItem('medic_current_email');
  window.dispatchEvent(new CustomEvent('userchange', { detail: '' }));
}

function getCurrentUserInfo() {
  return { email: getCurrentEmail(), lang: getLang() };
}

function setPageTitle(title) {
  document.title = title;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[s]));
}

function updateTopNavActive() {
  const page = document.body.dataset.page || '';
  qsa('.top-link').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.page === page);
  });
}

function bindTopNav() {
  qsa('[data-lang-btn]').forEach(btn => {
    btn.addEventListener('click', () => {
      setLang(btn.dataset.lang);
    });
  });
  updateTopNavActive();
}

function showToast(message) {
  let wrap = document.getElementById('miniToastWrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = 'miniToastWrap';
    wrap.className = 'position-fixed bottom-0 end-0 p-3';
    wrap.style.zIndex = '4000';
    document.body.appendChild(wrap);
  }
  wrap.innerHTML = `
    <div class="toast show align-items-center text-bg-dark border-0" role="alert">
      <div class="d-flex">
        <div class="toast-body">${message}</div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" aria-label="Close"></button>
      </div>
    </div>
  `;
  const close = wrap.querySelector('button');
  close.addEventListener('click', () => wrap.remove(), { once: true });
  setTimeout(() => { if (wrap && wrap.parentNode) wrap.remove(); }, 2200);
}

function formatDateLocal(ts) {
  try {
    return new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  } catch {
    return String(ts);
  }
}

async function apiUser(email) {
  if (!email) return null;
  try {
    const data = await fetchJSON(`/api/user?email=${encodeURIComponent(email)}`);
    return data.user || null;
  } catch {
    return null;
  }
}

window.qs = qs;
window.qsa = qsa;
window.fetchJSON = fetchJSON;
window.getCurrentEmail = getCurrentEmail;
window.setCurrentEmail = setCurrentEmail;
window.clearCurrentEmail = clearCurrentEmail;
window.getCurrentUserInfo = getCurrentUserInfo;
window.setPageTitle = setPageTitle;
window.updateTopNavActive = updateTopNavActive;
window.bindTopNav = bindTopNav;
window.showToast = showToast;
window.formatDateLocal = formatDateLocal;
window.apiUser = apiUser;

window.escapeHtml = escapeHtml;


document.addEventListener('DOMContentLoaded', () => {
  try {
    if (typeof applyTranslations === 'function') applyTranslations();
    if (typeof bindTopNav === 'function') bindTopNav();
    if (typeof updateTopNavActive === 'function') updateTopNavActive();
  } catch (err) {
    console.error(err);
  }
});
