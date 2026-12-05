// ===== Categories (inspired by Cash Account.xlsx) =====
const CATEGORIES = {
  expense: [
    { id: 'transport', name: '交通', icon: '🚌', subs: ['Mini Bus', 'Bus', 'Ferry', 'Taxi', 'Empty R', '高鐵', '其他'] },
    { id: 'food', name: '飲食', icon: '🍜', subs: ['Lunch', 'Dinner', 'M', 'Others', '爭鮮', '芳華', '俺流', '拾一', '其他'] },
    { id: 'family', name: '家庭開支', icon: '🏠', subs: ['For Mom', 'Manage', '01 - PCCW', '02 - CLP', '04 - Gas', '08 - Water', '09 - GOV', '74 - NET', '82 - CMHK'] },
    { id: 'subscription', name: '訂閱服務', icon: '📱', subs: ['Netflix', 'Disney+', 'Apple TV', 'Adobe', 'iCloud', 'Patreon', 'Steam', '其他'] },
    { id: 'shopping', name: '購物', icon: '🛍️', subs: ['amazon_jp', 'amazon_uk', 'Book_tw', 'Uniqlo/GU', 'MUJI', 'Tenso', 'New Balance', '其他'] },
    { id: 'entertainment', name: '娛樂', icon: '🎬', subs: ['Movie', '其他'] },
    { id: 'donation', name: '捐款', icon: '💝', subs: ['Donation'] },
    { id: 'other', name: '其他支出', icon: '📦', subs: ['Credit Card', 'Others - 1', 'Others - 2', '其他'] },
  ],
  income: [
    { id: 'salary', name: '薪金 / 定期', icon: '💼', subs: ['OD', '薪金', '其他'] },
    { id: 'commission', name: '委託收入', icon: '🎨', subs: ['Commission', '其他'] },
    { id: 'gift', name: '禮物 / 其他收入', icon: '🎁', subs: ['Gift', 'Refund', '其他'] },
  ]
};

const STORAGE_KEY = 'cash_account_v1';
const COMMISSION_KEY = 'cash_account_commissions_v1';
const THEME_KEY = 'cash_account_theme_v1';

const DEFAULT_THEME = {
  primary: '#6c9eff',
  bg: '#0f1117',
  card: '#1a1d27',
  text: '#e8eaed',
  income: '#34d399',
  expense: '#f87171'
};

let transactions = [];
let commissions = [];
let currentType = 'expense';
let categoryChart = null;
let trendChart = null;

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function formatMoney(n) {
  const num = Number(n) || 0;
  return 'HK$ ' + num.toLocaleString('en-HK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('zh-HK', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

function getMonthKey(dateStr) {
  return dateStr ? dateStr.slice(0, 7) : '';
}

function toast(msg, type = 'success') {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast show ' + type;
  setTimeout(() => el.classList.remove('show'), 3000);
}

function loadData() {
  try {
    transactions = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    commissions = JSON.parse(localStorage.getItem(COMMISSION_KEY) || '[]');
  } catch {
    transactions = [];
    commissions = [];
  }
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function saveCommissions() {
  localStorage.setItem(COMMISSION_KEY, JSON.stringify(commissions));
}

// ===== Theme =====
function applyTheme(theme) {
  const root = document.documentElement;
  root.style.setProperty('--primary', theme.primary);
  root.style.setProperty('--bg', theme.bg);
  root.style.setProperty('--bg-card', theme.card);
  root.style.setProperty('--text', theme.text);
  root.style.setProperty('--income', theme.income);
  root.style.setProperty('--expense', theme.expense);
  // derive hover/border roughly
  root.style.setProperty('--bg-hover', theme.card);
  root.style.setProperty('--border', colorMix(theme.card, theme.text, 0.25));
  root.style.setProperty('--text-muted', colorMix(theme.text, theme.bg, 0.45));
}

function colorMix(c1, c2, ratio) {
  // simple fallback – browsers with color-mix handle most cases
  return c1;
}

function loadTheme() {
  try {
    const saved = JSON.parse(localStorage.getItem(THEME_KEY) || 'null');
    return saved || { ...DEFAULT_THEME };
  } catch {
    return { ...DEFAULT_THEME };
  }
}

function saveTheme(theme) {
  localStorage.setItem(THEME_KEY, JSON.stringify(theme));
}

function initTheme() {
  const theme = loadTheme();
  applyTheme(theme);
  document.getElementById('theme-primary').value = theme.primary;
  document.getElementById('theme-bg').value = theme.bg;
  document.getElementById('theme-card').value = theme.card;
  document.getElementById('theme-text').value = theme.text;
  document.getElementById('theme-income').value = theme.income;
  document.getElementById('theme-expense').value = theme.expense;

  const ids = ['theme-primary', 'theme-bg', 'theme-card', 'theme-text', 'theme-income', 'theme-expense'];
  const keys = ['primary', 'bg', 'card', 'text', 'income', 'expense'];
  ids.forEach((id, i) => {
    document.getElementById(id).addEventListener('input', e => {
      const t = loadTheme();
      t[keys[i]] = e.target.value;
      applyTheme(t);
      saveTheme(t);
    });
  });

  document.getElementById('theme-reset-btn').addEventListener('click', () => {
    applyTheme(DEFAULT_THEME);
    saveTheme(DEFAULT_THEME);
    document.getElementById('theme-primary').value = DEFAULT_THEME.primary;
    document.getElementById('theme-bg').value = DEFAULT_THEME.bg;
    document.getElementById('theme-card').value = DEFAULT_THEME.card;
    document.getElementById('theme-text').value = DEFAULT_THEME.text;
    document.getElementById('theme-income').value = DEFAULT_THEME.income;
    document.getElementById('theme-expense').value = DEFAULT_THEME.expense;
    toast('已還原預設配色');
  });
}

// ===== Mobile nav =====
function initMobileNav() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  const open = () => { sidebar.classList.add('open'); overlay.classList.add('open'); };
  const close = () => { sidebar.classList.remove('open'); overlay.classList.remove('open'); };

  document.getElementById('menu-btn').addEventListener('click', open);
  document.getElementById('sidebar-close').addEventListener('click', close);
  overlay.addEventListener('click', close);

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (window.innerWidth <= 900) close();
    });
  });
}

