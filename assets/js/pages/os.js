/* assets/js/pages/os.js */

const formatMoney = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
const formatId = (id) => `#${id.toString().padStart(3, '0')}`;

const formatPlate = (plate) => {
    const clean = plate.replace(/[^A-Z0-9]/gi, '').toUpperCase();
    if (/^[A-Z]{3}\d{4}$/.test(clean)) {
        return clean.replace(/^([A-Z]{3})(\d{4})$/, '$1-$2');
    }
    return clean;
};

const formatPhone = (phone) => {
    if (!phone) return '---';
    const clean = phone.replace(/\D/g, '');
    return clean.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');
};

const inputPlate = (el) => {
    let val = el.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    if (val.length > 7) val = val.slice(0, 7);
    
    if (val.length > 3 && !/[A-Z]{3}[0-9][A-Z][0-9]{2}/.test(val)) {
        el.value = val.replace(/^([A-Z]{3})(\d{0,4})$/, '$1-$2');
    } else {
        el.value = val;
    }
};

const inputPhone = (el) => {
    let val = el.value.replace(/\D/g, '');
    if (val.length > 11) val = val.slice(0, 11);
    if (val.length > 10) el.value = val.replace(/^(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3');
    else if (val.length > 6) el.value = val.replace(/^(\d{2})(\d{4})(\d{0,4})$/, '($1) $2-$3');
    else if (val.length > 2) el.value = val.replace(/^(\d{2})(\d{0,5})$/, '($1) $2');
    else el.value = val.replace(/^(\d{0,2})$/, '($1');
};

async function init() {
    const session = await window.Api.checkSession();
    if (session.status !== 'success') {
        window.location.href = '../index.html';
        return;
    }
    carregarTabela();
    carregarClientes();
}

async function carregarClientes() {
    try {
        const res = await window.Api.request('/api/processa_cliente.php', 'GET');
        const select = document.getElementById('os-cli-id');
        if (res.status === 'success' && select) {
            window.allClientes = res.data;
            select.innerHTML = '<option value="">-- Selecione o Cliente --</option>';
            res.data.forEach(cli => {
                select.innerHTML += `<option value="${cli.id}">${cli.nome}</option>`;
            });
        }
    } catch (e) { console.error("Erro Clientes:", e); }
}

function onSelectCliente(el) {
    const cliId = el.value;
    if (!cliId || !window.allClientes) return;
    const cliente = window.allClientes.find(c => c.id == cliId);
    if (cliente) {
        document.getElementById('os-cli-tel').value = formatPhone(cliente.telefone);
    }
}

async function carregarTabela() {
    try {
        const res = await window.Api.request('/api/processa_os.php', 'GET');
        const tbody = document.getElementById('osList');
        tbody.innerHTML = '';

        if (res.status === 'success') {
            window.allOS = res.data; // Para filtro
            if (res.data.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding: 30px;">Nenhuma O.S encontrada.</td></tr>';
                return;
            }
            res.data.forEach(os => {
                const sServico = `<span class="badge ${os.status_servico === 'CONCLUIDO' ? 'badge-success' : (os.status_servico === 'EM_ANDAMENTO' ? 'badge-info' : 'badge-warning')}">${os.status_servico}</span>`;
                const sPagamento = `<span class="badge ${os.status_pagamento === 'PAGO' ? 'badge-success' : 'badge-error'}">${os.status_pagamento}</span>`;

                tbody.innerHTML += `
                    <tr>
                        <td><span class="id-tag">${formatId(os.id)}</span></td>
                        <td>
                            <div class="flex-column">
                                <strong class="text-sm">${os.cliente_nome}</strong>
                                <small class="text-xs" style="color: var(--text-secondary)">${os.marca} ${os.modelo} • <span class="font-bold">${formatPlate(os.placa)}</span></small>
                            </div>
                        </td>
                        <td class="text-sm">${os.descricao}</td>
                        <td class="font-bold">${formatMoney(os.valor_total)}</td>
                        <td>
                            <div class="flex-column gap-1">
                                <div style="display: flex; align-items: center; gap: 6px;">
                                    <span class="text-xs" style="min-width: 60px; color: var(--text-muted)">Serviço:</span>
                                    ${sServico}
                                </div>
                                <div style="display: flex; align-items: center; gap: 6px;">
                                    <span class="text-xs" style="min-width: 60px; color: var(--text-muted)">Pagamento:</span>
                                    ${sPagamento}
                                </div>
                            </div>
                        </td>
                        <td class="text-right">
                            <button class="btn-icon" onclick='openUpdateModal(${JSON.stringify(os)})'><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg></button>
                            <button class="btn-icon danger" onclick="deleteRecord('os', ${os.id}, this)"><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg></button>
                        </td>
                    </tr>
                `;
            });
        }
    } catch (e) { console.error("Erro Tabela:", e); }
}

function abrirModalOS() {
    document.getElementById('modalOS').classList.add('active');
}

function openUpdateModal(os) {
    const modal = document.getElementById('editModal');
    document.getElementById('edit-id').value = os.id;
    document.getElementById('edit-type').value = 'os';
    document.getElementById('dynamic-fields').innerHTML = `
        <div class="form-group">
            <label>Descrição</label>
            <textarea id="edit-desc" class="input-control" rows="3" required>${os.descricao}</textarea>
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
                <option value="PENDENTE" ${os.status_pagamento === 'PENDENTE' ? 'selected' : ''}>Pendente (A faturar)</option>
                <option value="PAGO" ${os.status_pagamento === 'PAGO' ? 'selected' : ''}>Pago</option>
                <option value="CANCELADO" ${os.status_pagamento === 'CANCELADO' ? 'selected' : ''}>Cancelado</option>
            </select>
        </div>
    `;
    modal.classList.add('active');
}

function fecharModal(id, formId) {
    document.getElementById(id).classList.remove('active');
    if (formId) document.getElementById(formId).reset();
}

function closeModal() { document.getElementById('editModal').classList.remove('active'); }

// Expose to window
window.abrirModalOS = abrirModalOS;
window.openUpdateModal = openUpdateModal;
window.fecharModal = fecharModal;
window.closeModal = closeModal;
window.deleteRecord = deleteRecord;
window.inputPlate = inputPlate;
window.inputPhone = inputPhone;
window.onSelectCliente = onSelectCliente;

document.addEventListener('DOMContentLoaded', () => {
    init();

    // Filtro
    const searchInput = document.querySelector('.top-navbar .input-control');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase();
            const filtered = window.allOS.filter(os =>
                os.cliente_nome.toLowerCase().includes(term) ||
                os.placa.toLowerCase().includes(term) ||
                os.descricao.toLowerCase().includes(term)
            );
            renderTableFiltered(filtered);
        });
    }

    const formOS = document.getElementById('formOS');
    if (formOS) {
        formOS.addEventListener('submit', async (e) => {
            e.preventDefault();
            const body = {
                cliente_id: document.getElementById('os-cli-id').value,
                veiculo_placa: document.getElementById('os-vei-placa').value,
                veiculo_marca: document.getElementById('os-vei-marca').value,
                veiculo_modelo: document.getElementById('os-vei-modelo').value,
                descricao: document.getElementById('os-desc').value,
                valor_total: document.getElementById('os-valor').value,
                responsavel: "ADMIN"
            };
            const res = await window.Api.request('/api/processa_os.php', 'POST', body);
            if (res.status === 'success') {
                fecharModal('modalOS', 'formOS');
                carregarTabela();
            } else alert(res.message);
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
                carregarTabela();
            } else alert(res.message);
        });
    }
});

