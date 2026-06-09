document.addEventListener('DOMContentLoaded', function () {
    // Hero parallax zoom-out on load
    const heroBg = document.querySelector('.sobre-hero-bg');
    if (heroBg) {
        // slight delay so the transition is visible
        requestAnimationFrame(() => {
            setTimeout(() => heroBg.classList.add('loaded'), 80);
        });
    }

    // Animated counters via IntersectionObserver
    function animateCount(el, target, duration) {
        const start = performance.now();
        (function update(now) {
            const t = Math.min((now - start) / duration, 1);
            const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
            el.textContent = Math.round(eased * target);
            if (t < 1) requestAnimationFrame(update);
        })(start);
    }

    // Fetch real stats and wire up counters
    fetch('http://localhost:3001/api/stats/public')
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null)
        .then(data => {
            if (data) {
                const map = {
                    snPasseios: data.passeios,
                    snGuias: data.guias,
                    snAvaliacoes: data.avaliacoes,
                };
                Object.entries(map).forEach(([id, val]) => {
                    const el = document.getElementById(id);
                    if (el && val != null) el.dataset.target = val;
                });
            }
            // Observe all counter elements after targets are (possibly) updated
            const counterEls = document.querySelectorAll('.sobre-number[data-target]');
            if ('IntersectionObserver' in window) {
                const obs = new IntersectionObserver(
                    entries => {
                        entries.forEach(entry => {
                            if (entry.isIntersecting) {
                                animateCount(entry.target, parseInt(entry.target.dataset.target, 10), 1400);
                                obs.unobserve(entry.target);
                            }
                        });
                    },
                    { threshold: 0.6 }
                );
                counterEls.forEach(el => obs.observe(el));
            } else {
                counterEls.forEach(el => (el.textContent = el.dataset.target));
            }
        });
});
