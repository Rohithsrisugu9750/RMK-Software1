document.addEventListener('DOMContentLoaded', async function () {
    // --- CLOUD BOOT SYNCHRONIZER (GLOBAL) ---
    window.syncWithCloud = async () => {
        try {
            const apiURL = window.location.origin + '/api/data';
            const _res = await fetch(apiURL);
            if (!_res.ok) {
                const errData = await _res.json();
                throw new Error(errData.details || 'Server Error');
            }
            const _cloudData = await _res.json();
            window._isCloudSyncing = true;
            
            const ignoreKeys = ['rmk_session', 'view_invoice_data', 'view_quote_data'];
            for(let key in _cloudData) {
                if (ignoreKeys.includes(key)) continue;
                localStorage.setItem(key, _cloudData[key]);
            }
            window._isCloudSyncing = false;
            if (typeof refreshCurrentPageView === 'function') refreshCurrentPageView();
        } catch(e) {
            console.warn("Cloud Sync Error:", e);
            const tableBody = document.querySelector('.data-table tbody');
            if (tableBody) {
                tableBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--danger); padding: 2rem;">
                    <div style="font-weight: bold; margin-bottom: 10px;"><i class="fas fa-exclamation-triangle"></i> DATABASE ERROR</div>
                    <div style="font-size: 0.9em; color: #666;">Reason: ${e.message}</div>
                </td></tr>`;
            }
        }
    };
    
    // Initial sync (Non-blocking)
    window.syncWithCloud().catch(err => console.warn(err));
    setInterval(() => window.syncWithCloud(), 30000);

    // --- CLOUD WRITE INTERCEPTOR ---
    if (!window._cloudOverride) {
        window._cloudOverride = true;
        const origSetItem = localStorage.setItem;
        localStorage.setItem = function(key, value) {
            origSetItem.call(localStorage, key, value);
            if(window._isCloudSyncing || key === 'rmk_session') return;
            fetch('/api/sync', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ key, value })
            }).catch(e => {});
        };
    }

    // 1. Auth Guard
    if (!checkAuth()) return;

    // Determine current page
    const path = window.location.pathname;

    // Global initializations
    initializeSidebar();
    applyUserRolePermissions();

    if (path.includes('admin-billing.html')) {
        initializeBillingModule();
    }
});

// --- HELPER FUNCTIONS ---
function checkAuth() {
    const session = localStorage.getItem('rmk_session');
    if (!session) {
        window.location.href = 'login.html';
        return false;
    }
    return true;
}

function initializeSidebar() {
    const logoutBtn = document.querySelector('.logout');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('rmk_session');
            window.location.href = 'login.html';
        });
    }
}

function applyUserRolePermissions() {
    const sessionData = JSON.parse(localStorage.getItem('rmk_session') || '{}');
    const uName = document.querySelector('.user-name');
    if (uName) uName.textContent = sessionData.username || 'Admin';
}