function renderTableFiltered(data) {
    const tbody = document.getElementById('osList');
    tbody.innerHTML = '';
    if (data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding: 30px;">Nenhuma O.S encontrada.</td></tr>';
        return;
    }
    data.forEach(os => {
        const sServico = `<span class="badge ${os.status_servico === 'CONCLUIDO' ? 'badge-success' : (os.status_servico === 'EM_ANDAMENTO' ? 'badge-info' : 'badge-warning')}">${os.status_servico}</span>`;
        const sPagamento = `<span class="badge ${os.status_pagamento === 'PAGO' ? 'badge-success' : 'badge-error'}">${os.status_pagamento}</span>`;

        tbody.innerHTML += `
            <tr>
                <td><span class="id-tag">${formatId(os.id)}</span></td>
                <td>
                    <div class="flex-column">
                        <strong class="text-sm">${os.cliente_nome}</strong>
                        <small class="text-xs" style="color: var(--text-secondary)">${os.marca} ${os.modelo} • <span class="font-bold">${formatPlate(os.placa)}</span></small>
                    </div>
                </td>
                <td class="text-sm">${os.descricao}</td>
                <td class="font-bold">${formatMoney(os.valor_total)}</td>
                <td>
                    <div class="flex-column gap-1">
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <span class="text-xs" style="min-width: 60px; color: var(--text-muted)">Serviço:</span>
                            ${sServico}
                        </div>
                        <div style="display: flex; align-items: center; gap: 6px;">
                            <span class="text-xs" style="min-width: 60px; color: var(--text-muted)">Pagamento:</span>
                            ${sPagamento}
                        </div>
                    </div>
                </td>
                <td class="text-right">
                    <button class="btn-icon" onclick='openUpdateModal(${JSON.stringify(os)})'><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg></button>
                    <button class="btn-icon danger" onclick="deleteRecord('os', ${os.id}, this)"><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg></button>
                </td>
            </tr>
        `;
    });
}

async function deleteRecord(type, id, btnElement) {
    if (!confirm(`Excluir esta Ordem?`)) return;
    const res = await window.Api.request(`/api/processa_${type}.php`, 'DELETE', { id });
    if (res.status === 'success') carregarTabela();
    else alert(res.message);
}
