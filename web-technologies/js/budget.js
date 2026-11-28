const budgetForm = document.querySelector('#budget-calculator');
const travelers = document.querySelector('#traveler-count');
const groupHeading = document.querySelector('#budget-group');
const groupTotal = document.querySelector('#budget-total');
const budgetStatus = document.querySelector('#budget-status');
const groupCosts = [...document.querySelectorAll('.budget-group-cost')];
const rubles = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  maximumFractionDigits: 0,
});

budgetForm.noValidate = true;

budgetForm.addEventListener('submit', (event) => {
  event.preventDefault();

  if (!travelers.validity.valid) {
    travelers.setAttribute('aria-invalid', 'true');
    budgetStatus.textContent = 'Введите целое количество путешественников от 1 до 30.';
    travelers.focus();
    return;
  }

  const count = travelers.valueAsNumber;
  let total = 0;
  for (const cell of groupCosts) {
    const perPerson = Number(cell.previousElementSibling.querySelector('data').value);
    const cost = perPerson * count;
    cell.textContent = rubles.format(cost);
    total += cost;
  }

  groupHeading.textContent = `На группу (${count})`;
  groupTotal.textContent = rubles.format(total);
  travelers.removeAttribute('aria-invalid');
  budgetStatus.textContent = `Общий бюджет группы — ${rubles.format(total)}.`;
});

travelers.addEventListener('input', () => {
  travelers.removeAttribute('aria-invalid');
  budgetStatus.textContent = '';
});
