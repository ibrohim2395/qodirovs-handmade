(() => {
    "use strict";

    const USER_KEY = "qodirovs-quiz-user";
    const USER_IDS_KEY = "qodirovs-quiz-user-ids";
    const LOCAL_SCORES_KEY = "qodirovs-quiz-scores";
    const FIREBASE_DATABASE_URL = "";
    const panel = document.getElementById("quiz-panel");
    const content = document.getElementById("quiz-content");
    const overlay = document.getElementById("modal-overlay");
    const openButton = document.getElementById("open-quiz-btn");
    const closeButton = document.getElementById("close-quiz-btn");
    const topicNames = {
        islomiy: "Islomiy savollar",
        dunyoviy: "Dunyoviy bilimlar",
        aralash: "Aralash test"
    };
    let questionBank = null;
    let questionLoadPromise = null;
    let participant = null;
    let game = null;
    let finishInProgress = false;

    function readStorage(key, fallback) {
        try {
            const value = localStorage.getItem(key);
            return value === null ? fallback : JSON.parse(value);
        } catch (error) {
            console.error(`Viktorina ma'lumotini o'qib bo'lmadi (${key}):`, error);
            return fallback;
        }
    }

    function writeStorage(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (error) {
            console.error(`Viktorina ma'lumotini saqlab bo'lmadi (${key}):`, error);
            return false;
        }
    }

    function randomId() {
        const usedIds = new Set(readStorage(USER_IDS_KEY, []));
        if (usedIds.size >= 9000) {
            throw new Error("Bu qurilmada yangi viktorina ID raqami uchun bo'sh joy qolmadi.");
        }
        let value;
        do {
            if (window.crypto && window.crypto.getRandomValues) {
                const bytes = new Uint32Array(1);
                window.crypto.getRandomValues(bytes);
                value = 1000 + (bytes[0] % 9000);
            } else {
                value = 1000 + Math.floor(Math.random() * 9000);
            }
        } while (usedIds.has(String(value)));
        usedIds.add(String(value));
        if (!writeStorage(USER_IDS_KEY, [...usedIds])) {
            throw new Error("ID raqamini qurilmada saqlab bo'lmadi. Brauzer xotirasi sozlamalarini tekshiring.");
        }
        return String(value);
    }

    function getParticipant() {
        const saved = readStorage(USER_KEY, null);
        if (
            saved
            && typeof saved.name === "string"
            && /^\d{4}$/.test(String(saved.id))
        ) {
            return { name: saved.name, id: String(saved.id) };
        }
        return null;
    }

    function participantLabel() {
        return `${participant.name} #${participant.id}`;
    }

    function setPanelOpen(isOpen) {
        panel.setAttribute("aria-hidden", String(!isOpen));
        overlay.hidden = !isOpen;
        document.body.classList.toggle("modal-open", isOpen);
        if (isOpen) closeButton.focus();
    }

    function showMessage(message, isError) {
        const paragraph = document.createElement("p");
        paragraph.className = isError ? "quiz-intro quiz-error" : "quiz-intro";
        paragraph.textContent = message;
        content.replaceChildren(paragraph);
    }

    function makeButton(text, className, action) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = className;
        button.textContent = text;
        button.dataset.quizAction = action;
        return button;
    }

    function userNameForm() {
        const intro = document.createElement("p");
        intro.className = "quiz-intro";
        intro.textContent = "Boshlash uchun ismingizni kiriting. Sizga doimiy 4 xonali ID biriktiriladi.";
        const form = document.createElement("form");
        form.className = "quiz-name-form";
        const label = document.createElement("label");
        label.textContent = "Ismingiz";
        const input = document.createElement("input");
        input.name = "name";
        input.type = "text";
        input.autocomplete = "given-name";
        input.maxLength = 32;
        input.required = true;
        input.placeholder = "Masalan: Madina";
        label.append(input);
        const submit = document.createElement("button");
        submit.className = "primary-button";
        submit.type = "submit";
        submit.textContent = "Ismni saqlash va boshlash";
        form.append(label, submit);
        form.addEventListener("submit", event => {
            event.preventDefault();
            const name = input.value.trim().replace(/\s+/g, " ");
            if (!name) {
                input.focus();
                return;
            }
            try {
                participant = { name, id: randomId() };
            } catch (error) {
                showMessage(error.message, true);
                return;
            }
            if (!writeStorage(USER_KEY, participant)) {
                showMessage("Ismingizni saqlab bo'lmadi. Brauzer xotirasi sozlamalarini tekshiring.", true);
                participant = null;
                return;
            }
            showTopics();
        });
        content.replaceChildren(intro, form);
        input.focus();
    }

    function showTopics() {
        const intro = document.createElement("p");
        intro.className = "quiz-intro";
        intro.textContent = `Xush kelibsiz, ${participantLabel()}! Mavzuni tanlang. Har raundda 10 ta yangi savol beriladi.`;
        const list = document.createElement("div");
        list.className = "quiz-topic-list";
        [
            ["islomiy", "🕌 Islomiy savollar (1000)", "Islomiy bilimlar"],
            ["dunyoviy", "🌍 Dunyoviy bilimlar (1000)", "Fan, tabiat va umumiy bilimlar"],
            ["aralash", "🎲 Aralash test (2000)", "Ikki mavzudan aralash savollar"]
        ].forEach(([topic, title, detail]) => {
            const button = makeButton(title, "quiz-topic-button", "start");
            button.dataset.topic = topic;
            const small = document.createElement("small");
            small.textContent = detail;
            button.append(small);
            list.append(button);
        });
        const solved = readStorage(`qodirovs-quiz-solved-${participant.id}`, {});
        const summary = document.createElement("p");
        summary.className = "quiz-status";
        summary.textContent = `Yechilgan savollar: ${Object.values(solved).reduce((total, ids) => total + (Array.isArray(ids) ? ids.length : 0), 0)} ta`;
        content.replaceChildren(intro, summary, list);

        const savedGame = readStorage(`qodirovs-quiz-session-${participant.id}`, null);
        if (isValidGame(savedGame)) {
            game = savedGame;
            const resume = makeButton(
                `▶️ Viktorina davom etadi (${game.correct} ta to'g'ri)`,
                "quiz-secondary-button",
                "resume"
            );
            content.insertBefore(resume, list);
        }
    }

    function isValidGame(value) {
        return Boolean(
            value
            && topicNames[value.topic]
            && Number.isInteger(value.correct)
            && Array.isArray(value.roundIds)
            && Array.isArray(value.roundAnswers)
            && value.roundAnswers.length === value.roundIds.length
            && Number.isInteger(value.roundIndex)
            && value.roundIndex >= 0
            && value.roundIndex < value.roundIds.length
        );
    }

    function getSolved() {
        const value = readStorage(`qodirovs-quiz-solved-${participant.id}`, {});
        return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    }

    function saveGame() {
        if (!writeStorage(`qodirovs-quiz-session-${participant.id}`, game)) {
            showStorageWarning();
        }
    }

    function showStorageWarning() {
        if (content.querySelector(".quiz-storage-warning")) return;
        const warning = document.createElement("p");
        warning.className = "quiz-notice quiz-error quiz-storage-warning";
        warning.textContent = "Brauzer xotirasiga saqlashda muammo yuz berdi. Sahifani yopishdan oldin xatoni tekshiring.";
        content.append(warning);
    }

    function shuffle(items) {
        const result = items.slice();
        for (let index = result.length - 1; index > 0; index -= 1) {
            const swapIndex = Math.floor(Math.random() * (index + 1));
            [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
        }
        return result;
    }

    function questionsForTopic(topic) {
        return questionBank.filter(item =>
            topic === "aralash" || item.category === topic
        );
    }

    function newRound(topic, resetScore) {
        const solved = getSolved();
        const finishedIds = new Set([
            ...(Array.isArray(solved.islomiy) ? solved.islomiy : []),
            ...(Array.isArray(solved.dunyoviy) ? solved.dunyoviy : [])
        ]);
        const available = shuffle(questionsForTopic(topic).filter(item => !finishedIds.has(item.id)));
        if (resetScore) {
            game = { topic, correct: 0, roundIds: [], roundIndex: 0, roundAnswers: [] };
        }
        if (!available.length) {
            game.roundIds = [];
            game.roundIndex = 0;
            game.roundAnswers = [];
            saveGame();
            showEmptyTopic();
            return;
        }
        game.roundIds = available.slice(0, 10).map(item => item.id);
        game.roundIndex = 0;
        game.roundAnswers = Array(game.roundIds.length).fill(null);
        saveGame();
        renderQuestion();
    }

    function makeProgressBar(percentage) {
        const track = document.createElement("div");
        track.className = "quiz-progress";
        const fill = document.createElement("span");
        fill.style.width = `${percentage}%`;
        track.append(fill);
        return track;
    }

    function renderQuestion() {
        const currentQuestion = questionBank.find(item => item.id === game.roundIds[game.roundIndex]);
        if (!currentQuestion) {
            showMessage("Savol topilmadi. Testni qayta boshlang.", true);
            return;
        }
        const answered = game.roundAnswers[game.roundIndex] !== null;
        const status = document.createElement("p");
        status.className = "quiz-status";
        status.textContent = `${participantLabel()} · ${topicNames[game.topic]} · ${game.correct} ta to'g'ri javob`;
        const progress = makeProgressBar(((game.roundIndex + 1) / game.roundIds.length) * 100);
        const counter = document.createElement("p");
        counter.className = "quiz-status";
        counter.textContent = `${game.roundIndex + 1}/${game.roundIds.length}-savol`;
        const question = document.createElement("h3");
        question.className = "quiz-question";
        question.textContent = currentQuestion.q;
        const options = document.createElement("div");
        options.className = "quiz-options";
        currentQuestion.options.forEach((text, index) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "quiz-option-button";
            button.dataset.quizAction = "answer";
            button.dataset.answer = String(index);
            button.disabled = answered;
            if (answered && index === currentQuestion.ans) button.classList.add("is-correct");
            if (answered && index === game.roundAnswers[game.roundIndex] && index !== currentQuestion.ans) {
                button.classList.add("is-wrong");
            }
            const letter = document.createElement("strong");
            letter.textContent = `${String.fromCharCode(65 + index)}.`;
            const answerText = document.createElement("span");
            answerText.textContent = text;
            button.append(letter, answerText);
            options.append(button);
        });
        content.replaceChildren(status, progress, counter, question, options);
        if (answered) {
            const feedback = document.createElement("p");
            feedback.className = "quiz-feedback";
            const correct = game.roundAnswers[game.roundIndex] === currentQuestion.ans;
            feedback.textContent = correct ? "To'g'ri javob!" : "Bu safar to'g'ri kelmadi. ";
            if (!correct) {
                const correctAnswer = document.createElement("strong");
                correctAnswer.textContent = `To'g'ri javob: ${currentQuestion.options[currentQuestion.ans]}. `;
                feedback.append(correctAnswer);
            }
            feedback.append(document.createTextNode(currentQuestion.info));
            content.append(feedback);
            content.append(makeButton(
                game.roundIndex + 1 < game.roundIds.length ? "Keyingi savol ➡️" : "Raund natijasi ➡️",
                "primary-button quiz-next-button",
                "next"
            ));
        }
    }

    function showEmptyTopic() {
        const heading = document.createElement("p");
        heading.className = "quiz-result";
        heading.textContent = "Bu mavzudagi barcha savollarni yechib bo'ldingiz. Tabriklaymiz!";
        const actions = document.createElement("div");
        actions.className = "quiz-actions";
        actions.append(makeButton("🏁 Reytingni ko'rish", "primary-button", "finish"));
        actions.append(makeButton("Boshqa mavzuni tanlash", "quiz-secondary-button", "topics"));
        content.replaceChildren(heading, actions);
    }

    function showRoundComplete() {
        const solved = getSolved();
        const remaining = questionsForTopic(game.topic).filter(item => {
            return !(Array.isArray(solved[item.category]) && solved[item.category].includes(item.id));
        }).length;
        const roundCorrect = game.roundAnswers.reduce((total, answer, index) => {
            const question = questionBank.find(item => item.id === game.roundIds[index]);
            return total + (question && answer === question.ans ? 1 : 0);
        }, 0);
        const summary = document.createElement("div");
        summary.className = "quiz-result";
        summary.textContent = "Raund yakunlandi!";
        const score = document.createElement("strong");
        score.textContent = `${roundCorrect}/${game.roundIds.length} ta to'g'ri`;
        summary.append(score);
        const total = document.createElement("p");
        total.className = "quiz-status";
        total.textContent = `Umumiy natija: ${game.correct} ta to'g'ri javob · Qolgan savollar: ${remaining} ta`;
        const actions = document.createElement("div");
        actions.className = "quiz-actions";
        if (remaining > 0) {
            actions.append(makeButton("➡️ Yana 10 ta davom ettirish", "primary-button", "continue"));
        }
        actions.append(makeButton("🏁 Tugatish va Reytingni ko'rish", "quiz-secondary-button", "finish"));
        content.replaceChildren(summary, total, actions);
    }

    function markAnswered(question) {
        const solved = getSolved();
        const categorySolved = new Set(Array.isArray(solved[question.category]) ? solved[question.category] : []);
        categorySolved.add(question.id);
        solved[question.category] = [...categorySolved];
        if (!writeStorage(`qodirovs-quiz-solved-${participant.id}`, solved)) {
            showStorageWarning();
        }
    }

    function answerQuestion(index) {
        if (game.roundAnswers[game.roundIndex] !== null || !Number.isInteger(index)) return;
        const question = questionBank.find(item => item.id === game.roundIds[game.roundIndex]);
        if (!question || index < 0 || index > 3) return;
        game.roundAnswers[game.roundIndex] = index;
        if (index === question.ans) game.correct += 1;
        markAnswered(question);
        saveGame();
        renderQuestion();
    }

    function advanceQuestion() {
        if (game.roundAnswers[game.roundIndex] === null) return;
        if (game.roundIndex + 1 < game.roundIds.length) {
            game.roundIndex += 1;
            saveGame();
            renderQuestion();
            return;
        }
        showRoundComplete();
    }

    function validScore(item) {
        return Boolean(
            item
            && typeof item.name === "string"
            && item.name.trim()
            && /^\d{4}$/.test(String(item.id))
            && Number.isInteger(Number(item.score))
            && Number(item.score) >= 0
        );
    }

    function scoreRows(value) {
        if (!value || typeof value !== "object") return [];
        return Object.values(value).filter(validScore).map(item => ({
            name: item.name.trim().slice(0, 32),
            id: String(item.id),
            score: Number(item.score),
            timestamp: Number(item.timestamp) || 0
        }));
    }

    function sortScores(scores) {
        return scores.sort((left, right) =>
            right.score - left.score || left.timestamp - right.timestamp
        ).slice(0, 20);
    }

    function renderLeaderboard(rows, sourceMessage) {
        const section = document.createElement("section");
        section.className = "quiz-board";
        const heading = document.createElement("h3");
        heading.textContent = "🏆 Top-20 reyting";
        const list = document.createElement("ol");
        list.className = "quiz-board-list";
        rows.forEach((row, index) => {
            const item = document.createElement("li");
            const medal = index === 0 ? "🥇 " : index === 1 ? "🥈 " : index === 2 ? "🥉 " : "";
            item.textContent = `${medal}${index + 1}. ${row.name} #${row.id} — ${row.score} ta to'g'ri javob`;
            list.append(item);
        });
        if (!rows.length) {
            const empty = document.createElement("li");
            empty.textContent = "Hozircha reytingda natijalar yo'q.";
            list.append(empty);
        }
        const notice = document.createElement("p");
        notice.className = "quiz-notice";
        notice.textContent = sourceMessage;
        section.append(heading, list, notice);
        return section;
    }

    function firebaseUrl() {
        const root = FIREBASE_DATABASE_URL.trim().replace(/\/+$/, "");
        if (!root) return "";
        if (!/^https:\/\/[^/]+(?:\/.*)?$/i.test(root)) {
            throw new Error("FIREBASE_DATABASE_URL HTTPS manzil bo'lishi kerak.");
        }
        return `${root}/quiz-scores.json`;
    }

    async function requestFirebase(url, options) {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 8000);
        try {
            const response = await fetch(url, { ...options, signal: controller.signal });
            if (!response.ok) throw new Error(`Firebase javobi: HTTP ${response.status}`);
            return response.json();
        } finally {
            window.clearTimeout(timeout);
        }
    }

    async function finishGame() {
        if (finishInProgress || !participant) return;
        finishInProgress = true;
        const result = {
            name: participant.name,
            id: participant.id,
            score: game ? game.correct : 0,
            timestamp: Date.now()
        };
        const localScores = readStorage(LOCAL_SCORES_KEY, []);
        const savedScores = Array.isArray(localScores) ? localScores.filter(validScore) : [];
        savedScores.push(result);
        writeStorage(LOCAL_SCORES_KEY, savedScores.slice(-500));
        if (game) {
            try {
                localStorage.removeItem(`qodirovs-quiz-session-${participant.id}`);
            } catch (error) {
                console.error("Viktorina holatini o'chirib bo'lmadi:", error);
            }
        }
        const summary = document.createElement("div");
        summary.className = "quiz-result";
        summary.textContent = `Natijangiz: ${participantLabel()}`;
        const score = document.createElement("strong");
        score.textContent = `${result.score} ta to'g'ri javob`;
        summary.append(score);
        const loading = document.createElement("p");
        loading.className = "quiz-status";
        loading.textContent = "Reyting yangilanmoqda...";
        content.replaceChildren(summary, loading);
        const actions = document.createElement("div");
        actions.className = "quiz-actions";
        const back = makeButton("Boshqa mavzuni tanlash", "quiz-secondary-button", "topics");
        actions.append(back);
        content.append(actions);
        let rows = sortScores(scoreRows(savedScores));
        let source = "Firebase ulanmagan: bu reyting faqat ushbu qurilmada saqlanadi.";
        try {
            const endpoint = firebaseUrl();
            if (endpoint) {
                await requestFirebase(endpoint, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(result)
                });
                const query = `${endpoint}?orderBy=%22score%22&limitToLast=20`;
                const remoteRows = scoreRows(await requestFirebase(query));
                rows = sortScores(remoteRows);
                source = "Jonli umumiy reyting Firebase Realtime Database'dan olindi.";
            }
        } catch (error) {
            console.error("Firebase reytingini yangilab bo'lmadi:", error);
            source = "Firebase bilan bog'lanib bo'lmadi; hozircha ushbu qurilmadagi reyting ko'rsatilmoqda.";
        }
        content.replaceChildren(summary, renderLeaderboard(rows, source), actions);
        finishInProgress = false;
    }

    function loadQuestionBank() {
        if (questionBank) return Promise.resolve(true);
        if (questionLoadPromise) return questionLoadPromise;
        questionLoadPromise = (async () => {
            content.replaceChildren(Object.assign(document.createElement("p"), {
                className: "quiz-loading",
                textContent: "Savollar bazasi yuklanmoqda..."
            }));
            try {
                const response = await fetch("js/quiz_data.json", { cache: "force-cache" });
                if (!response.ok) throw new Error(`Savollar fayli yuklanmadi (HTTP ${response.status}).`);
                const data = await response.json();
                if (
                    !Array.isArray(data)
                    || data.some(item =>
                        !item
                        || typeof item.id !== "string"
                        || !["islomiy", "dunyoviy"].includes(item.category)
                        || typeof item.q !== "string"
                        || !Array.isArray(item.options)
                        || item.options.length !== 4
                        || !Number.isInteger(item.ans)
                        || item.ans < 0
                        || item.ans > 3
                        || typeof item.info !== "string"
                    )
                ) {
                    throw new Error("Savollar bazasi kutilgan formatga mos emas.");
                }
                questionBank = data;
                return true;
            } catch (error) {
                console.error("Viktorina savollarini yuklab bo'lmadi:", error);
                content.replaceChildren(
                    Object.assign(document.createElement("p"), {
                        className: "quiz-intro quiz-error",
                        textContent: `${error.message} Internet aloqasini tekshirib, qayta urinib ko'ring.`
                    }),
                    makeButton("Qayta yuklash", "quiz-secondary-button", "retry")
                );
                return false;
            } finally {
                questionLoadPromise = null;
            }
        })();
        return questionLoadPromise;
    }

    async function openQuiz() {
        setPanelOpen(true);
        if (!(await loadQuestionBank())) return;
        participant = getParticipant();
        if (!participant) {
            userNameForm();
            return;
        }
        showTopics();
    }

    content.addEventListener("click", event => {
        const button = event.target.closest("[data-quiz-action]");
        if (!button) return;
        const action = button.dataset.quizAction;
        if (action === "retry") {
            questionBank = null;
            openQuiz();
        } else if (action === "start") {
            newRound(button.dataset.topic, true);
        } else if (action === "resume") {
            renderQuestion();
        } else if (action === "answer") {
            answerQuestion(Number(button.dataset.answer));
        } else if (action === "next") {
            advanceQuestion();
        } else if (action === "continue") {
            newRound(game.topic, false);
        } else if (action === "finish") {
            finishGame();
        } else if (action === "topics") {
            game = null;
            showTopics();
        }
    });

    openButton.addEventListener("click", openQuiz);
    closeButton.addEventListener("click", () => setPanelOpen(false));
    overlay.addEventListener("click", () => {
        if (panel.getAttribute("aria-hidden") === "false") setPanelOpen(false);
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && panel.getAttribute("aria-hidden") === "false") {
            setPanelOpen(false);
        }
    });
})();
