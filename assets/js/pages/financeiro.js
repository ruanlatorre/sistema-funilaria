/* assets/js/pages/financeiro.js */

const formatMoney = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
const formatId = (id) => `#${id.toString().padStart(3, '0')}`;
const formatDate = (dateStr) => {
    if (!dateStr) return '---';
    return dateStr.replace(/^(\d{4})-(\d{2})-(\d{2}).*$/, '$3/$2/$1');
};

async function init() {
    const session = await window.Api.checkSession();
    if (session.status !== 'success') {
        window.location.href = '../index.html';
        return;
    }
    carregarFinanceiro();
}

async function carregarFinanceiro() {
    try {
        const res = await window.Api.request('/api/processa_financeiro.php?action=dashboard', 'GET');
        if (res.status === 'success') {
            document.getElementById('fin-recebido').innerText = formatMoney(res.data.total_recebido);
            document.getElementById('fin-saidas').innerText = formatMoney(res.data.total_saidas);
            document.getElementById('fin-saldo').innerText = formatMoney(res.data.saldo_liquido);
        }
        
        const resMov = await window.Api.request('/api/processa_financeiro.php', 'GET');
        const movList = document.getElementById('movimentacoesList');
        movList.innerHTML = '';

        if (resMov.status === 'success') {
            if (resMov.data.length === 0) {
                movList.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px;">Nenhum lançamento encontrado.</td></tr>';
            } else {
                resMov.data.forEach(m => {
                    const tipoClass = m.tipo === 'ENTRADA' ? 'badge-success' : 'badge-error';
                    movList.innerHTML += `
                        <tr>
                            <td>${formatDate(m.data)}</td>
                            <td class="text-sm font-bold">${m.descricao}</td>
                            <td><span class="badge ${tipoClass}">${m.tipo}</span></td>
                            <td class="font-bold">${formatMoney(m.valor)}</td>
                            <td class="text-right">
                                <button class="btn-icon" onclick='abrirModalEditar(${JSON.stringify(m)})'><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg></button>
                                <button class="btn-icon danger" onclick="deletarLancamento(${m.id})"><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg></button>
                            </td>
                        </tr>
                    `;
                });
            }
        }

        const resOs = await window.Api.request('/api/processa_os.php');
        const tbody = document.getElementById('pendentesList');
        tbody.innerHTML = '';

        if (resOs.status === 'success') {
            const pendentes = resOs.data.filter(os => os.status_pagamento === 'PENDENTE');
            if (pendentes.length === 0) {
                tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding: 30px;">Nenhuma fatura pendente.</td></tr>';
                return;
            }
            pendentes.forEach(os => {
                tbody.innerHTML += `
                    <tr>
                        <td><span class="id-tag">${formatId(os.id)}</span></td>
                        <td class="text-sm font-bold">${os.cliente_nome}</td>
                        <td class="font-bold">${formatMoney(os.valor_total)}</td>
                        <td class="text-right">
                            <button class="btn btn-primary" style="font-size: 0.8rem;" onclick="faturar(${os.id})">Faturar</button>
                        </td>
                    </tr>
                `;
            });
        }
    } catch (e) { console.error("Erro Financeiro:", e); }
}

async function faturar(id) {
    if (!confirm('Confirmar recebimento desta O.S?')) return;
    const res = await window.Api.request('/api/processa_financeiro.php', 'POST', { os_id: id, action: 'faturar' });
    if (res.status === 'success') carregarFinanceiro();
    else alert(res.message);
}

function abrirModalDespesa() {
    document.getElementById('modalTitle').innerText = 'Nova Despesa';
    document.getElementById('fin-id').value = '';
    document.getElementById('modalFinanceiro').classList.add('active');
}

function abrirModalEditar(f) {
    document.getElementById('modalTitle').innerText = 'Editar Lançamento';
    document.getElementById('fin-id').value = f.id;
    document.getElementById('fin-desc').value = f.descricao;
    document.getElementById('fin-val').value = f.valor;
    document.getElementById('modalFinanceiro').classList.add('active');
}

function fecharModal() {
    document.getElementById('modalFinanceiro').classList.remove('active');
    document.getElementById('formFinanceiro').reset();
}

async function deletarLancamento(id) {
    if (!confirm('Deseja excluir este lançamento?')) return;
    const res = await window.Api.request('/api/processa_financeiro.php', 'DELETE', { id });
    if (res.status === 'success') carregarFinanceiro();
    else alert(res.message);
}

// Global exposure
window.faturar = faturar;
window.abrirModalDespesa = abrirModalDespesa;
window.abrirModalEditar = abrirModalEditar;
window.fecharModal = fecharModal;
window.deletarLancamento = deletarLancamento;

document.addEventListener('DOMContentLoaded', () => {
    init();

    const formFinanceiro = document.getElementById('formFinanceiro');
    if (formFinanceiro) {
        formFinanceiro.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('fin-id').value;
            const body = {
                id: id,
                descricao: document.getElementById('fin-desc').value,
                valor: document.getElementById('fin-val').value,
                action: id ? 'update' : 'create'
            };
            const res = await window.Api.request('/api/processa_financeiro.php', 'POST', body);
            if (res.status === 'success') {
                fecharModal();
                carregarFinanceiro();
            } else alert(res.message);
        });
    }
});
