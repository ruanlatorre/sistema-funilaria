const formatMoney = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);
const formatId = (id) => `ITM-${id.toString().padStart(3, '0')}`;

async function init() {
    const session = await window.Api.checkSession();
    if (session.status !== 'success') {
        window.location.href = '../index.html';
        return;
    }
    if (session.data.role === 'GEST') {
        const btnAdd = document.getElementById('btn-add-estoque');
        if (btnAdd) btnAdd.style.display = 'block';
    }
    carregarTabela();
}

async function carregarTabela() {
    try {
        const res = await window.Api.request('/api/processa_estoque.php', 'GET');
        if (res.status === 'success') {
            window.allEstoque = res.data; // Armazena globalmente para filtro
            renderTable(res.data);
        }
    } catch (e) { console.error("Erro Estoque:", e); }
}

function renderTable(data) {
    const tbody = document.getElementById('estoqueList');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 30px;">Nenhum item encontrado no armazém.</td></tr>';
        return;
    }

    data.forEach(p => {
        const statusBadge = p.quantidade <= 0 ? '<span class="badge badge-error">Esgotado</span>' : '';
        tbody.innerHTML += `
            <tr>
                <td><span class="id-tag">${formatId(p.id)}</span></td>
                <td class="text-sm font-bold">${p.nome}</td>
                <td><strong>${p.quantidade}</strong> ${statusBadge}</td>
                <td class="font-bold">${formatMoney(p.valor_unitario)}</td>
                <td class="text-right">
                    <button class="btn-icon" onclick='abrirModalEditar(${JSON.stringify(p)})'><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg></button>
                    <button class="btn-icon danger" onclick="deletarItem(${p.id})"><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg></button>
                </td>
            </tr>
        `;
    });
}

function abrirModalEstoque() {
    document.getElementById('modalTitle').innerText = 'Nova Entrada';
    document.getElementById('est-id').value = '';
    document.getElementById('modalEstoque').classList.add('active');
}

function abrirModalEditar(p) {
    document.getElementById('modalTitle').innerText = 'Editar Item';
    document.getElementById('est-id').value = p.id;
    document.getElementById('est-nome').value = p.nome;
    document.getElementById('est-qtd').value = p.quantidade;
    document.getElementById('est-val').value = p.valor_unitario;
    document.getElementById('modalEstoque').classList.add('active');
}

function fecharModal() {
    document.getElementById('modalEstoque').classList.remove('active');
    document.getElementById('formEstoque').reset();
}

async function deletarItem(id) {
    if (!confirm('Deseja excluir este item?')) return;
    const res = await window.Api.request('/api/processa_estoque.php', 'DELETE', { id });
    if (res.status === 'success') carregarTabela();
    else alert(res.message);
}

// Global exposure
window.abrirModalEstoque = abrirModalEstoque;
window.abrirModalEditar = abrirModalEditar;
window.fecharModal = fecharModal;
window.deletarItem = deletarItem;

document.addEventListener('DOMContentLoaded', () => {
    init();

    // Filtro de Busca
    const searchInput = document.querySelector('.top-navbar .input-control');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase();
            const filtered = (window.allEstoque || []).filter(p =>
                p.nome.toLowerCase().includes(term) ||
                p.id.toString().includes(term)
            );
            renderTable(filtered);
        });
    }

    const formEstoque = document.getElementById('formEstoque');
    if (formEstoque) {
        formEstoque.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('est-id').value;
            const body = {
                id: id,
                nome: document.getElementById('est-nome').value,
                quantidade: document.getElementById('est-qtd').value,
                valor_unitario: document.getElementById('est-val').value,
                action: id ? 'update' : 'create'
            };
            const res = await window.Api.request('/api/processa_estoque.php', 'POST', body);
            if (res.status === 'success') {
                fecharModal();
                carregarTabela();
            } else alert(res.message);
        });
    }
});
