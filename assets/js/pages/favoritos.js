document.addEventListener('DOMContentLoaded', function() {
    const favoritesGrid = document.getElementById('favorites-grid');
    const emptyState = document.getElementById('empty-favorites-state');

    // Usa a instância global criada em passeios.js (evita dupla instanciação)
    // Os dados carregam de forma assíncrona — espera o evento passeiosManagerReady
    const FAVORITES_KEY = 'favorite_tours_ids';

    function getFavoriteIDs() {
        return JSON.parse(localStorage.getItem(FAVORITES_KEY)) || [];
    }

    function saveFavoriteIDs(favoriteIDs) {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(favoriteIDs));
    }

    function resolveImageUrl(path) {
        if (!path) return 'assets/images/placeholder-passeio.jpg';
        const normalized = path.replace(/\\/g, '/');
        if (/^https?:\/\//i.test(normalized)) return normalized;
        return `http://localhost:3001/${normalized.replace(/^\//, '')}`;
    }

    function renderFavorites(favoriteTours) {
        if (!favoritesGrid || !emptyState) return;
        favoritesGrid.innerHTML = '';

        if (favoriteTours.length === 0) {
            favoritesGrid.style.display = 'none';
            emptyState.style.display = 'flex';
        } else {
            favoritesGrid.style.display = 'grid';
            emptyState.style.display = 'none';

            favoriteTours.forEach(tour => {
                const rating = tour.rating || 0;
                const reviews = tour.reviews || 0;
                const imageUrl = resolveImageUrl(tour.imagem_principal_url);
                const tourCardHTML = `
                    <div class="passeio-card card-zoom">
                        <div class="card-image" style="background-image: url('${imageUrl}');">
                            <span class="card-badge">${tour.categoria?.nome || ''}</span>
                            <button class="btn-remove-favorite" data-tour-id="${tour.id}" aria-label="Remover dos Favoritos">
                                <i class="fas fa-times"></i>
                            </button>
                        </div>
                        <div class="card-content">
                            <h3>${tour.titulo}</h3>
                            <div class="card-rating">
                                <div class="stars" style="--rating: ${rating};" aria-label="Avaliação de ${rating} de 5 estrelas"></div>
                                <span class="rating-text">${rating.toFixed(1)} (${reviews})</span>
                            </div>
                            <p class="card-description">${tour.descricao_curta || ''}</p>
                            <div class="card-footer">
                                <span class="card-price">R$ ${parseFloat(tour.preco).toFixed(2).replace('.', ',')}</span>
                                <a href="passeio?id=${tour.id}" class="btn btn-primary btn-sm">Ver Detalhes</a>
                            </div>
                        </div>
                    </div>
                `;
                favoritesGrid.innerHTML += tourCardHTML;
            });
        }
    }

    function loadAndDisplayFavorites() {
        const favoriteIDs = getFavoriteIDs();
        const allTours = passeiosManager.getAllPasseios();
        const favoriteTours = allTours.filter(tour => favoriteIDs.includes(tour.id.toString()));
        renderFavorites(favoriteTours);
    }

    function removeFromFavorites(tourId) {
        const updatedFavorites = getFavoriteIDs().filter(id => id !== tourId.toString());
        saveFavoriteIDs(updatedFavorites);
        loadAndDisplayFavorites();
    }

    if (favoritesGrid) {
        favoritesGrid.addEventListener('click', function(event) {
            const removeButton = event.target.closest('.btn-remove-favorite');
            if (removeButton) {
                const tourId = removeButton.dataset.tourId;
                if (confirm('Tem certeza de que deseja remover este passeio dos seus favoritos?')) {
                    removeFromFavorites(tourId);
                }
            }
        });
    }

    // Aguarda o carregamento assíncrono dos passeios antes de renderizar
    if (typeof passeiosManager !== 'undefined' && passeiosManager.passeios.length > 0) {
        loadAndDisplayFavorites();
    } else {
        document.addEventListener('passeiosManagerReady', loadAndDisplayFavorites);
    }
});
