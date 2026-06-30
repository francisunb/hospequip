// script.js - versão funcional final com histórico de áreas e movimentação
document.addEventListener('DOMContentLoaded', () => {
  renderInventoryTable();
  setupMoveModal();
  setupHistoryModal();

  const form = document.getElementById('equip-form');
  if (form) {
    document.getElementById('calcBtn').addEventListener('click', calculateNextMaintenance);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (validateForm()) {
        const equipment = readForm();
        addEquipment(equipment);
        alert('Mensagem enviada');
        form.reset();
        document.getElementById('nextMaintenance').value = '';
      }
    });
    ['lastMaintenance','arrival','interval'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', calculateNextMaintenance);
    });
  }

  const applyFilter = document.getElementById('applyFilter');
  if (applyFilter) applyFilter.addEventListener('click', applyReportFilter);
  const exportCsv = document.getElementById('exportCsv');
  if (exportCsv) exportCsv.addEventListener('click', exportFilteredCsv);
});

/* ---------- Storage helpers ---------- */
const STORAGE_KEY = 'hospequip_inventory';

function loadInventory() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : [];
}

function saveInventory(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

/* ---------- Render tabela ---------- */
function renderInventoryTable() {
  const tbody = document.querySelector('#inventory-table tbody');
  if (!tbody) return;
  tbody.innerHTML = '';
  const list = loadInventory();
  list.forEach((item) => {
    const lastMoved = (Array.isArray(item.history) && item.history.length > 0) ? item.history[item.history.length - 1].movedAt : '';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${escapeHtml(item.code)}</td>
      <td>${escapeHtml(item.name)}</td>
      <td>${escapeHtml(item.area || '')}</td>
      <td>${escapeHtml(item.arrival)}</td>
      <td>${escapeHtml(item.lastMaintenance || '')}</td>
      <td>${escapeHtml(item.nextMaintenance)}</td>
      <td>${escapeHtml(String(item.interval))}</td>
      <td>${escapeHtml(item.status)}</td>
      <td>${escapeHtml(lastMoved)}</td>
      <td>
        <button class="btn-outline" onclick="openMoveModal('${item.code}')">Mover</button>
        <button class="btn-outline" onclick="openHistoryModal('${item.code}')">Histórico</button>
        <button class="btn-outline" onclick="removeEquipment('${item.code}')">Excluir</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

/* ---------- CRUD front-end ---------- */
function addEquipment(equipment) {
  const list = loadInventory();
  if (list.some(i => i.code === equipment.code)) {
    alert('Código já existe. Use outro código.');
    return;
  }
  // inicializa history se não existir
  if (!Array.isArray(equipment.history)) equipment.history = [];
  // registra entrada inicial no histórico (chegada)
  equipment.history.push({ area: equipment.area || '', movedAt: equipment.arrival || '', from: '' });
  list.push(equipment);
  saveInventory(list);
  renderInventoryTable();
}

function removeEquipment(code) {
  if (!confirm('Confirma exclusão do equipamento ' + code + '?')) return;
  let list = loadInventory();
  list = list.filter(i => i.code !== code);
  saveInventory(list);
  renderInventoryTable();
}

/* ---------- Form helpers ---------- */
function readForm() {
  const code = document.getElementById('code').value.trim();
  const name = document.getElementById('name').value.trim();
  const arrival = document.getElementById('arrival').value;
  const area = document.getElementById('area').value;
  const lastMaintenance = document.getElementById('lastMaintenance').value;
  const interval = parseInt(document.getElementById('interval').value, 10);
  const nextMaintenance = document.getElementById('nextMaintenance').value;
  const status = document.querySelector('input[name="status"]:checked').value;
  const responsible = document.getElementById('responsible').value.trim();
  const notes = document.getElementById('notes').value.trim();
  const fileInput = document.getElementById('file');
  const fileName = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0].name : '';
  return { code, name, arrival, lastMaintenance, interval, nextMaintenance, status, responsible, notes, fileName, area, history: [] };
}

function validateForm() {
  const form = document.getElementById('equip-form');
  if (!form.checkValidity()) {
    form.reportValidity();
    return false;
  }
  const arrival = document.getElementById('arrival').value;
  if (arrival && new Date(arrival) > new Date()) {
    alert('Data de chegada não pode ser futura.');
    return false;
  }
  const last = document.getElementById('lastMaintenance').value;
  if (last && new Date(last) > new Date()) {
    alert('Data da última manutenção não pode ser futura.');
    return false;
  }
  const next = document.getElementById('nextMaintenance').value;
  if (!next) {
    alert('Calcule a próxima manutenção antes de enviar.');
    return false;
  }
  return true;
}

/* ---------- Cálculo de próxima manutenção ---------- */
function calculateNextMaintenance() {
  const last = document.getElementById('lastMaintenance').value;
  const arrival = document.getElementById('arrival').value;
  const interval = parseInt(document.getElementById('interval').value, 10);
  let baseDate = null;
  if (last) baseDate = new Date(last);
  else if (arrival) baseDate = new Date(arrival);
  else {
    alert('Informe data de chegada ou última manutenção para calcular.');
    return;
  }
  if (!interval || isNaN(interval) || interval < 1) {
    alert('Informe um intervalo válido (dias).');
    return;
  }
  const next = new Date(baseDate);
  next.setDate(next.getDate() + interval);
  const yyyy = next.getFullYear();
  const mm = String(next.getMonth() + 1).padStart(2, '0');
  const dd = String(next.getDate()).padStart(2, '0');
  document.getElementById('nextMaintenance').value = `${yyyy}-${mm}-${dd}`;
}

/* ---------- Movimentação entre áreas (modal) ---------- */
function setupMoveModal() {
  const moveForm = document.getElementById('moveForm');
  if (!moveForm) return;
  // default date = today
  const today = new Date().toISOString().slice(0,10);
  document.getElementById('moveDate').value = today;

  moveForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = document.getElementById('moveCode').value;
    const newArea = document.getElementById('moveArea').value;
    const movedAt = document.getElementById('moveDate').value;
    const note = document.getElementById('moveNote').value.trim();
    if (!code || !newArea || !movedAt) {
      alert('Preencha todos os campos da movimentação.');
      return;
    }
    confirmMove(code, newArea, movedAt, note);
  });
}

function openMoveModal(code) {
  const modal = document.getElementById('moveModal');
  modal.setAttribute('aria-hidden','false');
  document.getElementById('moveCode').value = code;
  // preenche área atual como padrão
  const item = loadInventory().find(i => i.code === code);
  if (item) {
    document.getElementById('moveArea').value = item.area || '';
    // default date = today
    document.getElementById('moveDate').value = new Date().toISOString().slice(0,10);
    document.getElementById('moveNote').value = '';
  }
}

function closeMoveModal() {
  const modal = document.getElementById('moveModal');
  modal.setAttribute('aria-hidden','true');
}

function confirmMove(code, newArea, movedAt, note) {
  const list = loadInventory();
  const idx = list.findIndex(i => i.code === code);
  if (idx === -1) return alert('Equipamento não encontrado');
  const item = list[idx];
  const fromArea = item.area || '';
  // atualiza área atual
  item.area = newArea;
  // adiciona entrada no histórico
  if (!Array.isArray(item.history)) item.history = [];
  item.history.push({ area: newArea, movedAt: movedAt, from: fromArea, note: note || '' });
  saveInventory(list);
  renderInventoryTable();
  closeMoveModal();
}

/* ---------- Histórico (modal) ---------- */
function setupHistoryModal() {
  // nothing to init for now
}

function openHistoryModal(code) {
  const modal = document.getElementById('historyModal');
  modal.setAttribute('aria-hidden','false');
  const content = document.getElementById('historyContent');
  const item = loadInventory().find(i => i.code === code);
  if (!item) {
    content.innerHTML = '<p>Equipamento não encontrado.</p>';
    return;
  }
  const history = Array.isArray(item.history) ? item.history.slice().reverse() : [];
  if (history.length === 0) {
    content.innerHTML = '<p>Nenhuma movimentação registrada.</p>';
    return;
  }
  let html = `<p><strong>${escapeHtml(item.code)} — ${escapeHtml(item.name)}</strong></p>`;
  html += '<ul class="history-list">';
  history.forEach(h => {
    html += `<li><strong>Data:</strong> ${escapeHtml(h.movedAt)} — <strong>Área:</strong> ${escapeHtml(h.area)}${h.from ? ' — <em>De: ' + escapeHtml(h.from) + '</em>' : ''}${h.note ? ' — Nota: ' + escapeHtml(h.note) : ''}</li>`;
  });
  html += '</ul>';
  content.innerHTML = html;
}

function closeHistoryModal() {
  const modal = document.getElementById('historyModal');
  modal.setAttribute('aria-hidden','true');
}

/* ---------- Relatórios e export CSV ---------- */
function applyReportFilter() {
  const area = document.getElementById('filterArea').value;
  const dueIn = parseInt(document.getElementById('dueInDays').value, 10);
  const list = loadInventory();
  const now = new Date();
  const filtered = list.filter(item => {
    if (area && item.area !== area) return false;
    if (dueIn && item.nextMaintenance) {
      const next = new Date(item.nextMaintenance);
      const diffDays = Math.ceil((next - now) / (1000*60*60*24));
      if (diffDays > dueIn) return false;
    }
    return true;
  });
  const result = document.getElementById('reportResult');
  const summary = document.getElementById('reportSummary');
  if (!result || !summary) return;
  if (filtered.length === 0) result.textContent = 'Nenhum registro encontrado.';
  else {
    result.innerHTML = `<p>${filtered.length} registro(s) encontrados.</p>`;
    const listEl = document.createElement('ul');
    filtered.forEach(i => {
      const li = document.createElement('li');
      li.textContent = `${i.code} — ${i.name} — Área: ${i.area} — Próx: ${i.nextMaintenance}`;
      listEl.appendChild(li);
    });
    result.appendChild(listEl);
  }
  // resumo por área
  const counts = {};
  filtered.forEach(i => counts[i.area] = (counts[i.area] || 0) + 1);
  let sumHtml = '<p><strong>Resumo por área:</strong></p><ul>';
  for (const a in counts) sumHtml += `<li>${a}: ${counts[a]}</li>`;
  sumHtml += '</ul>';
  summary.innerHTML = sumHtml;
  window._lastReportFilter = filtered;
}

function exportFilteredCsv() {
  const data = window._lastReportFilter || loadInventory();
  if (!data || data.length === 0) {
    alert('Sem dados para exportar.');
    return;
  }
  const headers = ['Código','Nome','Área','Data Chegada','Última Manutenção','Próxima Manutenção','Intervalo','Status','Responsável','Observações','Anexo','Histórico'];
  const rows = data.map(r => [
    r.code, r.name, r.area, r.arrival, r.lastMaintenance || '', r.nextMaintenance, r.interval, r.status, r.responsible || '', r.notes || '', r.fileName || '', (Array.isArray(r.history) ? r.history.map(h => `${h.movedAt}@${h.area}`).join('; ') : '')
  ]);
  const csv = [headers, ...rows].map(r => r.map(cell => `"${String(cell).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'inventario_equipamentos.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ---------- Utilitários ---------- */
function escapeHtml(text) {
  if (text === null || text === undefined) return '';
  return String(text).replace(/[&<>"']/g, function(m) {
    return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]);
  });
}
