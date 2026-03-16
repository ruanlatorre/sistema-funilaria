/* assets/js/pages/kanban.js */

const formatMoney = (val) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
const formatId = (id) => `#${id.toString().padStart(3, '0')}`;
const formatPlate = (plate) => {
    const clean = plate.replace(/[^A-Z0-9]/gi, '').toUpperCase();
    if (/^[A-Z]{3}\d{4}$/.test(clean)) {
        return clean.replace(/^([A-Z]{3})(\d{4})$/, '$1-$2');
    }
    return clean;
};

let currentOsId = null;

async function init() {
    const session = await window.Api.checkSession();
    if (session.status !== 'success') {
        window.location.href = '../index.html';
        return;
    }
    carregarKanban();
    setupDragAndDrop();
}

async function carregarKanban() {
    try {
        const res = await window.Api.request('/api/processa_os.php', 'GET');
        if (res.status === 'success') {
            renderKanban(res.data);
        }
    } catch (e) { console.error("Erro Kanban:", e); }
}

function renderKanban(data) {
    const containers = {
        'PENDENTE': document.getElementById('cards-pending'),
        'EM_ANDAMENTO': document.getElementById('cards-progress'),
        'CONCLUIDO': document.getElementById('cards-done')
    };

    const counts = { 'PENDENTE': 0, 'EM_ANDAMENTO': 0, 'CONCLUIDO': 0 };

    // Clear containers
    Object.values(containers).forEach(c => {
        if (c) c.innerHTML = '';
    });

    data.forEach(os => {
        const container = containers[os.status_servico];
        if (!container) return;

        counts[os.status_servico]++;

        container.innerHTML += `
            <div class="kanban-card" draggable="true" data-id="${os.id}" onclick="openTaskModal(${os.id}, '${os.cliente_nome}')">
                <div style="display:flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">
                    <span class="id-tag">${formatId(os.id)}</span>
                    <button class="btn-icon danger" onclick="event.stopPropagation(); deleteOS(${os.id})" style="padding: 2px;">
                        <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                    </button>
                </div>
                <div class="kanban-card-client text-sm">${os.cliente_nome}</div>
                <div class="kanban-card-vehicle text-xs" style="color: var(--text-secondary)">${os.marca} ${os.modelo} • <span class="font-bold" style="color: var(--text-primary)">${formatPlate(os.placa)}</span></div>
                <div class="kanban-card-footer">
                    <strong class="text-sm">${formatMoney(os.valor_total)}</strong>
                    <small class="text-xs" style="color: var(--text-muted)">${os.responsavel}</small>
                </div>
            </div>
        `;
    });

    if (document.getElementById('count-pending')) document.getElementById('count-pending').innerText = counts['PENDENTE'];
    if (document.getElementById('count-progress')) document.getElementById('count-progress').innerText = counts['EM_ANDAMENTO'];
    if (document.getElementById('count-done')) document.getElementById('count-done').innerText = counts['CONCLUIDO'];

    attachCardEvents();
}

async function deleteOS(id) {
    if (!confirm("Tem certeza que deseja excluir esta O.S.? Todos os dados e anexos serão removidos.")) return;
    try {
        const res = await window.Api.request('/api/processa_os.php', 'DELETE', { id });
        if (res.status === 'success') {
            carregarKanban();
        } else {
            alert("Erro ao excluir: " + res.message);
        }
    } catch (err) { alert("Erro de conexão"); }
}

async function openTaskModal(id, cliente) {
    currentOsId = id;
    document.getElementById('taskModalTitle').innerText = `Tarefas: ${cliente} (#${id})`;
    document.getElementById('taskModal').classList.add('active');
    carregarTarefas();
}

function closeTaskModal() {
    document.getElementById('taskModal').classList.remove('active');
    currentOsId = null;
}

async function carregarTarefas() {
    const list = document.getElementById('tasks-list');
    list.innerHTML = 'Carregando...';
    try {
        const res = await window.Api.request(`/api/processa_tarefas.php?os_id=${currentOsId}`, 'GET');
        if (res.status === 'success') {
            renderTarefas(res.data);
        }
    } catch (err) { list.innerHTML = 'Erro ao carregar tarefas.'; }
}