// ===== Navigation =====
function initNav() {
  document.querySelectorAll('.nav-btn, .link-btn[data-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      const view = btn.dataset.view;
      if (!view) return;
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      document.querySelector(`.nav-btn[data-view="${view}"]`)?.classList.add('active');
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      document.getElementById('view-' + view)?.classList.add('active');
      if (view === 'dashboard') renderDashboard();
      if (view === 'transactions') renderTransactions();
      if (view === 'edit') renderEditTable();
      if (view === 'categories') renderCategoryStats();
      if (view === 'commission') renderCommissions();
    });
  });
}

function populateCategorySelect(selectEl, type) {
  const cats = CATEGORIES[type || currentType];
  selectEl.innerHTML = cats.map(c => `<option value="${c.id}">${c.icon} ${c.name}</option>`).join('');
}

function initTypeToggle() {
  document.querySelectorAll('.type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.type-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentType = btn.dataset.type;
      populateCategorySelect(document.getElementById('tx-category'));
    });
  });
}

// ===== Form =====
function initForm() {
  const form = document.getElementById('transaction-form');
  const dateInput = document.getElementById('tx-date');
  dateInput.value = new Date().toISOString().slice(0, 10);

  form.addEventListener('submit', e => {
    e.preventDefault();
    const tx = {
      id: uid(),
      type: currentType,
      date: document.getElementById('tx-date').value,
      category: document.getElementById('tx-category').value,
      subcategory: document.getElementById('tx-subcategory').value.trim(),
      amount: parseFloat(document.getElementById('tx-amount').value) || 0,
      payment: document.getElementById('tx-payment').value,
      note: document.getElementById('tx-note').value.trim(),
      createdAt: new Date().toISOString()
    };
    if (tx.amount <= 0) {
      toast('請輸入有效金額', 'error');
      return;
    }
    transactions.unshift(tx);
    saveTransactions();
    form.reset();
    dateInput.value = new Date().toISOString().slice(0, 10);
    currentType = 'expense';
    document.querySelectorAll('.type-btn').forEach(b => b.classList.toggle('active', b.dataset.type === 'expense'));
    populateCategorySelect(document.getElementById('tx-category'));
    updateBalances();
    toast('已儲存記錄');
    document.querySelector('.nav-btn[data-view="dashboard"]').click();
  });
}

