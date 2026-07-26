const state = { auth: { admin: false, user: false }, currentView: 'home', currentServerId: null };

async function loadState() {
  const response = await fetch('/api/state');
  const data = await response.json();
  return data;
}

async function refreshDashboard() {
  const data = await loadState();
  renderStats(data);
  renderEvents(data);
  renderServerSelector(data);
  renderProtectionCards(data);
  renderLogs(data);
  renderBackups(data);
  renderReceipts(data);
  renderRequests(data);
  renderAlerts(data);
  const userCodeInput = document.getElementById('userCode');
  const adminOneInput = document.getElementById('adminOne');
  const adminTwoInput = document.getElementById('adminTwo');
  const adminThreeInput = document.getElementById('adminThree');
  if (userCodeInput) userCodeInput.value = data.access?.userCode || 'Zasq';
  if (adminOneInput) adminOneInput.value = data.access?.admin?.step1 || 'fqas';
  if (adminTwoInput) adminTwoInput.value = data.access?.admin?.step2 || 'saqf';
  if (adminThreeInput) adminThreeInput.value = data.access?.admin?.step3 || '911515';
}

function renderStats(data) {
  const statsGrid = document.getElementById('statsGrid');
  const cards = [
    { label: 'حالة البوت', value: data.bot?.status || 'offline' },
    { label: 'عدد السيرفرات', value: data.stats?.servers || 0 },
    { label: 'عدد المستخدمين', value: data.stats?.users || 0 },
    { label: 'عدد عمليات الحماية', value: data.stats?.events || 0 }
  ];
  statsGrid.innerHTML = cards.map(card => `<div class="card"><h4>${card.label}</h4><p>${card.value}</p></div>`).join('');
}

function renderEvents(data) {
  const list = document.getElementById('eventList');
  list.innerHTML = (data.logs || []).slice(0, 6).map(log => `<li>${log.action} — ${log.result}</li>`).join('');
}

function renderServerSelector(data) {
  const select = document.getElementById('serverSelect');
  select.innerHTML = (data.servers || []).map(server => `<option value="${server.id}" ${server.id === data.selectedServerId ? 'selected' : ''}>${server.name}</option>`).join('');
  const status = document.getElementById('serverStatus');
  const current = data.servers.find(server => server.id === data.selectedServerId) || data.servers[0];
  status.textContent = current?.botConnected ? 'متصل' : 'غير متصل';
  state.currentServerId = current?.id;
}

function renderProtectionCards(data) {
  const container = document.getElementById('protectionCards');
  const server = data.servers.find(server => server.id === data.selectedServerId) || data.servers[0];
  const settings = server?.settings || {};
  const cards = Object.entries(settings).map(([key, value]) => {
    const enabled = value.enabled ?? value === true;
    const priority = value.priority || 'متوسطة';
    const label = {
      spam: 'حماية السبام',
      links: 'حماية الروابط',
      invites: 'حماية الدعوات',
      raid: 'حماية الهجمات'
    }[key.toLowerCase()] || key.replace(/([A-Z])/g, ' $1').replace(/^./, char => char.toUpperCase());
    return `<div class="protection-item card">
      <div class="protection-main">
        <div>
          <h4>${label}</h4>
          <p>${enabled ? 'مفعلة' : 'متوقفة'}</p>
        </div>
        <span class="protection-badge">${priority}</span>
      </div>
      <div class="protection-actions">
        <button class="ghost" data-action="up" data-key="${key}">▲</button>
        <button class="ghost" data-action="down" data-key="${key}">▼</button>
        <button class="primary-btn" data-action="confirm" data-key="${key}">${enabled ? 'تأكيد' : 'تشغيل'}</button>
      </div>
    </div>`;
  });
  container.innerHTML = cards.join('');
  container.querySelectorAll('[data-action]').forEach(button => {
    button.addEventListener('click', () => {
      const key = button.dataset.key;
      const serverSettings = server.settings[key];
      if (!serverSettings) return;
      if (button.dataset.action === 'up') {
        serverSettings.priority = 'أعلى';
      } else if (button.dataset.action === 'down') {
        serverSettings.priority = 'أدنى';
      } else if (button.dataset.action === 'confirm') {
        serverSettings.enabled = true;
        saveChanges();
      }
      renderProtectionCards(data);
    });
  });
}

function renderLogs(data) {
  const list = document.getElementById('logsList');
  list.innerHTML = `<ul>${(data.logs || []).map(log => `<li>${log.time} — ${log.actor} — ${log.action} — ${log.result}</li>`).join('')}</ul>`;
}

