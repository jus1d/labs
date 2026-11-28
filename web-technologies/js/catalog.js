const form = document.querySelector('#catalog-filters');
const list = document.querySelector('.catalog-results .route-cards');
const resultsCount = document.querySelector('#results-count');
const noResults = document.querySelector('#no-results');
const controls = [...form.querySelectorAll('input, select')];
const collator = new Intl.Collator('ru');

function normalize(value) {
  return value.toLocaleLowerCase('ru').replaceAll('ё', 'е').trim();
}

const routes = [...list.children].map((card) => {
  const name = card.querySelector('a').textContent;
  return {
    card,
    name,
    searchText: normalize(`${name} ${card.querySelector('.region').textContent} ${card.dataset.keywords}`),
    region: card.dataset.region,
    difficulty: card.dataset.difficulty,
    duration: Number(card.querySelector('.duration').value),
    distance: Number(card.querySelector('.distance').value),
  };
});

const sorters = {
  name: (a, b) => collator.compare(a.name, b.name),
  duration: (a, b) => a.duration - b.duration,
  distance: (a, b) => a.distance - b.distance,
};

function renderResults() {
  const { q, region, difficulty, sort } = Object.fromEntries(new FormData(form));
  const query = normalize(q);
  const terms = query ? query.split(/\s+/) : [];
  const ordered = [...routes].sort((a, b) => sorters[sort](a, b) || sorters.name(a, b));
  let count = 0;

  for (const route of ordered) {
    const matches = terms.every((term) => route.searchText.includes(term))
      && (!region || route.region === region)
      && (!difficulty || route.difficulty === difficulty);

    route.card.hidden = !matches;
    if (matches) count++;
    list.append(route.card);
  }

  resultsCount.textContent = `Найдено маршрутов: ${count}.`;
  noResults.hidden = count !== 0;
}

function readUrl() {
  const params = new URLSearchParams(location.search);
  for (const control of controls) {
    const value = params.get(control.name);
    if (control.tagName === 'SELECT') {
      const options = [...control.options];
      control.value = options.some((option) => option.value === value) ? value : options[0].value;
    } else {
      control.value = value ?? '';
    }
  }
  renderResults();
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const url = new URL(location.href);
  for (const [key, value] of new FormData(form)) {
    if (value && !(key === 'sort' && value === 'name')) {
      url.searchParams.set(key, value);
    } else {
      url.searchParams.delete(key);
    }
  }
  if (location.protocol !== 'file:' && url.href !== location.href) {
    history.pushState(null, '', url);
  }
  renderResults();
});

form.addEventListener('reset', (event) => {
  event.preventDefault();
  for (const control of controls) {
    if (control.tagName === 'SELECT') control.selectedIndex = 0;
    else control.value = control.defaultValue;
  }
  form.requestSubmit();
});

window.addEventListener('popstate', readUrl);
readUrl();
