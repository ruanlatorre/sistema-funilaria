/* assets/js/pages/clientes.js */

const formatPhone = (phone) => {
    if (!phone) return '---';
    const clean = phone.replace(/\D/g, '');
    return clean.replace(/^(\d{2})(\d{4,5})(\d{4})$/, '($1) $2-$3');
};

const formatDocument = (doc) => {
    if (!doc) return '---';
    const clean = doc.replace(/\D/g, '');
    if (clean.length === 11) {
        return clean.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
    }
    if (clean.length === 14) {
        return clean.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
    }
    return doc;
};

const inputPhone = (el) => {
    let val = el.value.replace(/\D/g, '');
    if (val.length > 11) val = val.slice(0, 11);
    
    if (val.length > 10) {
        el.value = val.replace(/^(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3');
    } else if (val.length > 6) {
        el.value = val.replace(/^(\d{2})(\d{4})(\d{0,4})$/, '($1) $2-$3');
    } else if (val.length > 2) {
        el.value = val.replace(/^(\d{2})(\d{0,5})$/, '($1) $2');
    } else if (val.length > 0) {
        el.value = val.replace(/^(\d{0,2})$/, '($1');
    }
};

const inputDocument = (el) => {
    let val = el.value.replace(/\D/g, '');
    if (val.length > 14) val = val.slice(0, 14);

    if (val.length > 11) {
        el.value = val.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{0,2})$/, '$1.$2.$3/$4-$5');
    } else {
        el.value = val.replace(/^(\d{3})(\d{3})(\d{3})(\d{0,2})$/, '$1.$2.$3-$4');
    }
};

async function init() {
    const session = await window.Api.checkSession();
    if (session.status !== 'success') {
        window.location.href = '../index.html';
        return;
    }
    carregarClientes();
}

async function carregarClientes() {
    try {
        const res = await window.Api.request('/api/processa_cliente.php', 'GET');
        if (res.status === 'success') {
            window.allClientes = res.data;
            renderTable(res.data);
        }
    } catch (e) { console.error("Erro Clientes:", e); }
}

function renderTable(data) {
    const tbody = document.getElementById('clientesList');
    tbody.innerHTML = '';

    if (data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding: 40px;">Nenhum cliente encontrado.</td></tr>';
        return;
    }

    data.forEach(c => {
        const clientData = JSON.stringify(c).replace(/'/g, "&apos;");
        tbody.innerHTML += `
            <tr>
                <td class="text-sm font-bold">${c.nome}</td>
                <td class="text-sm" style="font-family: monospace;">${formatDocument(c.documento)}</td>
                <td class="text-sm">${formatPhone(c.telefone)}</td>
                <td class="text-right">
                    <button class="btn-icon" onclick='openEditModal(${clientData})'><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg></button>
                    <button class="btn-icon danger" onclick="deleteRecord(${c.id})"><svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg></button>
                </td>
            </tr>
        `;
    });
}

function openAddModal() {
    document.getElementById('modalTitle').innerText = 'Novo Cliente';
    document.getElementById('cli-id').value = '';
    document.getElementById('formCliente').reset();
    document.getElementById('modalCliente').classList.add('active');
}

function openEditModal(c) {
    document.getElementById('modalTitle').innerText = 'Editar Cliente';
    document.getElementById('cli-id').value = c.id;
    document.getElementById('cli-nome').value = c.nome;
    document.getElementById('cli-documento').value = c.documento;
    document.getElementById('cli-telefone').value = c.telefone || '';
    document.getElementById('modalCliente').classList.add('active');
}

function closeModal() {
    document.getElementById('modalCliente').classList.remove('active');
}

// Global functions for HTML access
window.openAddModal = openAddModal;
window.openEditModal = openEditModal;
window.closeModal = closeModal;
window.deleteRecord = deleteRecord;
window.inputPhone = inputPhone;
window.inputDocument = inputDocument;

document.addEventListener('DOMContentLoaded', () => {
    init();

    // Event Listeners
    const searchInput = document.querySelector('.top-navbar .input-control');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase();
            const filtered = window.allClientes.filter(c =>
                c.nome.toLowerCase().includes(term) ||
                c.documento.toLowerCase().includes(term) ||
                (c.telefone && c.telefone.toLowerCase().includes(term))
            );
            renderTable(filtered);
        });
    }

    const formCliente = document.getElementById('formCliente');
    if (formCliente) {
        formCliente.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('cli-id').value;
            const body = {
                id: id,
                nome: document.getElementById('cli-nome').value,
                documento: document.getElementById('cli-documento').value.replace(/\D/g, ''),
                telefone: document.getElementById('cli-telefone').value.replace(/\D/g, ''),
                action: id ? 'update' : 'create'
            };

            const res = await window.Api.request('/api/processa_cliente.php', 'POST', body);
            if (res.status === 'success' || res.success) {
                closeModal();
                carregarClientes();
            } else {
                alert(res.message || res.error);
            }
        });
    }
});

async function deleteRecord(id) {
    if (!confirm('Deseja realmente excluir este cliente?')) return;
    const res = await window.Api.request('/api/processa_cliente.php', 'DELETE', { id });
    if (res.status === 'success' || res.success) carregarClientes();
    else alert(res.message || res.error);
}
