import { DEFAULT_MODEL, DEFAULT_MOODLE_SITE, isQuizAttempt } from "./settings.js";

const form = document.querySelector("#settings");
const keyInput = document.querySelector("#key");
const modelInput = document.querySelector("#model");
const save = document.querySelector("#save");
const hideNotes = document.querySelector("#hide-notes");
const connect = document.querySelector("#connect");
const status = document.querySelector("#status");

async function initialize() {
  await chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
  const [settings, [tab]] = await Promise.all([
    chrome.storage.local.get({ apiKey: "", model: DEFAULT_MODEL, hideNotes: false }),
    chrome.tabs.query({ active: true, currentWindow: true }),
  ]);
  keyInput.value = settings.apiKey;
  modelInput.value = settings.model;
  save.disabled = false;
  hideNotes.checked = settings.hideNotes;
  hideNotes.disabled = false;

  const url = tab?.url && new URL(tab.url);
  if (!url || !/^https?:$/.test(url.protocol)) {
    return;
  }

  const host = `${url.protocol}//${url.hostname}`;
  if (host === DEFAULT_MOODLE_SITE) {
    connect.textContent = `${url.hostname} подключён автоматически`;
    return;
  }

  const id = `moodle-${encodeURIComponent(host)}`;
  const origins = [`${host}/*`];
  const registration = {
    id,
    matches: [
      `${host}/mod/quiz/attempt.php*`,
      `${host}/*/mod/quiz/attempt.php*`,
    ],
    js: ["content.js"],
    css: ["content.css"],
    runAt: "document_idle",
  };
  const scripts = await chrome.scripting.getRegisteredContentScripts({ ids: [id] });
  if (scripts.length && await chrome.permissions.contains({ origins })) {
    connect.textContent = `${url.hostname} подключён`;
    return;
  }

  connect.disabled = false;
  connect.addEventListener("click", async () => {
    connect.disabled = true;
    let connected = false;
    try {
      if (!await chrome.permissions.request({ origins })) {
        status.textContent = "Chrome не получил доступ к сайту.";
        return;
      }
      const registered = await chrome.scripting.getRegisteredContentScripts({ ids: [id] });
      if (!registered.length) {
        await chrome.scripting.registerContentScripts([registration]);
      }
      connected = true;
      connect.textContent = `${url.hostname} подключён`;
      status.textContent = "Сайт подключён. Заметки доступны на страницах попыток тестов.";
      if (isQuizAttempt(url)) {
        try {
          const target = { tabId: tab.id };
          await chrome.scripting.insertCSS({ target, files: ["content.css"] });
          await chrome.scripting.executeScript({ target, files: ["content.js"] });
          status.textContent = "Сайт подключён.";
        } catch {
          status.textContent = "Сайт подключён. Обновите открытую страницу теста.";
        }
      }
    } catch (error) {
      status.textContent = `Не удалось подключить сайт. ${error.message}`;
    } finally {
      connect.disabled = connected;
    }
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const apiKey = keyInput.value.trim();
  if (!apiKey) {
    status.textContent = "Введите API-ключ Gemini.";
    return;
  }
  try {
    await chrome.storage.local.set({ apiKey, model: modelInput.value.trim() });
    status.textContent = "Настройки сохранены.";
  } catch {
    status.textContent = "Не удалось сохранить настройки.";
  }
});

hideNotes.addEventListener("change", async () => {
  hideNotes.disabled = true;
  try {
    await chrome.storage.local.set({ hideNotes: hideNotes.checked });
    status.textContent = hideNotes.checked ? "Заметки скрыты." : "Заметки показаны.";
  } catch {
    hideNotes.checked = !hideNotes.checked;
    status.textContent = "Не удалось изменить видимость заметок.";
  } finally {
    hideNotes.disabled = false;
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.hideNotes) {
    hideNotes.checked = changes.hideNotes.newValue === true;
  }
});

initialize().catch((error) => {
  status.textContent = `Не удалось открыть настройки. ${error.message}`;
});