function renderBackups(data) {
  const list = document.getElementById('backupsList');
  const backups = (data.backups || []).length ? data.backups : [{ id: 'backup-001', name: 'نسخة افتراضية', createdAt: new Date().toISOString() }];
  list.innerHTML = backups.map(item => `<div class="card"><h4>${item.name}</h4><p>${item.createdAt}</p></div>`).join('');
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const temp = document.createElement('textarea');
  temp.value = text;
  temp.setAttribute('readonly', '');
  temp.style.position = 'fixed';
  temp.style.left = '-9999px';
  document.body.appendChild(temp);
  temp.select();
  document.execCommand('copy');
  document.body.removeChild(temp);
}

function attachReceiptCopyHandlers(container) {
  if (!container) return;
  container.querySelectorAll('[data-copy-receipt]').forEach(button => {
    button.addEventListener('click', async () => {
      await copyTextToClipboard(button.dataset.copyReceipt);
      const previous = button.textContent;
      button.textContent = 'تم النسخ';
      setTimeout(() => {
        button.textContent = previous;
      }, 1400);
    });
  });
}

function renderReceipts(data) {
  const container = document.getElementById('receiptList');
  const adminContainer = document.getElementById('adminReceiptList');
  const receipts = data.receipts || [];
  const markup = receipts.length
    ? receipts.map(receipt => `
        <div class="card">
          <div class="section-head">
            <div>
              <h4>${receipt.code}</h4>
              <p>${receipt.reason}</p>
            </div>
            <button class="ghost" data-copy-receipt="${receipt.code}">نسخ</button>
          </div>
          <small>${new Date(receipt.createdAt).toLocaleString('ar-EG')}</small>
        </div>
      `).join('')
    : '<div class="card"><h4>لا توجد إيصالات بعد</h4><p>سيظهر الإيصال هنا عند خطأ الكود أو عند طلب تجربة.</p></div>';

  if (container) {
    container.innerHTML = markup;
    attachReceiptCopyHandlers(container);
  }

  if (adminContainer) {
    adminContainer.innerHTML = markup;
    attachReceiptCopyHandlers(adminContainer);
  }
}

function renderRequests(data) {
  const container = document.getElementById('requestList');
  const adminContainer = document.getElementById('adminRequestList');
  const requests = data.requests || [];
  const markup = requests.length
    ? requests.map(request => `<div class="card"><h4>${request.name}</h4><p>${request.note}</p><small>${request.status} • ${new Date(request.createdAt).toLocaleString('ar-EG')}</small></div>`).join('')
    : '<div class="card"><h4>لا توجد طلبات بعد</h4><p>سيظهر طلب التجربة هنا.</p></div>';
  if (container) container.innerHTML = markup;
  if (adminContainer) adminContainer.innerHTML = markup;
}

function renderAlerts(data) {
  const container = document.getElementById('sharedAlerts');
  if (!container) return;
  const alerts = data.alerts || [];
  container.innerHTML = alerts.length
    ? alerts.map(alert => `<div class="alert-card"><h4>${alert.title}</h4><p>${alert.detail}</p><small>${new Date(alert.createdAt).toLocaleString('ar-EG')}</small></div>`).join('')
    : '<div class="alert-card"><h4>لا توجد تنبيهات</h4><p>سيظهر أي نشاط جديد هنا.</p></div>';
}

function playSound(variant = 'success') {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioContext();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = variant === 'error' ? 'sawtooth' : 'triangle';
    oscillator.frequency.value = variant === 'error' ? 260 : 440;
    gain.gain.value = 0.12;
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.11);
    setTimeout(() => ctx.close(), 200);
  } catch (err) {
    // Some browsers block audio without gesture; ignore.
  }
}

function showToast(message, variant = 'success') {
  playSound(variant);
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = `toast ${variant}`;
  toast.textContent = message;
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add('visible'));
  setTimeout(() => {
    toast.classList.remove('visible');
    setTimeout(() => toast.remove(), 250);
  }, 3200);
}

function resolveViewElement(viewName) {
  const directView = document.getElementById(viewName);
  if (directView) return directView;
  const suffixedView = document.getElementById(`${viewName}View`);
  if (suffixedView) return suffixedView;
  return document.getElementById('homeView');
}

function bindViewSwitching() {
  document.querySelectorAll('.nav-btn').forEach(button => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
      button.classList.add('active');
      document.querySelectorAll('.view').forEach(view => view.classList.remove('active'));
      const targetView = resolveViewElement(button.dataset.view);
      targetView.classList.add('active');
    });
  });
}

async function saveChanges() {
  const data = await loadState();
  const payload = {
    actor: 'Admin',
    serverId: state.currentServerId || data.selectedServerId,
    settings: (data.servers.find(server => server.id === state.currentServerId) || data.servers[0]).settings || {}
  };
  try {
    const response = await fetch('/api/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    if (result.success) {
      showToast('تم حفظ التعديلات بنجاح');
    } else {
      showToast('فشل حفظ التعديلات', 'error');
    }
  } catch (error) {
    showToast('خطأ في الاتصال بالخادم', 'error');
  }
}

