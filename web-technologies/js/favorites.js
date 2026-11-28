const favoriteButton = document.querySelector('[data-favorite-route]');
const favoriteList = document.querySelector('#favorite-routes');
const favoriteStatus = document.querySelector('#favorite-status');
const favoriteKey = 'turmarshrut-favorites';

function readFavorites() {
  const saved = JSON.parse(localStorage.getItem(favoriteKey));
  return new Set(Array.isArray(saved) ? saved : []);
}

function renderFavorites(saved) {
  if (favoriteButton) {
    const selected = saved.has(favoriteButton.dataset.favoriteRoute);
    favoriteButton.textContent = selected ? 'Убрать из избранного' : 'В избранное';
  }

  if (favoriteList) {
    let count = 0;
    for (const item of favoriteList.children) {
      item.hidden = !saved.has(item.querySelector('a').getAttribute('href'));
      if (!item.hidden) count++;
    }
    favoriteList.hidden = count === 0;
    favoriteStatus.textContent = count ? '' : 'В избранном пока нет маршрутов.';
  }
}

function refreshFavorites() {
  try {
    renderFavorites(readFavorites());
    if (favoriteButton) favoriteButton.hidden = false;
  } catch {
    favoriteStatus.textContent = 'Избранное недоступно в этом браузере.';
  }
}

favoriteButton?.addEventListener('click', () => {
  try {
    const saved = readFavorites();
    const route = favoriteButton.dataset.favoriteRoute;
    const selected = saved.has(route);
    if (selected) saved.delete(route);
    else saved.add(route);

    localStorage.setItem(favoriteKey, JSON.stringify([...saved]));
    renderFavorites(saved);
    favoriteStatus.textContent = selected ? 'Маршрут удалён из избранного.' : 'Маршрут сохранён в личном кабинете.';
  } catch {
    favoriteStatus.textContent = 'Не удалось сохранить изменение.';
  }
});

window.addEventListener('storage', (event) => {
  if (event.key === favoriteKey || event.key === null) refreshFavorites();
});
window.addEventListener('pageshow', refreshFavorites);
refreshFavorites();
