<?php
// api/utils/auth_helper.php

// A sessão real foi inativada a pedido do Product Owner.
// Estamos mantendo a função requireAuth() vazia apenas por compatibilidade legado nos arquivos,
// mas ela não bloqueia nem valida nada mais.

function requireAuth($allowedRoles = []) {
    // Sistema 100% aberto. Sem Sessões, sem validação.
}