// ===== Receipt OCR =====
function parseReceiptText(text) {
  const result = { amount: null, merchant: null, date: null, raw: text };
  // Amount patterns: $123.45, 123.45, HKD 123, 總計 123.00 etc.
  const amountPatterns = [
    /(?:總[計額]|合計|金額|應付|TOTAL|Total|Amount|HKD?|MOP|USD)?\s*[:：]?\s*\$?\s*(\d{1,6}(?:[.,]\d{1,2})?)/gi,
    /\$\s*(\d{1,6}(?:[.,]\d{2})?)/g,
    /(\d{1,6}\.\d{2})\s*(?:HKD|元|HK\$)?/g
  ];
  let candidates = [];
  for (const re of amountPatterns) {
    let m;
    const r = new RegExp(re.source, re.flags);
    while ((m = r.exec(text)) !== null) {
      const val = parseFloat(m[1].replace(',', '.'));
      if (val > 0 && val < 100000) candidates.push(val);
    }
  }
  if (candidates.length) {
    // prefer larger reasonable amounts (often the total)
    candidates.sort((a, b) => b - a);
    result.amount = candidates[0];
  }

  // Date
  const dateMatch = text.match(/(\d{4}[-\/\.]\d{1,2}[-\/\.]\d{1,2})|(\d{1,2}[-\/\.]\d{1,2}[-\/\.]\d{2,4})/);
  if (dateMatch) {
    let d = dateMatch[0].replace(/\./g, '-').replace(/\//g, '-');
    const parts = d.split('-');
    if (parts[0].length === 4) {
      result.date = `${parts[0]}-${parts[1].padStart(2,'0')}-${parts[2].padStart(2,'0')}`;
    } else if (parts[2].length === 4) {
      result.date = `${parts[2]}-${parts[1].padStart(2,'0')}-${parts[0].padStart(2,'0')}`;
    }
  }

  // Merchant: first non-empty line that isn't pure numbers
  const lines = text.split(/\n/).map(l => l.trim()).filter(l => l.length > 1 && l.length < 40);
  for (const line of lines.slice(0, 8)) {
    if (!/^\d+([.,]\d+)?$/.test(line) && !/^\d{1,2}[-\/]/.test(line) && !/TOTAL|總計|金額/i.test(line)) {
      result.merchant = line;
      break;
    }
  }
  return result;
}

function initScan() {
  const input = document.getElementById('receipt-input');
  const preview = document.getElementById('scan-preview');
  const img = document.getElementById('scan-img');
  const status = document.getElementById('scan-status');
  const rawEl = document.getElementById('scan-raw');
  const clearBtn = document.getElementById('clear-scan-btn');

  input.addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    preview.style.display = 'block';
    clearBtn.style.display = 'inline-flex';
    img.src = URL.createObjectURL(file);
    status.className = 'scan-status';
    status.textContent = '正在辨識文字，請稍候…（首次載入模型可能需時較久）';
    rawEl.style.display = 'none';

    try {
      const { data: { text } } = await Tesseract.recognize(file, 'chi_tra+eng', {
        logger: m => {
          if (m.status === 'recognizing text') {
            status.textContent = `辨識中… ${Math.round(m.progress * 100)}%`;
          }
        }
      });
      rawEl.textContent = text;
      rawEl.style.display = 'block';

      const parsed = parseReceiptText(text);
      if (parsed.amount) {
        document.getElementById('tx-amount').value = parsed.amount;
      }
      if (parsed.merchant) {
        document.getElementById('tx-subcategory').value = parsed.merchant;
      }
      if (parsed.date) {
        document.getElementById('tx-date').value = parsed.date;
      }
      // default to expense
      currentType = 'expense';
      document.querySelectorAll('.type-btn').forEach(b => b.classList.toggle('active', b.dataset.type === 'expense'));
      populateCategorySelect(document.getElementById('tx-category'));
      // try food category
      document.getElementById('tx-category').value = 'food';

      status.className = 'scan-status success';
      status.textContent = parsed.amount
        ? `已填入金額 HK$ ${parsed.amount}${parsed.merchant ? '、店名「' + parsed.merchant + '」' : ''}，請檢查後儲存。`
        : '未能可靠辨識金額，請手動輸入。下方為原始文字供參考。';
    } catch (err) {
      console.error(err);
      status.className = 'scan-status error';
      status.textContent = '辨識失敗，請手動輸入。可改用更清晰的照片再試。';
    }
    input.value = '';
  });

  clearBtn.addEventListener('click', () => {
    preview.style.display = 'none';
    clearBtn.style.display = 'none';
    img.src = '';
    rawEl.textContent = '';
  });
}

// ===== Calculations =====
function getFiltered(monthKey) {
  if (!monthKey) return transactions;
  return transactions.filter(t => getMonthKey(t.date) === monthKey);
}

function calcSummary(list) {
  let income = 0, expense = 0;
  list.forEach(t => {
    if (t.type === 'income') income += t.amount;
    else expense += t.amount;
  });
  return { income, expense, balance: income - expense };
}

function calcTotalBalance() {
  return calcSummary(transactions).balance;
}

function updateBalances() {
  const total = calcTotalBalance();
  document.getElementById('sidebar-balance').textContent = formatMoney(total);
  document.getElementById('mobile-balance').textContent = formatMoney(total).replace('HK$ ', 'HK$');
}

// ===== Dashboard =====
function getAvailableMonths() {
  const set = new Set(transactions.map(t => getMonthKey(t.date)));
  set.add(new Date().toISOString().slice(0, 7));
  return Array.from(set).filter(Boolean).sort().reverse();
}

