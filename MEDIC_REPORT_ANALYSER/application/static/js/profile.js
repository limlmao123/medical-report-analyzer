
const ProfileApp = (() => {
  const state = { user: null, history: [] };
  const els = {};

  function cacheEls() {
    els.authShell = qs('#authShell');
    els.dashboardShell = qs('#profileDashboardShell');
    els.loginForm = qs('#loginForm');
    els.signupForm = qs('#signupForm');
    els.loginEmail = qs('#loginEmail');
    els.loginPassword = qs('#loginPassword');
    els.signupName = qs('#signupName');
    els.signupEmail = qs('#signupEmail');
    els.signupPassword = qs('#signupPassword');
    els.tabSignIn = qs('#tabSignIn');
    els.tabSignUp = qs('#tabSignUp');
    els.profileHeroName = qs('#profileHeroName');
    els.profileHeroEmail = qs('#profileHeroEmail');
    els.profileHeroSummary = qs('#profileHeroSummary');
    els.profileOverviewName = qs('#profileOverviewName');
    els.profileOverviewEmail = qs('#profileOverviewEmail');
    els.profileAvatar = qs('#profileAvatar');
    els.profileIntro = qs('#profileIntro');
    els.recentReports = qs('#profileRecentReports');
    els.recentEmpty = qs('#profileRecentEmpty');
    els.bindEmailInput = qs('#bindEmailInput');
    els.bindEmailBtn = qs('#bindEmailBtn');
    els.deleteAccountBtn = qs('#deleteAccountBtn');
    els.signOutBtn = qs('#profileSignOutBtn');
    els.backBtn = qs('#backToHomeBtn');
    els.quickHomeBtn = qs('#quickHomeBtn');
  }

  async function loadUser() {
    const email = getCurrentEmail();
    if (!email) {
      state.user = null;
      state.history = [];
      return;
    }
    const user = await apiUser(email);
    state.user = user || { name: email.split('@')[0], email };
    const data = await fetchJSON(`/api/history?email=${encodeURIComponent(email)}&lang=${getLang()}`);
    state.history = data.history || [];
  }

  function renderAuth() {
    els.authShell.classList.toggle('d-none', !!state.user);
    els.dashboardShell.classList.toggle('d-none', !state.user);
  }

  function renderDashboard() {
    if (!state.user) return;
    const displayName = state.user.name || (state.user.email ? state.user.email.split('@')[0] : 'User');
    const displayEmail = state.user.email || '';

    els.profileHeroName.textContent = displayName;
    els.profileHeroEmail.textContent = displayEmail;
    els.profileHeroSummary.textContent = (I18N[getLang()].profile_hero_summary || 'Signed in as {name} • {email}')
      .replace('{name}', displayName)
      .replace('{email}', displayEmail);

    els.profileOverviewName.textContent = displayName;
    els.profileOverviewEmail.textContent = displayEmail;
    els.profileAvatar.textContent = displayName.slice(0, 2).toUpperCase();
    els.profileIntro.textContent = I18N[getLang()].profile_note;
    els.bindEmailInput.value = displayEmail;

    const recent = [...state.history].reverse().slice(0, 6);
    if (!recent.length) {
      els.recentEmpty.classList.remove('d-none');
      els.recentReports.innerHTML = '';
    } else {
      els.recentEmpty.classList.add('d-none');
      els.recentReports.innerHTML = '';
      recent.forEach(item => {
        const div = document.createElement('div');
        div.className = 'profile-recent-item';
        div.innerHTML = `
          <div class="profile-recent-title">${escapeHtml(item.file_name || 'Report')}</div>
          <div class="profile-recent-meta">${escapeHtml(item.time_text || '')} • ${escapeHtml(item.severity_label || 'Normal')}</div>
        `;
        div.addEventListener('click', () => {
          location.href = '/index.html#history';
        });
        els.recentReports.appendChild(div);
      });
    }
  }

  async function doLogin(e) {
    e.preventDefault();
    try {
      const data = await fetchJSON('/api/login', {
        method: 'POST',
        body: JSON.stringify({ email: els.loginEmail.value.trim(), password: els.loginPassword.value })
      });
      setCurrentEmail(data.user.email);
      await refresh();
      showToast(data.message || (getLang() === 'zh' ? '登录成功。' : getLang() === 'ms' ? 'Log masuk berjaya.' : 'Login successful.'));
    } catch (err) {
      showToast(err.message);
    }
  }

  async function doSignup(e) {
    e.preventDefault();
    try {
      const data = await fetchJSON('/api/signup', {
        method: 'POST',
        body: JSON.stringify({
          name: els.signupName.value.trim(),
          email: els.signupEmail.value.trim(),
          password: els.signupPassword.value
        })
      });
      setCurrentEmail(data.user.email);
      await refresh();
      showToast(data.message || (getLang() === 'zh' ? '账号已创建。' : getLang() === 'ms' ? 'Akaun dicipta.' : 'Account created.'));
    } catch (err) {
      showToast(err.message);
    }
  }

  async function updateEmail() {
    if (!state.user) return;
    const newEmail = els.bindEmailInput.value.trim().toLowerCase();
    if (!newEmail) return;
    try {
      const data = await fetchJSON('/api/update_email', {
        method: 'POST',
        body: JSON.stringify({ old_email: state.user.email, new_email: newEmail })
      });
      setCurrentEmail(data.user.email);
      await refresh();
      showToast(I18N[getLang()].alert_email_bound);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function deleteAccount() {
    if (!state.user) return;
    if (!confirm(I18N[getLang()].alert_confirm_delete)) return;
    try {
      await fetchJSON('/api/delete_account', {
        method: 'POST',
        body: JSON.stringify({ email: state.user.email })
      });
      clearCurrentEmail();
      await refresh();
      showToast(I18N[getLang()].alert_deleted);
      location.reload();
    } catch (err) {
      showToast(err.message);
    }
  }

  function signOut() {
    clearCurrentEmail();
    state.user = null;
    state.history = [];
    renderAuth();
    location.href = '/index.html';
  }

  async function refresh() {
    await loadUser();
    renderAuth();
    renderDashboard();
  }

  function bindEvents() {
    els.tabSignIn.addEventListener('click', () => {
      els.tabSignIn.classList.add('active');
      els.tabSignUp.classList.remove('active');
      els.loginForm.classList.remove('d-none');
      els.signupForm.classList.add('d-none');
    });
    els.tabSignUp.addEventListener('click', () => {
      els.tabSignUp.classList.add('active');
      els.tabSignIn.classList.remove('active');
      els.loginForm.classList.add('d-none');
      els.signupForm.classList.remove('d-none');
    });
    els.loginForm.addEventListener('submit', doLogin);
    els.signupForm.addEventListener('submit', doSignup);
    els.bindEmailBtn.addEventListener('click', updateEmail);
    els.deleteAccountBtn.addEventListener('click', deleteAccount);
    els.signOutBtn.addEventListener('click', signOut);
    els.backBtn.addEventListener('click', () => location.href = '/index.html');
    els.quickHomeBtn.addEventListener('click', () => location.href = '/index.html');
    window.addEventListener('langchange', () => { renderAuth(); renderDashboard(); });
    window.addEventListener('userchange', refresh);
  }

  async function init() {
    cacheEls();
    bindEvents();
    await refresh();
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => ProfileApp.init());
