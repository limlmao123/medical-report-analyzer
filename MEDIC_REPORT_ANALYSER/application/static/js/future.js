
const FutureApp = (() => {
  const els = {};

  function cacheEls() {
    els.metricPatients = qs('#dashPatients');
    els.metricUrgent = qs('#dashUrgent');
    els.metricFollow = qs('#dashFollowUp');
    els.metricLang = qs('#dashLanguage');
    els.tableBody = qs('#dashboardRows');
    els.cardSummary = qs('#futureSummary');
  }

  async function loadDashboard() {
    const email = getCurrentEmail();
    if (!email) {
      els.cardSummary.textContent = getLang() === 'zh'
        ? '登录后可以在这里看到医生控制台预览与最近案例。'
        : getLang() === 'ms'
          ? 'Log masuk untuk melihat pratonton papan pemuka doktor dan kes terkini di sini.'
          : 'Sign in to see the doctor dashboard preview and recent cases here.';
      renderEmpty();
      return;
    }
    try {
      const data = await fetchJSON(`/api/history?email=${encodeURIComponent(email)}&lang=${getLang()}`);
      const history = data.history || [];
      els.metricPatients.textContent = String(history.length);
      els.metricUrgent.textContent = String(history.filter(x => x.severity === 'urgent').length);
      els.metricFollow.textContent = String(history.filter(x => !x.recovered).length);
      els.metricLang.textContent = '3';
      const rows = history.slice().reverse().slice(0, 6);
      els.tableBody.innerHTML = rows.map(item => `
        <tr>
          <td>
            <div class="fw-bold">${escapeHtml(item.file_name || 'Report')}</div>
            <div class="small text-secondary">${escapeHtml(item.time_text || '')}</div>
          </td>
          <td><span class="badge ${item.severity === 'urgent' ? 'badge-danger-soft' : item.severity === 'watch' ? 'badge-warn' : 'badge-soft'} rounded-pill">${escapeHtml(item.severity_label || 'Normal')}</span></td>
          <td>${escapeHtml(item.recovered ? I18N[getLang()].recovered_yes : I18N[getLang()].recovered_no)}</td>
          <td><span class="badge badge-soft rounded-pill">${escapeHtml((item.lang || 'en').toUpperCase())}</span></td>
        </tr>
      `).join('') || `<tr><td colspan="4" class="text-center text-secondary py-4">${escapeHtml(I18N[getLang()].history_empty)}</td></tr>`;
      els.cardSummary.textContent = getLang() === 'zh'
        ? '这个页面展示未来想法与医生控制台预览。'
        : getLang() === 'ms'
          ? 'Halaman ini memaparkan idea masa depan dan pratonton papan pemuka doktor.'
          : 'This page shows the future idea and the doctor dashboard preview.';
    } catch (err) {
      console.error(err);
      renderEmpty();
    }
  }

  function renderEmpty() {
    els.metricPatients.textContent = '0';
    els.metricUrgent.textContent = '0';
    els.metricFollow.textContent = '0';
    els.metricLang.textContent = '3';
    els.tableBody.innerHTML = `<tr><td colspan="4" class="text-center text-secondary py-4">${escapeHtml(I18N[getLang()].history_empty)}</td></tr>`;
  }

  function bindEvents() {
    window.addEventListener('langchange', loadDashboard);
    window.addEventListener('userchange', loadDashboard);
  }

  async function init() {
    cacheEls();
    bindEvents();
    await loadDashboard();
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', () => FutureApp.init());