function populateMonthSelects() {
  const months = getAvailableMonths();
  const opts = months.map(m => {
    const [y, mo] = m.split('-');
    return `<option value="${m}">${y} 年 ${parseInt(mo)} 月</option>`;
  }).join('');
  const sel1 = document.getElementById('month-select');
  const sel2 = document.getElementById('cat-month-select');
  const current = sel1.value || new Date().toISOString().slice(0, 7);
  sel1.innerHTML = opts;
  sel2.innerHTML = opts;
  if (months.includes(current)) {
    sel1.value = current;
    sel2.value = current;
  }
}

function renderDashboard() {
  populateMonthSelects();
  const month = document.getElementById('month-select').value;
  const list = getFiltered(month);
  const { income, expense, balance } = calcSummary(list);
  const total = calcTotalBalance();

  document.getElementById('month-income').textContent = formatMoney(income);
  document.getElementById('month-expense').textContent = formatMoney(expense);
  document.getElementById('month-balance').textContent = formatMoney(balance);
  document.getElementById('total-balance').textContent = formatMoney(total);
  updateBalances();

  const recent = transactions.slice(0, 8);
  const recentEl = document.getElementById('recent-list');
  if (recent.length === 0) {
    recentEl.innerHTML = '<div class="empty-state"><p>尚無交易，開始新增第一筆記錄吧！</p></div>';
  } else {
    recentEl.innerHTML = recent.map(t => {
      const cat = [...CATEGORIES.expense, ...CATEGORIES.income].find(c => c.id === t.category);
      const icon = cat?.icon || '📝';
      return `
        <div class="tx-item">
          <div class="tx-icon ${t.type}">${icon}</div>
          <div class="tx-info">
            <div class="tx-title">${t.subcategory || cat?.name || t.category}</div>
            <div class="tx-meta">${formatDate(t.date)} · ${t.payment}${t.note ? ' · ' + t.note : ''}</div>
          </div>
          <div class="tx-amount ${t.type === 'income' ? 'amount-income' : 'amount-expense'}">
            ${t.type === 'income' ? '+' : '-'}${formatMoney(t.amount).replace('HK$ ', '')}
          </div>
        </div>`;
    }).join('');
  }
  renderCharts(list);
}

function renderCharts(list) {
  const catMap = {};
  list.filter(t => t.type === 'expense').forEach(t => {
    const cat = CATEGORIES.expense.find(c => c.id === t.category);
    const name = cat?.name || t.category;
    catMap[name] = (catMap[name] || 0) + t.amount;
  });
  const labels = Object.keys(catMap);
  const data = Object.values(catMap);

  if (categoryChart) categoryChart.destroy();
  const ctx1 = document.getElementById('category-chart').getContext('2d');
  categoryChart = new Chart(ctx1, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: ['#6c9eff', '#a78bfa', '#34d399', '#f87171', '#fbbf24', '#fb923c', '#38bdf8', '#c084fc', '#4ade80', '#f472b6'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { position: 'right', labels: { color: '#9aa0a6', font: { size: 11, family: "'Noto Sans TC'" } } } }
    }
  });

  const daysInMonth = {};
  list.forEach(t => {
    const d = t.date.slice(8, 10);
    if (!daysInMonth[d]) daysInMonth[d] = { income: 0, expense: 0 };
    if (t.type === 'income') daysInMonth[d].income += t.amount;
    else daysInMonth[d].expense += t.amount;
  });
  const sortedDays = Object.keys(daysInMonth).sort();
  if (trendChart) trendChart.destroy();
  const ctx2 = document.getElementById('trend-chart').getContext('2d');
  trendChart = new Chart(ctx2, {
    type: 'bar',
    data: {
      labels: sortedDays.map(d => d + '日'),
      datasets: [
        { label: '支出', data: sortedDays.map(d => daysInMonth[d].expense), backgroundColor: 'rgba(248,113,113,0.7)', borderRadius: 4 },
        { label: '收入', data: sortedDays.map(d => daysInMonth[d].income), backgroundColor: 'rgba(52,211,153,0.7)', borderRadius: 4 }
      ]
    },
    options: {
      responsive: true,
      scales: {
        x: { ticks: { color: '#9aa0a6' }, grid: { color: 'rgba(255,255,255,0.05)' } },
        y: { ticks: { color: '#9aa0a6' }, grid: { color: 'rgba(255,255,255,0.05)' } }
      },
      plugins: { legend: { labels: { color: '#9aa0a6', font: { family: "'Noto Sans TC'" } } } }
    }
  });
}

// ===== Transactions =====
function populateFilterCategory() {
  const sel = document.getElementById('filter-category');
  const all = [...CATEGORIES.expense, ...CATEGORIES.income];
  sel.innerHTML = '<option value="">全部分類</option>' +
    all.map(c => `<option value="${c.id}">${c.icon} ${c.name}</option>`).join('');
}