function bindModal(buttonId, modalId) {
  document.getElementById(buttonId).addEventListener('click', () => document.getElementById(modalId).classList.remove('hidden'));
  document.querySelectorAll(`[data-close="${modalId}"]`).forEach(button => button.addEventListener('click', () => document.getElementById(modalId).classList.add('hidden')));
}

function setAuthMode(mode) {
  state.auth.admin = mode === 'admin';
  state.auth.user = mode === 'user';
  const badge = document.getElementById('userBadge');
  badge.textContent = mode === 'admin' ? 'إدارة عليا' : mode === 'user' ? 'مستخدم' : 'غير مسجل';
  const banner = document.getElementById('authBanner');
  banner.classList.remove('hidden');
  banner.textContent = mode === 'admin' ? '✅ تم الدخول إلى لوحة الإدارة العليا' : mode === 'user' ? '✅ تم الدخول إلى لوحة المستخدم' : 'ℹ️ الرجاء تسجيل الدخول';

  document.getElementById('mainNav').classList.toggle('hidden-nav', mode !== 'none');
  document.getElementById('adminNav').classList.toggle('active', mode === 'admin');
  document.getElementById('userNav').classList.toggle('active', mode === 'user');

  document.querySelectorAll('.view').forEach(view => view.classList.remove('active'));
  if (mode === 'admin') {
    document.getElementById('adminPanelView').classList.add('active');
  } else if (mode === 'user') {
    document.getElementById('userPanelView').classList.add('active');
  } else {
    document.getElementById('homeView').classList.add('active');
  }
}

