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

    const choices = [...formulation.querySelectorAll(
      '.answer input[type="radio"], .answer input[type="checkbox"]',
    )].map((input) => {
      const labelledBy = input.getAttribute("aria-labelledby")?.split(/\s+/) ?? [];
      const label = labelledBy.map((id) => document.getElementById(id)?.innerText).join(" ").trim();
      return label || [...input.labels].map((element) => element.innerText).join(" ").trim();
    }).filter(Boolean);

    const panel = document.createElement("details");
    panel.className = "moodle-gemini";
    panel.hidden = true;
    const title = document.createElement("summary");
    title.textContent = "Заметка";
    const status = document.createElement("div");
    status.className = "moodle-gemini-status";
    status.setAttribute("role", "status");
    const retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = "Повторить";
    retry.hidden = true;
    panel.append(title, status, retry);
    formulation.append(panel);

    const data = { id: items.length + 1, text };
    if (choices.length) {
      data.choices = choices;
      data.multiple = Boolean(formulation.querySelector('.answer input[type="checkbox"]'));
    }
    const item = { data, panel, status, retry };
    retry.addEventListener("click", () => requestAnswers([item]));
    items.push(item);
  }

  if (!items.length) {
    return;
  }

  function setNotesHidden(hidden) {
    for (const { panel } of items) {
      panel.hidden = hidden;
    }
  }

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
  );

  async function requestAnswers(batch) {
    for (const item of batch) {
      item.status.textContent = "Запрашиваем ответ…";
      item.retry.hidden = true;
    }
    let response;
    try {
      response = await chrome.runtime.sendMessage({
        type: "answerQuiz",
        questions: batch.map((item) => item.data),
      });
    } catch {
      response = { error: "Не удалось связаться с расширением. Обновите страницу." };
    }

    const answers = new Map((response?.answers ?? []).map(({ id, answer }) => [id, answer]));
    for (const item of batch) {
      const answer = answers.get(item.data.id);
      item.status.textContent = answer ?? response?.error ?? "Ответ для этого вопроса недоступен.";
      item.retry.hidden = Boolean(answer);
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