function renderTransactions() {
  const month = document.getElementById('filter-month').value;
  const cat = document.getElementById('filter-category').value;
  const type = document.getElementById('filter-type').value;
  let list = [...transactions];
  if (month) list = list.filter(t => getMonthKey(t.date) === month);
  if (cat) list = list.filter(t => t.category === cat);
  if (type) list = list.filter(t => t.type === type);

  const tbody = document.getElementById('tx-table-body');
  const empty = document.getElementById('tx-empty');
  if (list.length === 0) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  tbody.innerHTML = list.map(t => {
    const catObj = [...CATEGORIES.expense, ...CATEGORIES.income].find(c => c.id === t.category);
    return `
      <tr>
        <td>${formatDate(t.date)}</td>
        <td><span class="badge badge-${t.type}">${t.type === 'income' ? '收入' : '支出'}</span></td>
        <td>${catObj?.icon || ''} ${catObj?.name || t.category}</td>
        <td>${t.subcategory || '—'}</td>
        <td class="${t.type === 'income' ? 'amount-income' : 'amount-expense'}">
          ${t.type === 'income' ? '+' : '-'}${formatMoney(t.amount).replace('HK$ ', '')}
        </td>
        <td>${t.payment}</td>
        <td>${t.note || '—'}</td>
        <td>
          <button class="btn-icon" data-edit="${t.id}" title="編輯">✏️</button>
          <button class="btn-icon delete" data-del="${t.id}" title="刪除">🗑️</button>
        </td>
      </tr>`;
  }).join('');

  tbody.querySelectorAll('[data-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!confirm('確定刪除此筆交易？')) return;
      transactions = transactions.filter(t => t.id !== btn.dataset.del);
      saveTransactions();
      renderTransactions();
      updateBalances();
      toast('已刪除');
    });
  });
  tbody.querySelectorAll('[data-edit]').forEach(btn => {
    btn.addEventListener('click', () => openEditModal(btn.dataset.edit));
  });
}

function initTransactionFilters() {
  document.getElementById('filter-month').value = new Date().toISOString().slice(0, 7);
  ['filter-month', 'filter-category', 'filter-type'].forEach(id => {
    document.getElementById(id).addEventListener('change', renderTransactions);
  });
}

// ===== Edit page =====
function renderEditTable() {
  const q = (document.getElementById('edit-search').value || '').toLowerCase().trim();
  const type = document.getElementById('edit-filter-type').value;
  let list = [...transactions];
  if (type) list = list.filter(t => t.type === type);
  if (q) {
    list = list.filter(t => {
      const cat = [...CATEGORIES.expense, ...CATEGORIES.income].find(c => c.id === t.category);
      return (t.subcategory || '').toLowerCase().includes(q) ||
        (t.note || '').toLowerCase().includes(q) ||
        (cat?.name || '').includes(q) ||
        String(t.amount).includes(q) ||
        (t.payment || '').toLowerCase().includes(q);
    });
  }

  const tbody = document.getElementById('edit-table-body');
  const empty = document.getElementById('edit-empty');
  if (list.length === 0) {
    tbody.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  tbody.innerHTML = list.map(t => {
    const catObj = [...CATEGORIES.expense, ...CATEGORIES.income].find(c => c.id === t.category);
    return `
      <tr>
        <td>${formatDate(t.date)}</td>
        <td><span class="badge badge-${t.type}">${t.type === 'income' ? '收入' : '支出'}</span></td>
        <td>${catObj?.icon || ''} ${catObj?.name || t.category}</td>
        <td>${t.subcategory || '—'}</td>
        <td class="${t.type === 'income' ? 'amount-income' : 'amount-expense'}">
          ${formatMoney(t.amount).replace('HK$ ', '')}
        </td>
        <td>${t.payment}</td>
        <td>${t.note || '—'}</td>
        <td>
          <button class="btn-icon" data-edit="${t.id}">✏️ 編輯</button>
          <button class="btn-icon delete" data-del="${t.id}">🗑️</button>
        </td>
      </tr>`;
  }).join('');

  tbody.querySelectorAll('[data-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!confirm('確定刪除？')) return;
      transactions = transactions.filter(t => t.id !== btn.dataset.del);
      saveTransactions();
      renderEditTable();
      updateBalances();
      toast('已刪除');
    });
  });
  tbody.querySelectorAll('[data-edit]').forEach(btn => {
    btn.addEventListener('click', () => openEditModal(btn.dataset.edit));
  });
}