async function init() {
  bindViewSwitching();
  bindModal('adminIconBtn', 'adminModal');
  bindModal('userIconBtn', 'userModal');
  document.getElementById('discordLoginBtn').addEventListener('click', () => {
    document.getElementById('loginPage').classList.remove('hidden');
  });
  document.getElementById('discordAuthBtn').addEventListener('click', async () => {
    const response = await fetch('/auth/discord?name=Demo%20User&discordId=demo-user&servers=server-001,server-002');
    const payload = await response.json();
    if (payload.success) {
      document.getElementById('userBadge').textContent = `مرحباً ${payload.user.username}`;
      document.getElementById('loginPage').classList.add('hidden');
      await refreshDashboard();
      showToast('تم تسجيل الدخول بنجاح كـ Demo User');
    }
  });
  document.getElementById('backToHomeBtn').addEventListener('click', () => {
    document.getElementById('loginPage').classList.add('hidden');
    showToast('تم إغلاق شاشة تسجيل الدخول');
  });
  document.getElementById('enterBtn').addEventListener('click', () => {
    document.getElementById('introOverlay').classList.add('hidden');
    document.querySelector('.app-shell').classList.add('active');
    setAuthMode('none');
    showToast('مرحباً! يمكنك الآن استكشاف لوحة التحكم.');
  });
  document.getElementById('skipIntroBtn').addEventListener('click', () => {
    document.getElementById('introOverlay').classList.add('hidden');
    document.querySelector('.app-shell').classList.add('active');
    showToast('تم تخطي المقدمة.');
  });
  document.getElementById('saveTopBtn').addEventListener('click', saveChanges);
  document.getElementById('saveProtectionBtn').addEventListener('click', saveChanges);
  document.getElementById('saveSettingsBtn').addEventListener('click', saveChanges);
  document.getElementById('finishSessionBtn')?.addEventListener('click', () => {
    const banner = document.getElementById('authBanner');
    banner.classList.remove('hidden');
    banner.textContent = '🛑 تم إنهاء الجلسة بنجاح — شكراً لاستخدامك لوحة Black Panda Security';
    document.querySelector('.app-shell').classList.remove('active');
    document.getElementById('finishOverlay').classList.remove('hidden');
    document.getElementById('userBadge').textContent = 'غير مسجل';
    document.getElementById('authBanner').classList.add('hidden');
    showToast('تم إنهاء الجلسة. يمكنك البدء من جديد الآن.', 'success');
  });
  document.getElementById('restartSessionBtn')?.addEventListener('click', () => {
    document.getElementById('finishOverlay').classList.add('hidden');
    document.getElementById('introOverlay').classList.remove('hidden');
    showToast('الآن بإمكانك البدء من جديد');
  });
  document.getElementById('copyAllReceiptsBtn')?.addEventListener('click', async () => {
    const data = await loadState();
    const codes = (data.receipts || []).map(item => item.code).join('\n');
    await copyTextToClipboard(codes);
    const button = document.getElementById('copyAllReceiptsBtn');
    const previous = button.textContent;
    button.textContent = 'تم النسخ';
    setTimeout(() => {
      button.textContent = previous;
    }, 1400);
  });
  document.getElementById('trialRequestBtn').addEventListener('click', async () => {
    const name = document.getElementById('trialName').value || 'مستخدم جديد';
    const email = document.getElementById('trialEmail').value || 'غير محدد';
    const note = document.getElementById('trialNote').value || 'طلب تجربة';
    const response = await fetch('/api/trial/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, note })
    });
    const result = await response.json();
    const message = document.getElementById('trialMessage');
    message.className = 'status-message';
    if (result.success) {
      message.classList.add('success');
      message.textContent = '✅ تم إرسال طلب التجربة بنجاح';
      document.getElementById('trialName').value = '';
      document.getElementById('trialEmail').value = '';
      document.getElementById('trialNote').value = '';
      if (result.receipt) {
        const receiptBox = document.getElementById('receiptBox');
        receiptBox.innerHTML = `
          <div class="card">
            <div class="section-head">
              <div>
                <h4>إيصالك</h4>
                <p>الرمز: ${result.receipt.code}</p>
              </div>
              <button class="ghost" data-copy-receipt="${result.receipt.code}">نسخ</button>
            </div>
            <p>السبب: ${result.receipt.reason}</p>
          </div>
        `;
        receiptBox.querySelector('[data-copy-receipt]')?.addEventListener('click', async () => {
          const button = receiptBox.querySelector('[data-copy-receipt]');
          await copyTextToClipboard(button.dataset.copyReceipt);
          button.textContent = 'تم النسخ';
          setTimeout(() => {
            button.textContent = 'نسخ';
          }, 1400);
        });
      }
      await refreshDashboard();
    } else {
      message.classList.add('error');
      message.textContent = '❌ فشل إرسال الطلب';
    }
  });
  document.getElementById('confirmAdminBtn').addEventListener('click', async () => {
    const payload = {
      step1: document.getElementById('adminStep1').value,
      step2: document.getElementById('adminStep2').value,
      step3: document.getElementById('adminStep3').value,
      actor: 'Admin'
    };
    const response = await fetch('/api/admin/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    const message = document.getElementById('adminMessage');
    message.className = 'status-message';
    if (result.success) {
      message.classList.add('success');
      message.textContent = '✅ تم فتح الإدارة العليا بنجاح';
      setAuthMode('admin');
      document.getElementById('adminModal').classList.add('hidden');
    } else {
      message.classList.add('error');
      message.textContent = '❌ كلمة المرور غير صحيحة';
    }
  });
  document.getElementById('confirmUserBtn').addEventListener('click', async () => {
    const payload = {
      code: document.getElementById('userCodeInput').value,
      actor: 'User'
    };
    const response = await fetch('/api/user/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const result = await response.json();
    const message = document.getElementById('userMessage');
    message.className = 'status-message';
    if (result.success) {
      message.classList.add('success');
      message.textContent = '✅ تم فتح لوحة المستخدم بنجاح';
      setAuthMode('user');
      document.getElementById('userModal').classList.add('hidden');
      showToast('تم فتح لوحة المستخدم بنجاح');
    } else {
      message.classList.add('error');
      message.textContent = `❌ ${result.message || 'رمز الدخول غير صحيح'}`;
      document.getElementById('userModal')?.classList.add('shake');
      setTimeout(() => document.getElementById('userModal')?.classList.remove('shake'), 350);
      playSound('error');
      if (result.receipt) {
        const receiptBox = document.getElementById('receiptBox');
        receiptBox.innerHTML = `
          <div class="card">
            <div class="section-head">
              <div>
                <h4>إيصال خطأ الكود</h4>
                <p>الرمز: ${result.receipt.code}</p>
              </div>
              <button class="ghost" data-copy-receipt="${result.receipt.code}">نسخ الإيصال</button>
            </div>
            <p>السبب: ${result.receipt.reason}</p>
          </div>
        `;
        receiptBox.querySelector('[data-copy-receipt]')?.addEventListener('click', async () => {
          const button = receiptBox.querySelector('[data-copy-receipt]');
          await copyTextToClipboard(button.dataset.copyReceipt);
          button.textContent = 'تم النسخ';
          setTimeout(() => {
            button.textContent = 'نسخ الإيصال';
          }, 1400);
        });
      }
      await refreshDashboard();
    }
  });
  document.getElementById('serverSelect').addEventListener('change', async (event) => {
    const serverId = event.target.value;
    const data = await loadState();
    const server = data.servers.find(item => item.id === serverId) || data.servers[0];
    state.currentServerId = server?.id;
    renderProtectionCards(data);
  });

  await refreshDashboard();
}

init();
