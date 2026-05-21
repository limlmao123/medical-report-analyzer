
const HomeApp = (() => {
  const state = {
    currentFile: null,
    currentResult: null,
    history: [],
  };

  const els = {};

  function cacheEls() {
    els.fileInput = qs('#reportFile');
    els.fileName = qs('#fileName');
    els.fileHint = qs('#fileHint');
    els.reportText = qs('#reportInput');
    els.analyseBtn = qs('#analyzeBtn');
    els.demoButtons = qsa('[data-demo]');
    els.summaryList = qs('#summaryList');
    els.recommendList = qs('#recommendList');
    els.resultsSection = qs('#resultsSection');
    els.summaryMeta = qs('#summaryMeta');
    els.recommendMeta = qs('#recommendMeta');
    els.summaryRisk = qs('#summaryRisk');
    els.recommendTone = qs('#recommendTone');
    els.historyList = qs('#historyList');
    els.historyEmpty = qs('#historyEmpty');
    els.historySearch = qs('#historySearch');
    els.authCard = qs('#accountStateCard');
    els.authCardName = qs('#accountCardName');
    els.authCardEmail = qs('#accountCardEmail');
    els.authCardHint = qs('#accountCardHint');
    els.authCardBtn = qs('#accountCardBtn');
    els.sessionCardName = qs('#sessionCardName');
    els.sessionCardEmail = qs('#sessionCardEmail');
    els.sessionCardHint = qs('#sessionCardHint');
    els.recoveryBanner = qs('#recoveryBanner');
    els.recoveredCheck = qs('#recoveredCheck');
    els.voiceSection = qs('#voiceSection');
    els.readSummaryBtn = qs('#readSummaryBtn');
    els.readAdviceBtn = qs('#readAdviceBtn');
    els.stopVoiceBtn = qs('#stopVoiceBtn');
    els.elderMode = qs('#elderMode');
    els.accountSummary = qs('#accountSummary');
    els.metricReports = qs('#metricReports');
    els.metricFlags = qs('#metricFlags');
    els.metricVoice = qs('#metricVoice');
    els.metricOffline = qs('#metricOffline');
    els.metricOffline2 = qs('#metricOffline2');
    els.jumpUploadBtn = qs('#jumpUploadBtn');
    els.demoBtn = qs('#demoBtn');
    els.chooseFileBtn = qs('#chooseFileBtn');
    els.dropzone = qs('#dropzone');
    els.signInHomeBtn = qs('#signInHomeBtn');
    els.homeUserChip = qs('#homeUserChip');
  }

  function loadDemo(type) {
    const demos = {
      sample: `Name: LIM REN LIANG
White Blood Cell 白细胞 * 3.7 x10^9/L ( 4.0 - 11.0 )
Neutrophils (#) 中性粒细胞 * 1.9 x10^9/L ( 2.0 - 7.5 )
Lymphocytes (#) 淋巴细胞 * 1.2 x10^9/L ( 1.5 - 4.5 )
Atypical Lymphocytes (%) 非典型淋巴细胞 * 5 % ( 0 - 2 )
Dengue IgM 登革热病毒 抗体.IgM * POSITIVE
Dengue IgG 登革热病毒 抗体.IgG Negative`,
      blood: `White Blood Cell 3.7 x10^9/L (4.0 - 11.0)
Neutrophils 1.9 x10^9/L (2.0 - 7.5)
Lymphocytes 1.2 x10^9/L (1.5 - 4.5)
Platelet 145 x10^9/L (150 - 400)`,
      liver: `ALT 72 U/L (0 - 40)
AST 55 U/L (0 - 40)
Bilirubin 1.9 mg/dL (0 - 1.2)
Cholesterol 5.9 mmol/L (0 - 5.2)`,
      kidney: `Creatinine 1.6 mg/dL (0.6 - 1.2)
eGFR 49 mL/min/1.73m2 (60 - 120)
Potassium 5.4 mmol/L (3.5 - 5.1)
Sodium 133 mmol/L (135 - 145)`
    };
    els.reportText.value = demos[type] || demos.sample;
    els.fileName.textContent = `${type}-demo.txt`;
    if (els.fileHint) els.fileHint.textContent = '';
    if (els.fileInput) els.fileInput.value = '';
    state.currentFile = null;
  }

  async function refreshAccountCard() {
    const email = getCurrentEmail();
    const lang = getLang();

    const setGuest = () => {
      const guestName = I18N[lang].guest_title;
      const guestEmail = I18N[lang].guest_desc;
      const guestHint = I18N[lang].sign_in_prompt;
      if (els.sessionCardName) els.sessionCardName.textContent = guestName;
      if (els.sessionCardEmail) els.sessionCardEmail.textContent = guestEmail;
      if (els.sessionCardHint) els.sessionCardHint.textContent = guestHint;

      els.authCardName.textContent = guestName;
      els.authCardEmail.textContent = guestEmail;
      els.authCardHint.textContent = guestHint;
      els.authCardBtn.textContent = I18N[lang].sign_in;
      els.homeUserChip.textContent = 'Guest';
      els.authCardBtn.onclick = () => location.href = '/profile.html';
      els.signInHomeBtn.onclick = () => location.href = '/profile.html';
      return;
    };

    if (!email) {
      setGuest();
      return;
    }

    const fallbackName = email.split('@')[0] || 'User';
    const user = await apiUser(email);
    const displayName = (user && user.name) ? user.name : fallbackName;
    const displayEmail = (user && user.email) ? user.email : email;
    const hintText = I18N[lang].profile_note;
    const chipText = displayName ? displayName.slice(0, 2).toUpperCase() : 'OK';

    if (els.sessionCardName) els.sessionCardName.textContent = displayName;
    if (els.sessionCardEmail) els.sessionCardEmail.textContent = displayEmail;
    if (els.sessionCardHint) els.sessionCardHint.textContent = hintText;

    els.authCardName.textContent = displayName;
    els.authCardEmail.textContent = displayEmail;
    els.authCardHint.textContent = hintText;
    els.authCardBtn.textContent = I18N[lang].open_account_page;
    els.homeUserChip.textContent = chipText;
    els.authCardBtn.onclick = () => location.href = '/profile.html';
    els.signInHomeBtn.onclick = () => location.href = '/profile.html';
  }

  async function refreshHistory() {
    const email = getCurrentEmail();
    const q = (els.historySearch.value || '').trim().toLowerCase();
    if (!email) {
      els.historyList.innerHTML = '';
      els.historyEmpty.classList.remove('d-none');
      els.historyEmpty.textContent = I18N[getLang()].history_empty;
      return;
    }
    try {
      const data = await fetchJSON(`/api/history?email=${encodeURIComponent(email)}&lang=${getLang()}`);
      state.history = data.history || [];
      const list = state.history.filter(item => {
        const hay = `${item.file_name} ${item.summary_text} ${item.recommendation_text}`.toLowerCase();
        return hay.includes(q);
      });
      els.historyList.innerHTML = '';
      els.historyEmpty.classList.toggle('d-none', list.length > 0);
      if (!list.length) {
        els.historyEmpty.textContent = I18N[getLang()].history_empty;
      }
      list.slice().reverse().forEach(item => {
        const div = document.createElement('div');
        div.className = 'history-item mb-2';
        div.innerHTML = `
          <div class="d-flex justify-content-between align-items-start gap-2">
            <div>
              <div class="fw-bold">${escapeHtml(item.file_name || 'Report')}</div>
              <div class="small text-secondary">${escapeHtml(item.time_text || '')}</div>
            </div>
            <span class="badge ${item.severity === 'urgent' ? 'badge-danger-soft' : item.severity === 'watch' ? 'badge-warn' : 'badge-soft'} rounded-pill">
              ${escapeHtml(item.severity_label || 'Normal')}
            </span>
          </div>
          <div class="mt-2 small text-secondary">${escapeHtml(item.summary_short || '')}</div>
        `;
        div.addEventListener('click', () => loadHistoryItem(item));
        els.historyList.appendChild(div);
      });
    } catch (err) {
      console.error(err);
      els.historyList.innerHTML = '';
      els.historyEmpty.classList.remove('d-none');
      els.historyEmpty.textContent = I18N[getLang()].history_empty;
    }
  }

  function getResultLabelMap(lang) {
    const base = {
      wbc: { en: 'white blood cell', zh: '白细胞', ms: 'kiraan sel darah putih' },
      neutrophils: { en: 'neutrophil count', zh: '中性粒细胞', ms: 'kiraan neutrofil' },
      lymphocytes: { en: 'lymphocyte count', zh: '淋巴细胞', ms: 'kiraan limfosit' },
      atypical_lymphocytes: { en: 'atypical lymphocytes', zh: '非典型淋巴细胞', ms: 'limfosit atipikal' },
      hemoglobin: { en: 'hemoglobin', zh: '血红蛋白', ms: 'hemoglobin' },
      platelet: { en: 'platelet', zh: '血小板', ms: 'platelet' },
      dengue_igm: { en: 'Dengue IgM', zh: '登革热 IgM', ms: 'Denggi IgM' },
      dengue_igg: { en: 'Dengue IgG', zh: '登革热 IgG', ms: 'Denggi IgG' },
      alt: { en: 'ALT', zh: 'ALT', ms: 'ALT' },
      ast: { en: 'AST', zh: 'AST', ms: 'AST' },
      bilirubin: { en: 'bilirubin', zh: '胆红素', ms: 'bilirubin' },
      cholesterol: { en: 'cholesterol', zh: '胆固醇', ms: 'kolesterol' },
      ldl: { en: 'LDL', zh: 'LDL', ms: 'LDL' },
      hdl: { en: 'HDL', zh: 'HDL', ms: 'HDL' },
      creatinine: { en: 'creatinine', zh: '肌酐', ms: 'kreatinin' },
      egfr: { en: 'eGFR', zh: 'eGFR', ms: 'eGFR' },
      potassium: { en: 'potassium', zh: '钾', ms: 'kalium' },
      sodium: { en: 'sodium', zh: '钠', ms: 'natrium' },
      glucose: { en: 'glucose', zh: '血糖', ms: 'glukosa' },
      hba1c: { en: 'HbA1c', zh: '糖化血红蛋白', ms: 'HbA1c' }
    };
    return base;
  }

  function normalizeKey(raw) {
    const s = String(raw || '').toLowerCase();
    if (s.includes('white blood cell') || s === 'wbc') return 'wbc';
    if (s.includes('neutroph')) return 'neutrophils';
    if (s.includes('lymphocyte') && !s.includes('atypical')) return 'lymphocytes';
    if (s.includes('atypical lymphocyte')) return 'atypical_lymphocytes';
    if (s.includes('hemoglobin') || s === 'hb') return 'hemoglobin';
    if (s.includes('platelet')) return 'platelet';
    if (s.includes('dengue igm')) return 'dengue_igm';
    if (s.includes('dengue igg')) return 'dengue_igg';
    if (s.includes('alt')) return 'alt';
    if (s.includes('ast')) return 'ast';
    if (s.includes('bilirubin')) return 'bilirubin';
    if (s.includes('cholesterol')) return 'cholesterol';
    if (s.includes('ldl')) return 'ldl';
    if (s.includes('hdl')) return 'hdl';
    if (s.includes('creatinine')) return 'creatinine';
    if (s.includes('egfr')) return 'egfr';
    if (s.includes('potassium')) return 'potassium';
    if (s.includes('sodium')) return 'sodium';
    if (s.includes('glucose')) return 'glucose';
    if (s.includes('hba1c')) return 'hba1c';
    return s.replace(/[^a-z0-9]+/g, '_');
  }

  function parseRangeText(rangeText) {
    const nums = String(rangeText || '').match(/-?\d+(?:\.\d+)?/g);
    if (!nums || !nums.length) return null;
    if (nums.length === 1) return { low: null, high: parseFloat(nums[0]) };
    return { low: parseFloat(nums[0]), high: parseFloat(nums[1]) };
  }

  function translateFindingLine(finding, lang) {
    const map = getResultLabelMap(lang);
    const key = normalizeKey(finding.label || '');
    const label = (map[key] && map[key][lang]) || finding.label || '';
    const value = finding.value;
    const range = finding.range || '';
    const unit = finding.unit ? ` ${finding.unit}` : '';
    const rangeText = range ? ` (${range})` : '';
    const valueText = typeof value === 'number' ? String(Number(value.toFixed(1)).toString().replace(/\.0$/, '')) : '';
    const isPositive = finding.status === 'POSITIVE';

    if (isPositive) {
      if (lang === 'zh') return `${label} 呈阳性，可能提示近期登革热感染。`;
      if (lang === 'ms') return `${label} adalah positif dan mungkin menunjukkan jangkitan denggi baru-baru ini.`;
      return `${label} is positive and may suggest a recent dengue infection.`;
    }

    const rng = parseRangeText(range);
    const low = rng && rng.low !== null ? rng.low : null;
    const high = rng && rng.high !== null ? rng.high : null;
    const lowTxt = low !== null ? String(low) : '';
    const highTxt = high !== null ? String(high) : '';
    const below = low !== null && typeof value === 'number' && value < low;
    const above = high !== null && typeof value === 'number' && value > high;

    if (lang === 'zh') {
      if (below) return `你的${label}偏低，数值 ${valueText}${unit}（常见范围 ${range || `${lowTxt}-${highTxt}`}）。`;
      if (above) return `你的${label}偏高，数值 ${valueText}${unit}（常见范围 ${range || `${lowTxt}-${highTxt}`}）。`;
      return `你的${label}为 ${valueText}${unit}${rangeText ? `，常见范围 ${range}` : ''}。`;
    }
    if (lang === 'ms') {
      if (below) return `${label} anda rendah pada ${valueText}${unit} (julat biasa ${range || `${lowTxt}-${highTxt}`}).`;
      if (above) return `${label} anda tinggi pada ${valueText}${unit} (julat biasa ${range || `${lowTxt}-${highTxt}`}).`;
      return `${label} anda ialah ${valueText}${unit}${rangeText ? ` (julat biasa ${range})` : ''}.`;
    }
    if (below) return `Your ${label} is low at ${valueText}${unit} (average ${range || `${lowTxt}-${highTxt}`}).`;
    if (above) return `Your ${label} is high at ${valueText}${unit} (average ${range || `${lowTxt}-${highTxt}`}).`;
    return `Your ${label} is ${valueText}${unit}${rangeText ? ` (average ${range})` : ''}.`;
  }

  function buildLocalizedResult(text, lang, result) {
    const lines = String(text || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const findings = [];
    const categories = new Set();

    for (const line of lines) {
      if (/^flag$/i.test(line) || /results outside reference range/i.test(line)) continue;
      const pos = line.match(/^(.*?)\s+(POSITIVE|NEGATIVE)\s*$/i);
      if (pos) {
        const label = pos[1].trim();
        const status = pos[2].toUpperCase();
        if (/dengue igm/i.test(label)) categories.add('dengue');
        findings.push({ label, status, type: 'text' });
        continue;
      }
      const num = line.match(/^(.*?)\s+\*?\s*(-?\d+(?:\.\d+)?)\s*([a-zA-Z0-9^/%\-.]*)\s*(?:\(\s*([^)]+?)\s*\))?\s*$/i);
      if (num) {
        const label = num[1].trim();
        const value = parseFloat(num[2]);
        const unit = (num[3] || '').trim();
        const range = (num[4] || '').trim();
        const key = normalizeKey(label);
        if (['wbc','neutrophils','lymphocytes','atypical_lymphocytes','hemoglobin','platelet'].includes(key)) categories.add('blood');
        if (['alt','ast','bilirubin','cholesterol','ldl','hdl'].includes(key)) categories.add('liver');
        if (['creatinine','egfr','potassium','sodium'].includes(key)) categories.add('kidney');
        if (['glucose','hba1c'].includes(key)) categories.add('sugar');
        findings.push({ label, value, unit, range, key, type: 'numeric' });
      }
    }

    const abnormal = findings.filter(f => {
      if (f.type === 'text') return f.status === 'POSITIVE';
      const rng = parseRangeText(f.range);
      if (!rng) return false;
      if (rng.low !== null && f.value < rng.low) return true;
      if (rng.high !== null && f.value > rng.high) return true;
      return false;
    });

    const summary_lines = [];
    if (abnormal.length === 0) {
      summary_lines.push(I18N[lang].summary_normal || I18N.en.summary_normal);
    } else {
      if (lang === 'zh') summary_lines.push(`发现 ${abnormal.length} 项异常结果。`);
      else if (lang === 'ms') summary_lines.push(`${abnormal.length} keputusan abnormal ditemui.`);
      else summary_lines.push(`${abnormal.length} abnormal results were found.`);
      findings.forEach(f => {
        if (f.type === 'text') {
          if (/POSITIVE/i.test(f.status || '') && /dengue igm/i.test(f.label)) summary_lines.push(translateFindingLine(f, lang));
        } else {
          const rng = parseRangeText(f.range);
          const low = rng && rng.low !== null ? rng.low : null;
          const high = rng && rng.high !== null ? rng.high : null;
          if ((low !== null && f.value < low) || (high !== null && f.value > high)) {
            summary_lines.push(translateFindingLine(f, lang));
          }
        }
      });
      if (result?.combined) {
        if (lang === 'zh') summary_lines.push('这看起来像是上一轮案例的延续。');
        else if (lang === 'ms') summary_lines.push('Ini nampak seperti sambungan kepada kes terdahulu.');
        else summary_lines.push('This looks like a continuation of the previous case.');
      }
    }

    const recommendation_lines = [];
    if (abnormal.length === 0) {
      if (lang === 'zh') {
        recommendation_lines.push('继续保持均衡饮食、规律运动和定期体检。');
        recommendation_lines.push('这是 AI 辅助教育支持，不是医生。');
      } else if (lang === 'ms') {
        recommendation_lines.push('Teruskan pemakanan seimbang, aktiviti berkala, dan pemeriksaan rutin.');
        recommendation_lines.push('Ini ialah sokongan pendidikan berasaskan AI sahaja.');
      } else {
        recommendation_lines.push('Continue balanced meals, regular movement, and routine check-ups.');
        recommendation_lines.push('This is AI-assisted educational support only.');
      }
    } else {
      if (lang === 'zh') {
        recommendation_lines.push('建议尽快到诊所或医院复查。');
        recommendation_lines.push('保持充足饮水，并留意发烧、出血、呕吐或明显乏力等警号。');
      } else if (lang === 'ms') {
        recommendation_lines.push('Sila aturkan semakan di klinik atau hospital dengan segera.');
        recommendation_lines.push('Kekalkan hidrasi, rehat, dan pantau tanda amaran seperti demam, pendarahan, muntah, atau lemah teruk.');
      } else {
        recommendation_lines.push('Please arrange a clinic or hospital review for proper assessment.');
        recommendation_lines.push('Keep good hydration and rest well, and watch for warning signs such as fever, bleeding, vomiting, or severe weakness.');
      }
      if (categories.has('blood')) {
        if (lang === 'zh') recommendation_lines.push('在医生确认前，先避免饮酒、过于油腻的食物和太劳累的活动。');
        else if (lang === 'ms') recommendation_lines.push('Elakkan alkohol, makanan terlalu berminyak, dan aktiviti terlalu memenatkan sehingga disemak.');
        else recommendation_lines.push('Avoid alcohol, very oily food, and heavy exertion until reviewed.');
      }
      if (categories.has('liver')) {
        if (lang === 'zh') recommendation_lines.push('先减少酒精、油炸食物和高脂饮食。');
        else if (lang === 'ms') recommendation_lines.push('Kurangkan alkohol, makanan bergoreng, dan makanan tinggi lemak dahulu.');
        else recommendation_lines.push('Reduce alcohol, fried food, and heavy fatty meals for now.');
      }
      if (categories.has('kidney')) {
        if (lang === 'zh') recommendation_lines.push('注意补水，并按医生建议安排复检。');
        else if (lang === 'ms') recommendation_lines.push('Perhatikan pengambilan cecair dan ikut nasihat doktor tentang ujian ulangan.');
        else recommendation_lines.push('Pay attention to fluid intake and follow the doctor’s advice about repeat testing.');
      }
      if (abnormal.length >= 2) {
        if (lang === 'zh') recommendation_lines.push('由于有多项结果异常，建议把最新和之前的案例一起评估。');
        else if (lang === 'ms') recommendation_lines.push('Kerana beberapa keputusan abnormal, kes lama dan terkini perlu disemak bersama.');
        else recommendation_lines.push('Because this may be a continuing issue, the latest and previous cases should be reviewed together.');
      }
      if (lang === 'zh') recommendation_lines.push('这是 AI 辅助教育支持，不是医生。');
      else if (lang === 'ms') recommendation_lines.push('Ini ialah sokongan pendidikan berasaskan AI sahaja.');
      else recommendation_lines.push('This is AI-assisted educational support only.');
    }

    const severity = abnormal.length === 0 ? 'normal' : abnormal.length >= 2 ? 'urgent' : 'watch';
    const severity_label = abnormal.length === 0 ? I18N[lang].badge_normal || I18N.en.badge_normal : abnormal.length >= 2 ? I18N[lang].badge_urgent || I18N.en.badge_urgent : I18N[lang].badge_review || I18N.en.badge_review;

    return {
      summary_lines,
      recommendation_lines,
      severity,
      severity_label,
      abnormal_count: abnormal.length,
      summary_short: summary_lines[0] || '',
      findings,
      categories: [...categories],
    };
  }

  function loadHistoryItem(item) {
    state.currentResult = item;
    els.reportText.value = item.source_text || '';
    els.fileName.textContent = item.file_name || 'report.txt';
    renderResult(item);
    showToast(I18N[getLang()].copied_note);
    document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderResult(result) {
    const lang = getLang();
    const localized = buildLocalizedResult(result.source_text || '', lang, result);

    els.summaryMeta.textContent = `${I18N[lang].summary_report_prefix} ${result.file_name || ''} • ${result.time_text || ''}`;
    els.recommendMeta.textContent = result.combined ? I18N[lang].summary_report_cont : I18N[lang].summary_report_clear;
    els.summaryRisk.textContent = localized.severity === 'normal' ? I18N[lang].badge_normal : localized.severity === 'urgent' ? I18N[lang].badge_urgent : I18N[lang].badge_review;
    els.summaryRisk.className = `badge rounded-pill ${localized.severity === 'urgent' ? 'badge-danger-soft' : localized.severity === 'watch' ? 'badge-warn' : 'badge-soft'} px-3 py-2`;
    els.recommendTone.textContent = localized.severity === 'urgent' ? I18N[lang].tone_careful : I18N[lang].tone_supportive;
    els.recommendTone.className = `badge rounded-pill ${localized.severity === 'urgent' ? 'badge-warn' : 'badge-soft'} px-3 py-2`;

    els.summaryList.innerHTML = '';
    (localized.summary_lines || []).forEach(line => {
      const li = document.createElement('li');
      li.textContent = line;
      els.summaryList.appendChild(li);
    });

    els.recommendList.innerHTML = '';
    (localized.recommendation_lines || []).forEach(line => {
      const li = document.createElement('li');
      li.textContent = line;
      els.recommendList.appendChild(li);
    });

    els.resultsSection.classList.remove('d-none');
    els.voiceSection.classList.remove('d-none');

    els.metricReports.textContent = String(result.history_count || 0);
    els.metricFlags.textContent = String(localized.abnormal_count || result.abnormal_count || 0);
    els.metricVoice.textContent = '3';
    els.metricOffline.textContent = getCurrentEmail() ? '100%' : '0%';

    state.currentResult = {
      ...result,
      ...localized,
      severity_label: localized.severity === 'normal' ? I18N[lang].badge_normal : localized.severity === 'urgent' ? I18N[lang].badge_urgent : I18N[lang].badge_review
    };
  }

  async function analyze() {
    const email = getCurrentEmail();
    const form = new FormData();
    form.append('text', els.reportText.value || '');
    form.append('lang', getLang());
    form.append('email', email);
    form.append('recovered', els.recoveredCheck.checked ? '1' : '0');
    if (state.currentFile) form.append('report_file', state.currentFile, state.currentFile.name);

    try {
      const res = await fetch('/api/analyze', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analysis failed');
      state.currentResult = data;
      renderResult(data);
      if (email) {
        await refreshHistory();
        await refreshAccountCard();
      }
      showToast(getLang() === 'zh' ? '分析完成。' : getLang() === 'ms' ? 'Analisis selesai.' : 'Analysis complete.');
      document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Analysis failed');
    }
  }

  function handleFile(file) {
    if (!file) return;
    state.currentFile = file;
    els.fileName.textContent = file.name;
    els.reportText.value = '';
    if (els.fileHint) els.fileHint.textContent = getLang() === 'zh' ? '已选择文件。直接点击分析即可。' : getLang() === 'ms' ? 'Fail telah dipilih. Klik analisis terus.' : 'File selected. You can analyse directly.';
    if (file.type.startsWith('text/') || /\.(txt|csv)$/i.test(file.name)) {
      showToast(I18N[getLang()].alert_file_loaded);
    } else if (/\.pdf$/i.test(file.name)) {
      showToast('PDF selected. Click Analyse to extract and analyse text.');
    } else {
      showToast(I18N[getLang()].alert_file_loaded);
    }
  }

  function speak(kind) {
    if (!state.currentResult) return;
    window.speechSynthesis.cancel();
    const localized = buildLocalizedResult(state.currentResult.source_text || '', getLang(), state.currentResult);
    const lines = kind === 'summary' ? (localized.summary_lines || []) : (localized.recommendation_lines || []);
    const text = lines.join(' ');
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = getLang() === 'zh' ? 'zh-CN' : getLang() === 'ms' ? 'ms-MY' : 'en-US';
    utter.rate = qs('#elderMode').checked ? 0.82 : 1;
    window.speechSynthesis.speak(utter);
  }

  function bindEvents() {
    qs('#jumpUploadBtn').addEventListener('click', () => qs('#uploadSection').scrollIntoView({ behavior: 'smooth' }));
    qs('#demoBtn').addEventListener('click', () => loadDemo('sample'));
    qs('#chooseFileBtn').addEventListener('click', () => els.fileInput.click());
    qs('#browseBtn')?.addEventListener('click', () => els.fileInput.click());
    els.dropzone.addEventListener('click', () => els.fileInput.click());
    els.dropzone.addEventListener('dragover', e => { e.preventDefault(); els.dropzone.classList.add('dragover'); });
    els.dropzone.addEventListener('dragleave', () => els.dropzone.classList.remove('dragover'));
    els.dropzone.addEventListener('drop', e => {
      e.preventDefault();
      els.dropzone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    });
    els.fileInput.addEventListener('change', () => {
      if (els.fileInput.files && els.fileInput.files[0]) handleFile(els.fileInput.files[0]);
    });
    qsa('[data-demo]').forEach(btn => btn.addEventListener('click', () => loadDemo(btn.dataset.demo)));
    els.analyseBtn.addEventListener('click', analyze);
    els.historySearch.addEventListener('input', refreshHistory);
    els.readSummaryBtn.addEventListener('click', () => speak('summary'));
    els.readAdviceBtn.addEventListener('click', () => speak('advice'));
    els.stopVoiceBtn.addEventListener('click', () => window.speechSynthesis.cancel());

    els.authCardBtn.addEventListener('click', () => location.href = '/profile.html');
    els.signInHomeBtn?.addEventListener('click', () => location.href = '/profile.html');

    window.addEventListener('userchange', refreshAll);
    window.addEventListener('langchange', refreshAll);
  }

  function setInitialState() {
    const current = getCurrentEmail();
    if (current) {
      const userChip = qs('#homeUserChip');
      if (userChip) userChip.textContent = '...';
    }
  }

  async function refreshAll() {
    applyTranslations();
    updateTopNavActive();
    await refreshAccountCard();
    await refreshHistory();
    if (state.currentResult) renderResult(state.currentResult);
    updateMetrics();
  }

  async function updateMetrics() {
    const email = getCurrentEmail();
    const hist = email ? state.history : [];
    els.metricReports.textContent = String(hist.length || 0);
    els.metricFlags.textContent = String(hist.filter(i => i.severity === 'urgent').length || 0);
    els.metricVoice.textContent = '3';
    els.metricOffline.textContent = email ? '100%' : '0%';
    if (els.metricOffline2) els.metricOffline2.textContent = email ? '100%' : '0%';
    if (email) {
      els.recoveryBanner.classList.remove('d-none');
      els.recoveredCheck.checked = false;
    } else {
      els.recoveryBanner.classList.add('d-none');
    }
    const user = await apiUser(email);
    if (user) {
      els.authCardName.textContent = user.name || email.split('@')[0];
      els.authCardEmail.textContent = user.email || email;
    }
  }

  async function init() {
    cacheEls();
    bindEvents();
    loadDemo('sample');
    await refreshAll();
    updateMetrics();
  }

  return { init, refreshAll, refreshHistory, refreshAccountCard, updateMetrics, renderResult };
})();

document.addEventListener('DOMContentLoaded', () => {
  HomeApp.init();
});