function openEditModal(id) {
  const t = transactions.find(x => x.id === id);
  if (!t) return;
  document.getElementById('edit-id').value = t.id;
  document.getElementById('edit-type').value = t.type;
  document.getElementById('edit-date').value = t.date;
  populateCategorySelect(document.getElementById('edit-category'), t.type);
  document.getElementById('edit-category').value = t.category;
  document.getElementById('edit-subcategory').value = t.subcategory || '';
  document.getElementById('edit-amount').value = t.amount;
  document.getElementById('edit-payment').value = t.payment || 'CAS';
  document.getElementById('edit-note').value = t.note || '';
  document.getElementById('edit-modal').classList.add('open');
}

function initEdit() {
  document.getElementById('edit-search').addEventListener('input', renderEditTable);
  document.getElementById('edit-filter-type').addEventListener('change', renderEditTable);

  document.getElementById('edit-type').addEventListener('change', e => {
    populateCategorySelect(document.getElementById('edit-category'), e.target.value);
  });

  document.getElementById('edit-form').addEventListener('submit', e => {
    e.preventDefault();
    const id = document.getElementById('edit-id').value;
    const idx = transactions.findIndex(t => t.id === id);
    if (idx < 0) return;
    transactions[idx] = {
      ...transactions[idx],
      type: document.getElementById('edit-type').value,
      date: document.getElementById('edit-date').value,
      category: document.getElementById('edit-category').value,
      subcategory: document.getElementById('edit-subcategory').value.trim(),
      amount: parseFloat(document.getElementById('edit-amount').value) || 0,
      payment: document.getElementById('edit-payment').value,
      note: document.getElementById('edit-note').value.trim()
    };
    saveTransactions();
    document.getElementById('edit-modal').classList.remove('open');
    renderEditTable();
    updateBalances();
    toast('已更新');
  });
}

// ===== Categories =====
function renderCategoryStats() {
  populateMonthSelects();
  const month = document.getElementById('cat-month-select').value;
  const list = getFiltered(month).filter(t => t.type === 'expense');
  const total = list.reduce((s, t) => s + t.amount, 0);
  const map = {};
  list.forEach(t => {
    const cat = CATEGORIES.expense.find(c => c.id === t.category);
    const name = cat?.name || t.category;
    const icon = cat?.icon || '📦';
    if (!map[name]) map[name] = { amount: 0, count: 0, icon };
    map[name].amount += t.amount;
    map[name].count += 1;
  });
  const sorted = Object.entries(map).sort((a, b) => b[1].amount - a[1].amount);
  const el = document.getElementById('category-stats');
  if (sorted.length === 0) {
    el.innerHTML = '<div class="empty-state"><p>本月尚無支出紀錄</p></div>';
    return;
  }
  el.innerHTML = sorted.map(([name, { amount, count, icon }]) => {
    const pct = total > 0 ? (amount / total * 100) : 0;
    return `
      <div class="cat-card">
        <div class="cat-card-header">
          <span class="cat-name">${icon} ${name}</span>
          <span class="cat-total">${formatMoney(amount)}</span>
        </div>
        <div class="cat-bar"><div class="cat-bar-fill" style="width:${pct}%"></div></div>
        <div class="cat-count">${count} 筆 · ${pct.toFixed(1)}%</div>
      </div>`;
  }).join('');
}

