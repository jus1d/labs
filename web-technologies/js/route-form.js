const form = document.querySelector('#route-form');
const fields = [...form.querySelectorAll('input, select, textarea')];
const status = document.querySelector('#route-form-status');
const authorName = document.querySelector('#author-name');
const photo = document.querySelector('#route-photo');
const photoTypes = photo.accept.split(',');
const maxPhotoSize = 5 * 1024 * 1024;
let formRevision = 0;

function getPhotoError(file) {
  if (!file) return 'Выберите фотографию маршрута.';
  if (!photoTypes.includes(file.type)) return 'Выберите JPG, PNG или WebP.';
  if (!file.size) return 'Файл пуст. Выберите другое фото.';
  if (file.size > maxPhotoSize) return 'Размер фото должен быть не больше 5 МБ.';
  return '';
}

function getEmailError(field) {
  const parts = field.value.split('@');
  if (parts.length !== 2 || parts.some((part) => !part)) {
    return 'Введите адрес вида name@example.com.';
  }

  const [local, domain] = parts;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return 'До @ нельзя ставить точку с краю или две точки подряд.';
  }
  if (local.length > 64) return 'До @ допустимо не более 64 символов.';
  if (domain.length > 253) return 'Домен должен быть не длиннее 253 символов.';

  const labels = domain.split('.');
  if (labels.some((label) => label.length > 63)) {
    return 'Каждая часть домена должна быть не длиннее 63 символов.';
  }
  if (labels.length < 2 || labels.some((label) => !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label))) {
    return 'Введите полный домен, например example.com.';
  }
  // В SMTP-путь входят угловые скобки, поэтому на сам адрес остаётся 254 байта.
  if (field.value.length > 254) return 'Адрес должен быть не длиннее 254 символов.';
  return field.validity.typeMismatch ? 'Введите корректный адрес почты.' : '';
}

function getError(field) {
  if (field === photo) return getPhotoError(photo.files[0]);
  const { validity, minLength } = field;

  if (validity.badInput) return 'Введите число.';
  if (validity.valueMissing || (field.type === 'text' && !field.value.trim())) {
    if (field.type === 'checkbox') return 'Подтвердите согласие.';
    if (field.tagName === 'SELECT') return 'Выберите вариант из списка.';
    return 'Заполните это поле.';
  }
  if (field.type === 'email') return getEmailError(field);
  if (validity.patternMismatch) return 'Введите имя в указанном формате.';
  if (validity.rangeUnderflow || validity.rangeOverflow) return 'Допустимо от 1 до 30 дней.';
  if (validity.stepMismatch) return 'Введите целое число дней.';
  if (minLength > 0 && field.value.trim().length < minLength) {
    return `Нужно не менее ${minLength} символов без пробелов по краям.`;
  }
  return validity.valid ? '' : field.validationMessage;
}

function validate(field, error = getError(field)) {
  document.getElementById(`${field.id}-error`).textContent = error;
  field.setAttribute('aria-invalid', String(Boolean(error)));
  return !error;
}

form.noValidate = true;

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const revision = ++formRevision;
  authorName.value = authorName.value.trim();
  const firstInvalid = fields.filter((field) => !validate(field))[0];
  if (firstInvalid) {
    status.textContent = 'Исправьте отмеченные поля.';
    firstInvalid.focus();
    return;
  }

  const file = photo.files[0];
  status.textContent = 'Проверяем фотографию…';
  let photoError = '';
  try {
    const image = await createImageBitmap(file);
    image.close();
  } catch {
    photoError = 'Не удалось открыть фото. Выберите другой файл.';
  }
  if (revision !== formRevision) return;

  validate(photo, photoError);
  status.textContent = photoError ? 'Исправьте отмеченные поля.' : 'Данные маршрута прошли проверку.';
  if (photoError) photo.focus();
});

form.addEventListener('input', ({ target }) => {
  if (!fields.includes(target)) return;
  formRevision++;
  status.textContent = '';
  if (target === photo || target.hasAttribute('aria-invalid')) validate(target);
});

form.addEventListener('focusout', ({ target }) => {
  if (target === authorName) authorName.value = authorName.value.trim();
  if (fields.includes(target) && (target.value || target.hasAttribute('aria-invalid'))
    && target.type !== 'checkbox' && target !== photo) {
    validate(target);
  }
});