function renderTarefas(tarefas) {
    const list = document.getElementById('tasks-list');
    list.innerHTML = '';

    if (tarefas.length === 0) {
        list.innerHTML = '<p style="text-align:center; color: var(--text-muted);">Nenhuma tarefa cadastrada.</p>';
        return;
    }

    tarefas.forEach(t => {
        const item = document.createElement('div');
        item.className = 'task-item';
        item.style = 'display:flex; align-items:center; gap: 10px; padding: 10px; background: var(--bg-main); border-radius: 8px; justify-content: space-between;';
        item.innerHTML = `
            <div style="display:flex; align-items:center; gap: 10px; flex: 1;">
                <input type="checkbox" ${t.concluida ? 'checked' : ''} onchange="toggleTarefa(${t.id}, this.checked)">
                <span style="${t.concluida ? 'text-decoration: line-through; color: var(--text-muted);' : ''}">${t.descricao}</span>
            </div>
            <button class="btn-icon danger" onclick="deleteTarefa(${t.id})">
                <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
            </button>
        `;
        list.appendChild(item);
    });
}

async function addTarefa() {
    const desc = document.getElementById('new-task-desc').value;
    if (!desc) return;
    try {
        const res = await window.Api.request('/api/processa_tarefas.php', 'POST', {
            action: 'create',
            os_id: currentOsId,
            descricao: desc
        });
        if (res.status === 'success') {
            document.getElementById('new-task-desc').value = '';
            carregarTarefas();
        }
    } catch (err) { alert("Erro ao adicionar"); }
}

async function toggleTarefa(id, concluida) {
    await window.Api.request('/api/processa_tarefas.php', 'POST', {
        id, concluida, action: 'update'
    });
    carregarTarefas();
}

async function deleteTarefa(id) {
    if (!confirm("Excluir esta tarefa específica?")) return;
    await window.Api.request('/api/processa_tarefas.php', 'DELETE', { id });
    carregarTarefas();
}

function attachCardEvents() {
    const cards = document.querySelectorAll('.kanban-card');
    cards.forEach(card => {
        card.addEventListener('dragstart', (e) => {
            card.classList.add('dragging');
            e.dataTransfer.setData('osId', card.dataset.id);
        });
        card.addEventListener('dragend', () => card.classList.remove('dragging'));

        card.addEventListener('dragend', async () => {
            const draggingCard = card;
            const newStatus = draggingCard.parentElement.parentElement.dataset.status;
            const osId = draggingCard.dataset.id;

            try {
                const res = await window.Api.request('/api/processa_os.php', 'POST', {
                    id: osId,
                    status_servico: newStatus,
                    action: 'update'
                });
                if (res.status === 'success') {
                    updateCounts();
                } else {
                    carregarKanban();
                }
            } catch (err) { carregarKanban(); }
        });
    });
}

function setupDragAndDrop() {
    const columns = document.querySelectorAll('.kanban-column');
    columns.forEach(column => {
        column.addEventListener('dragover', e => {
            e.preventDefault();
            const draggingCard = document.querySelector('.dragging');
            if (!draggingCard) return;
            const cardsContainer = column.querySelector('.kanban-cards');
            const afterElement = getDragAfterElement(cardsContainer, e.clientY);
            if (afterElement == null) {
                cardsContainer.appendChild(draggingCard);
            } else {
                cardsContainer.insertBefore(draggingCard, afterElement);
            }
        });
    });
}

function getDragAfterElement(container, y) {
    const draggableElements = [...container.querySelectorAll('.kanban-card:not(.dragging)')];
    return draggableElements.reduce((closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = y - box.top - box.height / 2;
        if (offset < 0 && offset > closest.offset) {
            return { offset: offset, element: child };
        } else {
            return closest;
        }
    }, { offset: Number.NEGATIVE_INFINITY }).element;
}

function updateCounts() {
    if (document.getElementById('count-pending')) document.getElementById('count-pending').innerText = document.getElementById('cards-pending').childElementCount;
    if (document.getElementById('count-progress')) document.getElementById('count-progress').innerText = document.getElementById('cards-progress').childElementCount;
    if (document.getElementById('count-done')) document.getElementById('count-done').innerText = document.getElementById('cards-done').childElementCount;
}

// Global exposure
window.deleteOS = deleteOS;
window.openTaskModal = openTaskModal;
window.closeTaskModal = closeTaskModal;
window.addTarefa = addTarefa;
window.toggleTarefa = toggleTarefa;
window.deleteTarefa = deleteTarefa;

document.addEventListener('DOMContentLoaded', init);