// ===== Commission =====
function renderCommissions() {
  const tbody = document.getElementById('commission-table-body');
  if (commissions.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--text-muted);padding:40px">尚無委託紀錄</td></tr>';
    return;
  }
  tbody.innerHTML = commissions.map(c => `
    <tr>
      <td><span class="badge badge-${c.status === 'Done' ? 'done' : 'waiting'}">${c.status}</span></td>
      <td>${formatDate(c.date)}</td>
      <td>${c.client}</td>
      <td>${c.project}</td>
      <td class="amount-income">${formatMoney(c.amount)}</td>
      <td class="amount-income">${formatMoney(c.net || c.amount)}</td>
      <td>${c.via}</td>
      <td>${c.remarks || '—'}</td>
      <td>
        <button class="btn-icon" data-edit="${c.id}">✏️</button>
        <button class="btn-icon delete" data-del="${c.id}">🗑️</button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!confirm('確定刪除？')) return;
      commissions = commissions.filter(c => c.id !== btn.dataset.del);
      saveCommissions();
      renderCommissions();
      toast('已刪除');
    });
  });
  tbody.querySelectorAll('[data-edit]').forEach(btn => {
    btn.addEventListener('click', () => openCommissionModal(btn.dataset.edit));
  });
}

function openCommissionModal(id = null) {
  const modal = document.getElementById('commission-modal');
  document.getElementById('commission-form').reset();
  document.getElementById('comm-id').value = '';
  document.getElementById('comm-date').value = new Date().toISOString().slice(0, 10);
  if (id) {
    const c = commissions.find(x => x.id === id);
    if (c) {
      document.getElementById('comm-id').value = c.id;
      document.getElementById('comm-status').value = c.status;
      document.getElementById('comm-date').value = c.date;
      document.getElementById('comm-client').value = c.client;
      document.getElementById('comm-project').value = c.project;
      document.getElementById('comm-amount').value = c.amount;
      document.getElementById('comm-net').value = c.net || '';
      document.getElementById('comm-via').value = c.via;
      document.getElementById('comm-remarks').value = c.remarks || '';
    }
  }
  modal.classList.add('open');
}

function initCommission() {
  document.getElementById('add-commission-btn').addEventListener('click', () => openCommissionModal());
  document.querySelectorAll('.modal-close').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.close;
      if (id) document.getElementById(id).classList.remove('open');
      else btn.closest('.modal')?.classList.remove('open');
    });
  });

  document.getElementById('commission-form').addEventListener('submit', e => {
    e.preventDefault();
    const id = document.getElementById('comm-id').value;
    const data = {
      id: id || uid(),
      status: document.getElementById('comm-status').value,
      date: document.getElementById('comm-date').value,
      client: document.getElementById('comm-client').value.trim(),
      project: document.getElementById('comm-project').value.trim(),
      amount: parseFloat(document.getElementById('comm-amount').value) || 0,
      net: parseFloat(document.getElementById('comm-net').value) || null,
      via: document.getElementById('comm-via').value,
      remarks: document.getElementById('comm-remarks').value.trim()
    };
    if (id) {
      const idx = commissions.findIndex(c => c.id === id);
      if (idx >= 0) commissions[idx] = data;
    } else {
      commissions.unshift(data);
      transactions.unshift({
        id: uid(),
        type: 'income',
        date: data.date,
        category: 'commission',
        subcategory: data.project,
        amount: data.net || data.amount,
        payment: data.via,
        note: `委託：${data.client}`,
        createdAt: new Date().toISOString()
      });
      saveTransactions();
    }
    saveCommissions();
    document.getElementById('commission-modal').classList.remove('open');
    renderCommissions();
    updateBalances();
    toast(id ? '已更新委託' : '已新增委託');
  });
}

// ===== Excel Import / Export =====
function exportXlsx() {
  const wb = XLSX.utils.book_new();

  // Transactions sheet
  const txRows = transactions.map(t => {
    const cat = [...CATEGORIES.expense, ...CATEGORIES.income].find(c => c.id === t.category);
    return {
      '日期': t.date,
      '類型': t.type === 'income' ? '收入' : '支出',
      '分類': cat?.name || t.category,
      '子分類': t.subcategory || '',
      '金額': t.amount,
      '付款方式': t.payment,
      '備註': t.note || '',
      'ID': t.id
    };
  });
  const ws1 = XLSX.utils.json_to_sheet(txRows.length ? txRows : [{ '日期': '', '類型': '', '分類': '', '子分類': '', '金額': '', '付款方式': '', '備註': '', 'ID': '' }]);
  XLSX.utils.book_append_sheet(wb, ws1, 'Transactions');

  // Commissions
  const cRows = commissions.map(c => ({
    '狀態': c.status,
    '日期': c.date,
    '客戶': c.client,
    '專案': c.project,
    '金額': c.amount,
    '實收': c.net || c.amount,
    '付款方式': c.via,
    '備註': c.remarks || '',
    'ID': c.id
  }));
  const ws2 = XLSX.utils.json_to_sheet(cRows.length ? cRows : [{ '狀態': '', '日期': '', '客戶': '', '專案': '', '金額': '', '實收': '', '付款方式': '', '備註': '', 'ID': '' }]);
  XLSX.utils.book_append_sheet(wb, ws2, 'Commission');

  XLSX.writeFile(wb, `CashAccount_${new Date().toISOString().slice(0, 10)}.xlsx`);
  toast('已匯出 Excel');
}

function importXlsx(file) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = new Uint8Array(e.target.result);
      const wb = XLSX.read(data, { type: 'array' });

      // Transactions
      if (wb.SheetNames.includes('Transactions')) {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets['Transactions']);
        const imported = rows.filter(r => r['日期'] || r['金額']).map(r => {
          const type = (r['類型'] === '收入' || r['類型'] === 'income') ? 'income' : 'expense';
          const catName = r['分類'] || '';
          const allCats = [...CATEGORIES.expense, ...CATEGORIES.income];
          const cat = allCats.find(c => c.name === catName || c.id === catName) ||
            allCats.find(c => type === 'income' ? c.id === 'gift' : c.id === 'other');
          return {
            id: r['ID'] || uid(),
            type,
            date: String(r['日期']).slice(0, 10),
            category: cat?.id || (type === 'income' ? 'gift' : 'other'),
            subcategory: r['子分類'] || '',
            amount: parseFloat(r['金額']) || 0,
            payment: r['付款方式'] || 'CAS',
            note: r['備註'] || '',
            createdAt: new Date().toISOString()
          };
        });
        if (imported.length) {
          // merge by id or replace
          const ids = new Set(imported.map(t => t.id));
          transactions = transactions.filter(t => !ids.has(t.id)).concat(imported);
          // sort by date desc
          transactions.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
          saveTransactions();
        }
      }

      if (wb.SheetNames.includes('Commission')) {
        const rows = XLSX.utils.sheet_to_json(wb.Sheets['Commission']);
        const imported = rows.filter(r => r['客戶'] || r['專案']).map(r => ({
          id: r['ID'] || uid(),
          status: r['狀態'] || 'Done',
          date: String(r['日期']).slice(0, 10),
          client: r['客戶'] || '',
          project: r['專案'] || '',
          amount: parseFloat(r['金額']) || 0,
          net: parseFloat(r['實收']) || null,
          via: r['付款方式'] || 'WEB',
          remarks: r['備註'] || ''
        }));
        if (imported.length) {
          const ids = new Set(imported.map(c => c.id));
          commissions = commissions.filter(c => !ids.has(c.id)).concat(imported);
          saveCommissions();
        }
      }

      updateBalances();
      renderDashboard();
      toast('Excel 匯入完成');
    } catch (err) {
      console.error(err);
      toast('匯入失敗，請確認檔案格式', 'error');
    }
  };
  reader.readAsArrayBuffer(file);
}

// ===== Settings (JSON + clear) =====
function initSettings() {
  document.getElementById('export-xlsx-btn').addEventListener('click', exportXlsx);
  document.getElementById('import-xlsx-btn').addEventListener('click', () => {
    document.getElementById('import-xlsx-file').click();
  });
  document.getElementById('import-xlsx-file').addEventListener('change', e => {
    const f = e.target.files[0];
    if (f) importXlsx(f);
    e.target.value = '';
  });

  document.getElementById('export-json-btn').addEventListener('click', () => {
    const data = { transactions, commissions, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cash-account-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('已匯出 JSON');
  });

  document.getElementById('import-json-btn').addEventListener('click', () => {
    document.getElementById('import-json-file').click();
  });
  document.getElementById('import-json-file').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const data = JSON.parse(ev.target.result);
        if (data.transactions) transactions = data.transactions;
        if (data.commissions) commissions = data.commissions;
        saveTransactions();
        saveCommissions();
        updateBalances();
        renderDashboard();
        toast('JSON 匯入成功');
      } catch {
        toast('匯入失敗', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  document.getElementById('clear-btn').addEventListener('click', () => {
    if (!confirm('確定清除所有資料？無法復原。')) return;
    if (!confirm('再次確認？')) return;
    transactions = [];
    commissions = [];
    saveTransactions();
    saveCommissions();
    updateBalances();
    renderDashboard();
    toast('已清除');
  });
}

function initMonthSelects() {
  document.getElementById('month-select').addEventListener('change', renderDashboard);
  document.getElementById('cat-month-select').addEventListener('change', renderCategoryStats);
}

function seedDemoIfEmpty() {
  if (transactions.length > 0) return;
  const today = new Date();
  const samples = [
    { type: 'expense', category: 'food', subcategory: '芳華', amount: 68, payment: 'CAS', note: '午餐' },
    { type: 'expense', category: 'subscription', subcategory: 'Netflix', amount: 98.98, payment: 'CRE' },
    { type: 'expense', category: 'food', subcategory: '俺流', amount: 64, payment: 'CRE' },
    { type: 'expense', category: 'transport', subcategory: 'Taxi', amount: 32.05, payment: 'CRE' },
    { type: 'income', category: 'salary', subcategory: 'OD 202607', amount: 8400, payment: 'ATM', note: '月薪' },
    { type: 'expense', category: 'family', subcategory: 'For Mom', amount: 2000, payment: 'CAS' },
    { type: 'expense', category: 'family', subcategory: 'Manage', amount: 900, payment: 'CAS' },
    { type: 'expense', category: 'subscription', subcategory: 'Patreon', amount: 23.99, payment: 'CRE' },
  ];
  samples.forEach((s, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    transactions.push({
      id: uid(),
      ...s,
      date: d.toISOString().slice(0, 10),
      createdAt: new Date().toISOString()
    });
  });
  saveTransactions();
}

document.addEventListener('DOMContentLoaded', () => {
  loadData();
  seedDemoIfEmpty();
  initTheme();
  initMobileNav();
  initNav();
  initTypeToggle();
  populateCategorySelect(document.getElementById('tx-category'));
  initForm();
  initScan();
  populateFilterCategory();
  initTransactionFilters();
  initEdit();
  initCommission();
  initSettings();
  initMonthSelects();
  renderDashboard();
});
