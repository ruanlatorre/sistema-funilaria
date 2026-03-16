/* assets/js/pages/dashboard.js */

const formatMoney = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
const formatId = (id) => `#${id.toString().padStart(3, '0')}`;
const formatPlate = (plate) => {
    if (!plate) return '---';
    const clean = plate.replace(/[^A-Z0-9]/gi, '').toUpperCase();
    if (/^[A-Z]{3}\d{4}$/.test(clean)) {
        return clean.replace(/^([A-Z]{3})(\d{4})$/, '$1-$2');
    }
    return clean;
};

async function init() {
    const session = await window.Api.checkSession();
    if (session.status !== 'success') {
        window.location.href = '../index.html';
        return;
    }
    carregarKPIs();
    carregarTabela();
}

async function carregarKPIs() {
    try {
        const res = await window.Api.request('/api/processa_financeiro.php?action=dashboard', 'GET');
        if (res.status === 'success') {
            document.getElementById('view-recebido').innerText = formatMoney(res.data.total_recebido);
            document.getElementById('view-areceber').innerText = formatMoney(res.data.total_a_receber);
        }
    } catch (e) { console.error("Erro KPIs:", e); }
}

async function carregarTabela() {
    try {
        const res = await window.Api.request('/api/processa_os.php', 'GET');
        if (res.status === 'success') {
            window.allOS = res.data; // Armazena globalmente para filtro
            renderCards(res.data);
        }
    } catch (e) { console.error("Erro Tabela:", e); }
}

function renderCards(data) {
    const container = document.getElementById('os-container');
    if (!container) return;
    container.innerHTML = '';

    if (data.length === 0) {
        container.innerHTML = '<div style="grid-column: 1/-1; text-align:center; padding: 40px;">Nenhum serviço encontrado.</div>';
        return;
    }

    data.forEach(os => {
        const sServico = `<span class="badge ${os.status_servico === 'CONCLUIDO' ? 'badge-success' : (os.status_servico === 'EM_ANDAMENTO' ? 'badge-info' : 'badge-warning')}">${os.status_servico}</span>`;
        const sPagamento = `<span class="badge ${os.status_pagamento === 'PAGO' ? 'badge-success' : 'badge-error'}">${os.status_pagamento}</span>`;

        container.innerHTML += `
            <div class="card os-card">
                <div class="os-header" style="margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
                    <span class="id-tag">${formatId(os.id)}</span>
                    ${sPagamento}
                </div>
                <h3 class="client-name text-sm">${os.cliente_nome}</h3>
                <p class="vehicle-info text-xs" style="color: var(--text-secondary)">${os.marca} ${os.modelo} • <span class="font-bold" style="color: var(--text-primary)">${formatPlate(os.placa)}</span></p>
                <div class="os-body" style="background: var(--bg-main); padding: 12px; border-radius: var(--radius-md); margin: 12px 0;">
                    <div class="os-info-row" style="display: flex; justify-content: space-between; font-size: 0.75rem; margin-bottom: 4px;">
                        <span style="color: var(--text-muted)">Serviço:</span>
                        <strong>${sServico}</strong>
                    </div>
                    <div class="os-info-row" style="display: flex; justify-content: space-between; font-size: 0.75rem;">
                        <span style="color: var(--text-muted)">Escopo:</span>
                        <span style="max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${os.descricao}</span>
                    </div>
                </div>
                <div class="os-footer" style="display:flex; justify-content: space-between; align-items:center;">
                    <h4 style="margin:0; font-size: 1rem;">${formatMoney(os.valor_total)}</h4>
                    <div class="actions">
                        <button class="btn-icon" onclick='openUpdateModal(${JSON.stringify(os)})'><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg></button>
                        <button class="btn-icon danger" onclick="deleteRecord('os', ${os.id}, this)"><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg></button>
                    </div>
                </div>
            </div>
        `;
    });
}

function openUpdateModal(os) {
    const modal = document.getElementById('editModal');
    document.getElementById('edit-id').value = os.id;
    document.getElementById('edit-type').value = 'os';
    document.getElementById('dynamic-fields').innerHTML = `
        <div class="form-group">
            <label>Descrição</label>
            <textarea id="edit-desc" class="input-control" rows="2" required>${os.descricao}</textarea>
        </div>
        <div class="form-group">
            <label>Valor Total (R$)</label>
            <input type="number" id="edit-valor" class="input-control" value="${os.valor_total}" step="0.01" required>
        </div>
        <div class="form-group">
            <label>Status do Serviço</label>
            <select id="edit-status-servico" class="input-control">
                <option value="PENDENTE" ${os.status_servico === 'PENDENTE' ? 'selected' : ''}>Pendente</option>
                <option value="EM_ANDAMENTO" ${os.status_servico === 'EM_ANDAMENTO' ? 'selected' : ''}>Em Andamento</option>
                <option value="CONCLUIDO" ${os.status_servico === 'CONCLUIDO' ? 'selected' : ''}>Concluído</option>
            </select>
        </div>
        <div class="form-group">
            <label>Status do Pagamento</label>
            <select id="edit-status-pagamento" class="input-control">
                <option value="PENDENTE" ${os.status_pagamento === 'PENDENTE' ? 'selected' : ''}>Pendente</option>
                <option value="PAGO" ${os.status_pagamento === 'PAGO' ? 'selected' : ''}>Pago</option>
                <option value="CANCELADO" ${os.status_pagamento === 'CANCELADO' ? 'selected' : ''}>Cancelado</option>
            </select>
        </div>
    `;
    modal.classList.add('active');
}

function closeModal() {
    document.getElementById('editModal').classList.remove('active');
}

async function deleteRecord(type, id, btn) {
    if (!confirm(`Excluir ${type}?`)) return;
    const res = await window.Api.request(`/api/processa_${type}.php`, 'DELETE', { id });
    if (res.status === 'success') {
        const card = btn.closest('.card');
        card.style.opacity = '0';
        setTimeout(() => {
            card.remove();
            carregarKPIs(); 
        }, 300);
    } else alert(res.message);
}

// Global exposure
window.openUpdateModal = openUpdateModal;
window.closeModal = closeModal;
window.deleteRecord = deleteRecord;

document.addEventListener('DOMContentLoaded', () => {
    init();

    // Filtro de Busca
    const searchInput = document.querySelector('.top-navbar .input-control');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase();
            const filtered = (window.allOS || []).filter(os =>
                os.cliente_nome.toLowerCase().includes(term) ||
                os.placa.toLowerCase().includes(term) ||
                os.descricao.toLowerCase().includes(term) ||
                os.modelo.toLowerCase().includes(term)
            );
            renderCards(filtered);
        });
    }

    const editForm = document.getElementById('editForm');
    if (editForm) {
        editForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const body = {
                id: document.getElementById('edit-id').value,
                descricao: document.getElementById('edit-desc').value,
                valor_total: document.getElementById('edit-valor').value,
                status_servico: document.getElementById('edit-status-servico').value,
                status_pagamento: document.getElementById('edit-status-pagamento').value,
                action: 'update'
            };
            const res = await window.Api.request('/api/processa_os.php', 'POST', body);
            if (res.status === 'success') {
                closeModal();
                carregarKPIs();
                carregarTabela();
            } else alert(res.message);
        });
    }
});
