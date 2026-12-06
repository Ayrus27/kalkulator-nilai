import { initCalculatorPage } from './pages/calculator';

function showSnackbar(message, tone = 'info') {
    const region = document.getElementById('global-snackbar');
    if (!region) {
        return;
    }

    region.textContent = '';
    region.dataset.tone = tone;
    region.hidden = false;

    requestAnimationFrame(() => {
        region.textContent = message;
    });

    clearTimeout(window.__nilaisiswaSnackTimer);
    window.__nilaisiswaSnackTimer = setTimeout(() => {
        region.hidden = true;
    }, 4500);
}

function initThemeToggle() {
    const buttons = document.querySelectorAll('[data-theme-toggle]');
    const root = document.documentElement;

    function currentTheme() {
        return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    }

    function syncButtonLabels() {
        const isDark = currentTheme() === 'dark';
        buttons.forEach((btn) => {
            btn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
            const label = btn.querySelector('[data-theme-label]');
            if (label) {
                label.textContent = isDark ? 'Mode Terang' : 'Mode Gelap';
            }
        });
    }

    buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
            const next = currentTheme() === 'dark' ? 'light' : 'dark';
            root.setAttribute('data-theme', next);
            try {
                localStorage.setItem('nilaisiswa-theme', next);
            } catch {
                // Ignore storage block.
            }
            syncButtonLabels();
        });
    });

    syncButtonLabels();
}

document.addEventListener('DOMContentLoaded', () => {
    initThemeToggle();
    if (document.body.dataset.page === 'calculator') {
        initCalculatorPage(showSnackbar);
    }
});
