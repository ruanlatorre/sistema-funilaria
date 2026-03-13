class ApiService {
    /**
     * Interceptador Fetch Customizado (Wrapper)
     * Trata Respostas 401 e 403 automaticamente na camada global SPA/MPA.
     * @param {string} endpoint - API path, ex: '/api/os/list.php'
     * @param {object} options - Fetch Init Options
     */
    static get BASE_URL() {
        const path = window.location.pathname;
        if (path.includes('/view/')) return path.split('/view/')[0] || '';
        return path.replace('/index.html', '').replace(/\/$/, '');
    }

    static async request(endpoint, methodOrOptions = {}, body = null) {
        // Resolve absolutismos com base no subdiretório
        const url = window.location.origin + this.BASE_URL + endpoint; 
        
        let options = {};
        if (typeof methodOrOptions === 'string') {
            options.method = methodOrOptions;
            if (body) options.body = body;
        } else {
            options = methodOrOptions;
        }

        // Headers Base (Sempre fala JSON se não for FormData)
        const defaultOptions = {
            method: options.method || 'GET',
            headers: {
                'Accept': 'application/json'
            }
        };

        if (options.body && !(options.body instanceof FormData)) {
            defaultOptions.headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(options.body);
        }

        const fetchOptions = { ...defaultOptions, ...options };
        
        if (options.headers && defaultOptions.headers) {
             fetchOptions.headers = { ...defaultOptions.headers, ...options.headers };
        }

        try {
            const response = await fetch(url, fetchOptions);
            const data = await response.json();

            // Sistema de login removido pelo Product Owner
            // Retorna o erro se houver, mas sem forçar redirecionamento.
            if (response.status === 401) {
                console.warn('[Security] Rota reportou 401, mas as sessões estão desativadas.');
                return { status: 'error', message: 'Funcionalidade inativa ou depreciada.' };
            }
            
            // Interceptador Global 403 (Proibido ACL) - Ex: Mecanico tentando baixar relatórios
            if (response.status === 403) {
                alert('Acesso negado: Seu perfil não possui permissão para esta manobra financeira ou gerencial.');
                return { status: 'error', message: 'Acesso Restrito via ACL' };
            }

            if (!response.ok) {
                throw new Error(data.message || 'Erro de comunicação severo');
            }

            return data;
        } catch (error) {
            console.error('[API Fetch Error]:', error);
            // Sempre devole um encapsulamento padronizado para não quebrar UI components
            return { status: 'error', message: error.message };
        }
    }

    // Facilidades Mockadas (Sem Backend Check)
    static async checkSession() {
        // Le a role local ao invés de bater no back-end, pois auth foi removida.
        const role = localStorage.getItem('erp_role') || 'MEC'; // 'MEC' padrão por segurança
        return { status: 'success', data: { role: role, nome: role === 'GEST' ? 'Gestor' : 'Mecânico Base' } };
    }

    static async logout() {
        localStorage.removeItem('erp_role');
        window.location.href = this.BASE_URL + '/index.html';
    }
}

// Expõe singleton em window para acesso livre sem import module nas telas hibridas.
window.Api = ApiService;
