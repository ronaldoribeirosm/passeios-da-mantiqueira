// Menu mobile — só ativa se a página tiver .nav-menu (layout legado)
document.addEventListener('DOMContentLoaded', function() {
    const menuToggle = document.querySelector('.menu-toggle');
    const navMenu = document.querySelector('.nav-menu');

    if (menuToggle && navMenu) {
        const menuOverlay = document.querySelector('.menu-overlay');

        menuToggle.addEventListener('click', function() {
            this.classList.toggle('active');
            navMenu.classList.toggle('open');
            if (menuOverlay) {
                menuOverlay.style.pointerEvents = navMenu.classList.contains('open') ? 'all' : 'none';
                menuOverlay.style.opacity = navMenu.classList.contains('open') ? '1' : '0';
            }
        });

        if (menuOverlay) {
            menuOverlay.addEventListener('click', function() {
                menuToggle.classList.remove('active');
                navMenu.classList.remove('open');
                this.style.pointerEvents = 'none';
                this.style.opacity = '0';
            });
        }

        document.querySelectorAll('.main-menu a').forEach(link => {
            link.addEventListener('click', function() {
                menuToggle.classList.remove('active');
                navMenu.classList.remove('open');
                if (menuOverlay) {
                    menuOverlay.style.pointerEvents = 'none';
                    menuOverlay.style.opacity = '0';
                }
            });
        });
    }

    // Animações ao rolar — usadas em várias páginas
    const animateOnScroll = function() {
        document.querySelectorAll('.animate-on-scroll').forEach(element => {
            if (element.getBoundingClientRect().top < window.innerHeight - 100) {
                element.classList.add(element.getAttribute('data-animation') || 'fadeIn');
                element.style.opacity = '1';
            }
        });
    };
    window.addEventListener('load', animateOnScroll);
    window.addEventListener('scroll', animateOnScroll);

    // Tooltips
    document.querySelectorAll('[data-tooltip]').forEach(element => {
        element.addEventListener('mouseenter', showTooltip);
        element.addEventListener('mouseleave', hideTooltip);
    });

    function showTooltip() {
        const tooltip = document.createElement('div');
        tooltip.className = 'tooltip';
        tooltip.textContent = this.getAttribute('data-tooltip');
        document.body.appendChild(tooltip);
        const rect = this.getBoundingClientRect();
        tooltip.style.left = `${rect.left + rect.width / 2 - tooltip.offsetWidth / 2}px`;
        tooltip.style.top = `${rect.top - tooltip.offsetHeight - 10}px`;
        this.tooltip = tooltip;
    }

    function hideTooltip() {
        if (this.tooltip) { this.tooltip.remove(); this.tooltip = null; }
    }
});

// Função para carregar conteúdo dinâmico
function loadContent(url, targetElementId) {
    const targetElement = document.getElementById(targetElementId);
    if (!targetElement) return;
    targetElement.innerHTML = '<div class="loading-spinner"><i class="fas fa-spinner spin"></i></div>';
    fetch(url)
        .then(r => r.text())
        .then(html => {
            targetElement.innerHTML = html;
            document.dispatchEvent(new Event('contentLoaded'));
        })
        .catch(error => {
            targetElement.innerHTML = `<div class="error-message">Erro ao carregar o conteúdo: ${error.message}</div>`;
        });
}
