const form = document.querySelector('#travel-checklist');
const items = [...form.querySelectorAll('input[type="checkbox"]')];
const progress = document.querySelector('#checklist-progress');
const status = document.querySelector('#checklist-status');
const storageKey = 'turmarshrut-checklist';

function updateProgress(message = '') {
  progress.value = items.filter((item) => item.checked).length;
  status.textContent = `Выполнено ${progress.value} из ${items.length}.${message}`;
}

function restoreChecklist() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) {
      for (const item of items) item.checked = saved.includes(item.name);
    }
    updateProgress();
  } catch {
    updateProgress(' Сохранённые отметки недоступны.');
  }
}

function saveChecklist(message) {
  try {
    const checked = items.filter((item) => item.checked).map((item) => item.name);
    localStorage.setItem(storageKey, JSON.stringify(checked));
    updateProgress(message);
  } catch {
    updateProgress(' Не удалось сохранить отметки в браузере.');
  }
}

progress.max = items.length;
restoreChecklist();
form.addEventListener('change', () => updateProgress());
form.addEventListener('submit', (event) => {
  event.preventDefault();
  saveChecklist(' Отметки сохранены.');
});
form.addEventListener('reset', (event) => {
  event.preventDefault();
  for (const item of items) item.checked = false;
  saveChecklist(' Отметки сброшены.');
});
