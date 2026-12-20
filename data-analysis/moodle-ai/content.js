(() => {
  if (!location.pathname.endsWith("/mod/quiz/attempt.php")) {
    return;
  }

  const items = [];
  for (const question of document.querySelectorAll(".que:not(.description)")) {
    const formulation = question.querySelector(".formulation");
    const text = formulation?.querySelector(".qtext")?.innerText.trim();
    if (!text || formulation.querySelector(".moodle-gemini")) {
      continue;
    }

    const choices = [];
    for (const input of formulation.querySelectorAll(
      '.answer input[type="radio"], .answer input[type="checkbox"]',
    )) {
      const labelledBy = input.getAttribute("aria-labelledby")?.split(/\s+/) ?? [];
      const labels = labelledBy.map((id) => document.getElementById(id)).filter(Boolean);
      const element = labels[0] ?? input.labels[0] ?? input.closest(".r0, .r1");
      const label = labels.map((node) => node.innerText).join(" ").trim() || element?.innerText.trim();
      if (label) {
        choices.push({ element, label, multiple: input.type === "checkbox" });
      }
    }

    const textField = formulation.querySelector(
      'input:not([type]), input[type="text"], input[type="number"], textarea, [contenteditable="true"]',
    );
    let quickNote;
    if (textField && !choices.length) {
      const details = document.createElement("details");
      details.className = "moodle-gemini-quick-note";
      details.hidden = true;
      const summary = document.createElement("summary");
      summary.textContent = "…";
      summary.setAttribute("aria-label", "Подсказка для текстового поля");
      summary.title = "Подсказка для текстового поля";
      const value = document.createElement("div");
      details.append(summary, value);
      (textField.closest(".answer") ?? formulation).append(details);
      quickNote = { details, value };
    }

    const panel = document.createElement("details");
    panel.className = "moodle-gemini";
    panel.hidden = true;
    const title = document.createElement("summary");
    title.textContent = "Заметка";
    const resultBox = document.createElement("div");
    resultBox.className = "moodle-gemini-result";
    const status = document.createElement("div");
    status.className = "moodle-gemini-status";
    status.setAttribute("role", "status");
    const retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = "Повторить";
    retry.hidden = true;
    resultBox.append(status, retry);
    panel.append(title, resultBox);
    formulation.append(panel);

    const data = { id: items.length + 1, text };
    if (choices.length) {
      data.choices = choices.map(({ label }) => label);
      data.multiple = choices.some(({ multiple }) => multiple);
    }
    if (quickNote) {
      data.textEntry = true;
    }
    const item = { data, panel, resultBox, status, retry, choices, quickNote, selected: [], failed: false };
    retry.addEventListener("click", () => requestAnswers([item]));
    items.push(item);
  }

  if (!items.length) {
    return;
  }

  const toggle = document.createElement("button");
  toggle.className = "moodle-gemini-toggle";
  toggle.type = "button";
  toggle.textContent = "◐";
  toggle.title = "Компактный режим (Alt+Shift+M)";
  toggle.setAttribute("aria-label", "Компактный режим");
  toggle.setAttribute("aria-keyshortcuts", "Alt+Shift+M");
  toggle.disabled = true;
  document.body.append(toggle);

  let notesHidden;
  function renderItem({ panel, resultBox, choices, quickNote, selected, failed }) {
    panel.hidden = notesHidden !== false;
    if (notesHidden && failed) {
      if (resultBox.parentElement === panel) {
        panel.after(resultBox);
      }
    } else if (resultBox.parentElement !== panel) {
      panel.append(resultBox);
    }

    for (const [index, { element }] of choices.entries()) {
      element.classList.toggle("moodle-gemini-suggested-choice", notesHidden && selected.includes(index + 1));
    }
    if (quickNote) {
      quickNote.details.hidden = !notesHidden || !quickNote.value.textContent;
    }
  }

  function setNotesHidden(hidden) {
    notesHidden = hidden;
    toggle.setAttribute("aria-pressed", String(hidden));
    for (const item of items) {
      renderItem(item);
    }
  }

  toggle.addEventListener("click", async () => {
    toggle.disabled = true;
    const hideNotes = !notesHidden;
    try {
      const response = await chrome.runtime.sendMessage({ type: "setNotesVisibility", hideNotes });
      if (!response?.saved) {
        throw new Error("Не удалось переключить режим.");
      }
      setNotesHidden(hideNotes);
      toggle.title = "Компактный режим (Alt+Shift+M)";
    } catch {
      toggle.title = "Не удалось переключить режим. Обновите страницу.";
    } finally {
      toggle.disabled = false;
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.repeat || !event.altKey || !event.shiftKey ||
        event.ctrlKey || event.metaKey || event.code !== "KeyM") {
      return;
    }
    if (event.target?.closest?.(
      'input:not([type="radio"], [type="checkbox"]), textarea, select, [contenteditable]',
    )) {
      return;
    }
    event.preventDefault();
    toggle.click();
  });

  let visibilityUpdated = false;
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "notesVisibilityChanged") {
      visibilityUpdated = true;
      setNotesHidden(message.hideNotes);
    }
  });

  chrome.runtime.sendMessage({ type: "getNotesVisibility" }).then(
    (response) => {
      if (!visibilityUpdated) {
        setNotesHidden(response?.hideNotes === true);
      }
    },
    () => {
      if (!visibilityUpdated) {
        setNotesHidden(false);
      }
    },
  ).finally(() => {
    toggle.disabled = false;
  });

  async function requestAnswers(batch) {
    for (const item of batch) {
      item.status.textContent = "Запрашиваем ответ…";
      item.status.classList.remove("moodle-gemini-error");
      item.retry.hidden = true;
    }
    let response;
    try {
      response = await chrome.runtime.sendMessage({
        type: "answerQuiz",
        questions: batch.map((item) => item.data),
      });
    } catch {
      response = null;
    }

    const answers = new Map((response?.answers ?? []).map((answer) => [answer.id, answer]));
    for (const item of batch) {
      const result = answers.get(item.data.id);
      const answer = result?.answer;
      const selected = Array.isArray(result?.selectedChoices)
        ? [...new Set(result.selectedChoices)].filter((number) =>
          Number.isInteger(number) && number >= 1 && number <= item.choices.length)
        : [];
      item.selected = item.data.multiple || selected.length <= 1 ? selected : [];
      if (item.quickNote) {
        const suggestedText = typeof result?.suggestedText === "string" && result.suggestedText.trim();
        item.quickNote.value.textContent = suggestedText || answer || "";
      }
      item.failed = !answer;
      item.status.classList.toggle("moodle-gemini-error", item.failed);
      item.status.textContent = answer || "Ошибка сети";
      item.retry.hidden = !item.failed;
      renderItem(item);
    }
  }

  async function answerPage() {
    const batchSize = 10;
    for (let offset = 0; offset < items.length; offset += batchSize) {
      await requestAnswers(items.slice(offset, offset + batchSize));
    }
  }

  for (const item of items) {
    item.status.textContent = "В очереди на отправку…";
  }
  void answerPage();
})();
