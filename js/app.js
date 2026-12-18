(function () {
    const app = document.getElementById("app");
    const dots = document.getElementById("dots");
    const prevBtn = document.getElementById("prev");
    const nextBtn = document.getElementById("next");
    const finishBtn = document.getElementById("finish");

    const CHARACTER_SRC = "assets/images/sage-pixel.png";

    let current = 0;
    let activeTimers = [];
    let cleanupFns = [];
    let captureArrows = false;
    let musicVolume = 0.7;
    let musicMuted = false;
    let musicPaused = false;

    const BG_PLAYLIST = [
        "assets/audio/daydreaming.mp3",
        "assets/audio/land-of-the-rising-sun-2.mp3"
    ];
    let bgAudio = null;
    let bgTrackIndex = 0;
    let bgUnlocked = false;
    let bossMusic = null;
    let sessionFinished = false;
    const playingVideos = new Set();
    const activeSounds = new Set();

    const gameState = {
        coins: 0,
        cleared: 0
    };

    function clearActiveTimers() {
        captureArrows = false;
        activeTimers.forEach(function (id) {
            clearInterval(id);
            clearTimeout(id);
        });
        activeTimers = [];
        cleanupFns.forEach(function (fn) {
            fn();
        });
        cleanupFns = [];
    }

    function makeCharacter() {
        const img = document.createElement("img");
        img.className = "character";
        img.src = CHARACTER_SRC;
        img.alt = "Пиксельный рассказчик";
        return img;
    }

    function typeText(el, text, done) {
        let finished = false;
        let i = 0;
        el.textContent = "";

        function finish() {
            if (finished) {
                return;
            }
            finished = true;
            clearInterval(timer);
            el.textContent = text;
            done();
        }

        const speed = text.length > 250 ? 14 : 28;
        const timer = setInterval(function () {
            i++;
            el.textContent = text.slice(0, i);
            if (i >= text.length) {
                finish();
            }
        }, speed);
        activeTimers.push(timer);

        el.addEventListener("click", finish);
    }

    function startTyping(character, items, done) {
        if (!items.length) {
            done();
            return;
        }

        character.classList.add("talking");
        let index = 0;

        function next() {
            if (index >= items.length) {
                character.classList.remove("talking");
                done();
                return;
            }
            const item = items[index];
            index++;
            typeText(item.el, item.text, next);
        }

        next();
    }

    function renderStandard(content, character, screen) {
        const items = [];
        const isMapRevisit = screen.map && gameState.cleared > 0;
        const mapText = screen.victoryTexts ? screen.victoryTexts[gameState.cleared] : null;
        const spokenText = (isMapRevisit && mapText) ? mapText : screen.text;

        if (screen.title) {
            const title = document.createElement("h1");
            content.appendChild(title);
            items.push({ el: title, text: screen.title });
        }

        if (screen.dialog && spokenText) {
            const bubble = document.createElement("div");
            bubble.className = "bubble";
            const text = document.createElement("p");
            text.className = "dialog-text";
            bubble.appendChild(text);
            content.appendChild(bubble);
            items.push({ el: text, text: spokenText });
        } else if (spokenText) {
            const text = document.createElement("p");
            content.appendChild(text);
            items.push({ el: text, text: spokenText });
        }

        if (screen.video) {
            const videoBlock = document.createElement("div");
            videoBlock.className = "wishes-video-block revealed";

            if (screen.videoTitle) {
                const videoTitle = document.createElement("p");
                videoTitle.className = "wishes-video-title";
                videoTitle.textContent = screen.videoTitle;
                videoBlock.appendChild(videoTitle);
            }

            const video = document.createElement("video");
            video.className = "wishes-video";
            video.src = screen.video;
            video.controls = true;
            video.playsInline = true;
            video.volume = typeof screen.videoVolume === "number" ? screen.videoVolume : 0.5;
            videoBlock.appendChild(video);

            watchVideoAudio(video);
            playingVideos.add(video);
            syncBackgroundMusic();

            const playPromise = video.play();
            if (playPromise) {
                playPromise.catch(function () {
                    playingVideos.delete(video);
                    syncBackgroundMusic();
                });
            }

            content.appendChild(videoBlock);
        }

        const questMap = screen.map ? makeQuestMap() : null;
        if (questMap) {
            content.appendChild(questMap);
        }

        const choices = isMapRevisit
            ? (gameState.cleared >= 5 ? makeChoices({ choices: [{ label: "Открыть сокровища!", goTo: "final" }] }) : null)
            : makeChoices(screen);
        if (choices) {
            content.appendChild(choices);
        }

        startTyping(character, items, function () {
            [questMap, choices].forEach(function (el) {
                if (el) {
                    el.classList.remove("pending");
                    el.classList.add("revealed");
                }
            });
        });
    }

    function makeQuestMap() {
        const panel = document.createElement("div");
        panel.className = "quest-panel pending";

        const points = [
            { x: 45, y: 95, label: "1" },
            { x: 145, y: 40, label: "2" },
            { x: 250, y: 100, label: "3" },
            { x: 355, y: 40, label: "4" },
            { x: 455, y: 95, label: "5" }
        ];

        const wrap = document.createElement("div");
        wrap.className = "map-wrap";

        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("viewBox", "0 0 500 130");
        svg.setAttribute("class", "quest-map");
        svg.setAttribute("aria-hidden", "true");

        const path = document.createElementNS(svgNS, "path");
        path.setAttribute("d", "M 45 95 C 85 95, 105 40, 145 40 C 185 40, 210 100, 250 100 C 290 100, 315 40, 355 40 C 395 40, 415 95, 455 95");
        path.setAttribute("class", "quest-map__path");
        svg.appendChild(path);
        wrap.appendChild(svg);

        points.forEach(function (point, index) {
            const node = document.createElement("button");
            node.type = "button";
            const isActive = index === gameState.cleared;
            const isDone = index < gameState.cleared;
            node.className = "map-node" + (isActive ? " map-node--active" : "") + (isDone ? " map-node--done" : "");
            node.style.left = (point.x / 500 * 100) + "%";
            node.style.top = (point.y / 130 * 100) + "%";
            node.textContent = isDone ? "✓" : point.label;
            node.setAttribute("aria-label", "Испытание " + point.label);
            node.addEventListener("click", function () {
                const targetId = "trial-" + (index + 1);
                const exists = SCREENS.some(function (s) {
                    return s.id === targetId;
                });
                if (isActive && exists) {
                    goToById(targetId);
                } else {
                    node.classList.remove("map-node--shake");
                    void node.offsetWidth;
                    node.classList.add("map-node--shake");
                }
            });
            wrap.appendChild(node);
        });

        panel.appendChild(wrap);

        const coinBar = document.createElement("div");
        coinBar.className = "coin-bar";

        const coinLabel = document.createElement("span");
        coinLabel.className = "coin-bar__label";
        coinLabel.textContent = "Золото за победы:";
        coinBar.appendChild(coinLabel);

        const slots = document.createElement("div");
        slots.className = "coin-slots";
        for (let i = 0; i < 5; i++) {
            slots.appendChild(makeCoin(i < gameState.coins));
        }
        coinBar.appendChild(slots);

        const counter = document.createElement("span");
        counter.className = "coin-bar__count";
        counter.textContent = gameState.coins + " / 5";
        coinBar.appendChild(counter);

        panel.appendChild(coinBar);
        return panel;
    }

    function makeCoin(filled) {
        const svgNS = "http://www.w3.org/2000/svg";
        const coin = document.createElementNS(svgNS, "svg");
        coin.setAttribute("viewBox", "0 0 40 40");
        coin.setAttribute("class", "coin" + (filled ? " coin--filled" : ""));

        const outer = document.createElementNS(svgNS, "circle");
        outer.setAttribute("cx", "20");
        outer.setAttribute("cy", "20");
        outer.setAttribute("r", "17");
        outer.setAttribute("class", "coin__outer");
        coin.appendChild(outer);

        const inner = document.createElementNS(svgNS, "circle");
        inner.setAttribute("cx", "20");
        inner.setAttribute("cy", "20");
        inner.setAttribute("r", "12.5");
        inner.setAttribute("class", "coin__inner");
        coin.appendChild(inner);

        const star = document.createElementNS(svgNS, "polygon");
        star.setAttribute("points", "20,12 22.6,17.2 28.4,18 24.2,22 25.2,27.8 20,25 14.8,27.8 15.8,22 11.6,18 17.4,17.2");
        star.setAttribute("class", "coin__star");
        coin.appendChild(star);

        return coin;
    }

    function makeChoices(screen) {
        if (!screen.choices) {
            return null;
        }
        const choices = document.createElement("div");
        choices.className = "choices pending";
        screen.choices.forEach(function (choice) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "choice-btn";
            btn.textContent = choice.label;
            btn.addEventListener("click", function () {
                followChoice(choice);
            });
            choices.appendChild(btn);
        });
        return choices;
    }

    function followChoice(choice) {
        if (choice.goTo === "next") {
            goNext();
        } else {
            goToById(choice.goTo);
        }
    }

    function renderChoice(content, character, screen) {
        const title = document.createElement("h1");
        content.appendChild(title);

        const choices = document.createElement("div");
        choices.className = "choices pending";

        screen.choices.forEach(function (choice) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "choice-btn";
            btn.textContent = choice.label;
            btn.addEventListener("click", function () {
                followChoice(choice);
            });
            choices.appendChild(btn);
        });
        content.appendChild(choices);

        startTyping(character, [{ el: title, text: screen.title }], function () {
            choices.classList.remove("pending");
            choices.classList.add("revealed");
        });
    }

    function renderImage(content, character, screen) {
        const img = document.createElement("img");
        img.className = "screen-image pending" + (screen.large ? " screen-image--large" : "");
        img.src = screen.image;
        img.alt = screen.title || "картинка";

        const choices = makeChoices(screen);

        function reveal() {
            img.classList.remove("pending");
            img.classList.add("revealed");
            if (choices) {
                choices.classList.remove("pending");
                choices.classList.add("revealed");
            }
        }

        if (screen.title) {
            const title = document.createElement("h1");
            content.appendChild(title);
            content.appendChild(img);
            if (choices) {
                content.appendChild(choices);
            }
            startTyping(character, [{ el: title, text: screen.title }], reveal);
        } else {
            content.appendChild(img);
            if (choices) {
                content.appendChild(choices);
            }
            reveal();
        }
    }

    function makeBossCard(name, image) {
        const card = document.createElement("div");
        card.className = "boss-card";

        const portrait = document.createElement("img");
        portrait.className = "boss-portrait";
        portrait.src = image;
        portrait.alt = name || "Босс";
        card.appendChild(portrait);

        const bossInfo = document.createElement("div");
        bossInfo.className = "boss-info";
        const bossName = document.createElement("div");
        bossName.className = "boss-name";
        bossName.textContent = name || "Босс";
        bossInfo.appendChild(bossName);

        const hp = document.createElement("div");
        hp.className = "boss-hp";
        const hpFill = document.createElement("div");
        hpFill.className = "boss-hp__fill";
        hp.appendChild(hpFill);
        bossInfo.appendChild(hp);
        card.appendChild(bossInfo);

        return { card: card, hpFill: hpFill };
    }

    function renderRunes(content, character, screen) {
        const boss = makeBossCard(screen.bossName, screen.bossImage);
        content.appendChild(boss.card);

        const statusBar = document.createElement("div");
        statusBar.className = "rune-status-bar";
        const status = document.createElement("div");
        status.className = "rune-status";
        status.textContent = "Приготовься...";
        const livesEl = document.createElement("div");
        livesEl.className = "rune-lives";
        livesEl.textContent = "♥ ♥ ♥";
        statusBar.appendChild(status);
        statusBar.appendChild(livesEl);
        content.appendChild(statusBar);

        const runes = [
            { symbol: "♥", name: "Сердце", cls: "rune-btn--heart" },
            { symbol: "★", name: "Звезда", cls: "rune-btn--star" },
            { symbol: "◆", name: "Кристалл", cls: "rune-btn--gem" },
            { symbol: "☾", name: "Луна", cls: "rune-btn--moon" }
        ];

        const grid = document.createElement("div");
        grid.className = "rune-grid";
        const buttons = runes.map(function (rune, index) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "rune-btn " + rune.cls;
            btn.textContent = rune.symbol;
            btn.setAttribute("aria-label", rune.name);
            btn.addEventListener("click", function () {
                handleRuneClick(index);
            });
            grid.appendChild(btn);
            return btn;
        });
        content.appendChild(grid);

        const bubble = document.createElement("div");
        bubble.className = "bubble rune-bubble";
        const text = document.createElement("p");
        text.className = "dialog-text";
        bubble.appendChild(text);
        content.appendChild(bubble);

        const victoryBox = document.createElement("div");
        content.appendChild(victoryBox);

        const lengths = [3, 4, 5];
        let round = 0;
        let lives = 3;
        let sequence = [];
        let inputIndex = 0;
        let accepting = false;

        function flashRune(index, duration) {
            const btn = buttons[index];
            btn.classList.add("rune-btn--lit");
            const id = setTimeout(function () {
                btn.classList.remove("rune-btn--lit");
            }, duration);
            activeTimers.push(id);
        }

        function startRound(currentRound) {
            accepting = false;
            inputIndex = 0;
            sequence = [];
            for (let i = 0; i < lengths[currentRound]; i++) {
                sequence.push(Math.floor(Math.random() * 4));
            }

            status.textContent = "Раунд " + (currentRound + 1) + " из 3 — смотри...";

            const stepDuration = 750 - currentRound * 140;
            let delay = 800;

            sequence.forEach(function (runeIndex) {
                const id = setTimeout(function () {
                    flashRune(runeIndex, stepDuration * 0.6);
                }, delay);
                activeTimers.push(id);
                delay += stepDuration;
            });

            const endId = setTimeout(function () {
                accepting = true;
                status.textContent = "Твой ход! Повтори " + lengths[currentRound] + " рун.";
            }, delay + 100);
            activeTimers.push(endId);
        }

        function handleRuneClick(index) {
            if (!accepting) {
                return;
            }
            flashRune(index, 180);

            if (index === sequence[inputIndex]) {
                inputIndex++;
                if (inputIndex === sequence.length) {
                    accepting = false;
                    round++;
                    boss.hpFill.style.width = Math.round((3 - round) / 3 * 100) + "%";

                    if (round >= 3) {
                        status.textContent = "Кукумбер повержен!";
                        livesEl.textContent = "✓";
                        boss.card.classList.add("boss-card--defeated");
                        const winText = document.createElement("p");
                        winText.className = "dialog-text boss-answer-text rune-win-text";
                        victoryBox.appendChild(winText);
                        startTyping(character, [{ el: winText, text: screen.victoryText }], function () {
                            const rewardBtn = document.createElement("button");
                            rewardBtn.type = "button";
                            rewardBtn.className = "choice-btn boss-reward-btn revealed";
                            rewardBtn.textContent = "Забрать награду!";
                            rewardBtn.addEventListener("click", function () {
                                showReward(screen.trial);
                            });
                            victoryBox.appendChild(rewardBtn);
                        });
                    } else {
                        status.textContent = "Верно! Приготовься к раунду " + (round + 1) + "...";
                        const id = setTimeout(function () {
                            startRound(round);
                        }, 1100);
                        activeTimers.push(id);
                    }
                }
            } else {
                accepting = false;
                lives--;
                livesEl.textContent = lives > 0 ? new Array(lives + 1).join("♥ ") : "";
                grid.classList.remove("rune-grid--error");
                void grid.offsetWidth;
                grid.classList.add("rune-grid--error");

                if (lives <= 0) {
                    lives = 3;
                    livesEl.textContent = "♥ ♥ ♥";
                    status.textContent = "Попытки кончились, но босс даёт ещё один шанс! Смотри...";
                } else {
                    status.textContent = "Мимо! Осталось попыток: " + lives + ". Повторяем...";
                }

                const id = setTimeout(function () {
                    startRound(round);
                }, 1200);
                activeTimers.push(id);
            }
        }

        startTyping(character, [{ el: text, text: screen.text }], function () {
            const playBtn = document.createElement("button");
            playBtn.type = "button";
            playBtn.className = "choice-btn boss-reward-btn revealed";
            playBtn.textContent = "Играть";
            playBtn.addEventListener("click", function () {
                bubble.hidden = true;
                playBtn.remove();
                startRound(0);
            });
            victoryBox.appendChild(playBtn);
        });
    }

    function renderBoss(content, character, screen) {
        const boss = makeBossCard(screen.bossName, screen.bossImage);
        const card = boss.card;
        content.appendChild(card);

        const bubble = document.createElement("div");
        bubble.className = "bubble";
        const question = document.createElement("p");
        question.className = "dialog-text";
        bubble.appendChild(question);
        content.appendChild(bubble);

        const answers = document.createElement("div");
        answers.className = "boss-answers pending";
        content.appendChild(answers);

        const result = document.createElement("div");
        result.className = "boss-result";
        content.appendChild(result);

        let answered = false;

        function revealResult(answerValue, markEl, isCorrect) {
            if (answered) {
                return;
            }
            answered = true;
            if (markEl) {
                markEl.classList.add(isCorrect ? "answer-btn--correct" : "answer-btn--wrong");
            }
            if (!isCorrect) {
                card.classList.add("boss-card--attack");
            }

            function showAfterAnswer() {
                result.appendChild(makeBossMedia(screen));

                const rewardBtn = document.createElement("button");
                rewardBtn.type = "button";
                rewardBtn.className = "choice-btn boss-reward-btn revealed";
                rewardBtn.textContent = "Забрать награду!";
                rewardBtn.addEventListener("click", function () {
                    showReward(screen.trial || 1);
                });
                result.appendChild(rewardBtn);
            }

            if (answerValue) {
                const answerText = document.createElement("p");
                answerText.className = "dialog-text boss-answer-text";
                result.appendChild(answerText);
                startTyping(character, [{ el: answerText, text: answerValue }], showAfterAnswer);
            } else {
                showAfterAnswer();
            }
        }

        if (screen.input) {
            const inputRow = document.createElement("div");
            inputRow.className = "boss-input-row";

            const input = document.createElement("input");
            input.type = "text";
            input.className = "boss-input";
            input.placeholder = "Введи ответ…";
            input.setAttribute("autocomplete", "off");

            const submitBtn = document.createElement("button");
            submitBtn.type = "button";
            submitBtn.className = "choice-btn boss-submit-btn";
            submitBtn.textContent = "Ответить";

            function submitInput() {
                if (answered) {
                    return;
                }
                input.disabled = true;
                submitBtn.disabled = true;
                revealResult(screen.answer, null);
            }

            submitBtn.addEventListener("click", submitInput);
            input.addEventListener("keydown", function (event) {
                if (event.key === "Enter") {
                    event.preventDefault();
                    submitInput();
                }
            });

            inputRow.appendChild(input);
            inputRow.appendChild(submitBtn);
            answers.appendChild(inputRow);
        } else {
            const buttons = screen.choices.map(function (choice) {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "answer-btn";
                btn.textContent = typeof choice === "string" ? choice : choice.label;
                btn.addEventListener("click", function () {
                    if (answered) {
                        return;
                    }
                    buttons.forEach(function (b) {
                        b.disabled = true;
                    });
                    const isCorrect = !!(choice && typeof choice === "object" && choice.correct);
                    const answerValue = (choice && typeof choice === "object" && choice.answer) ? choice.answer : screen.answer;
                    revealResult(answerValue, btn, isCorrect);
                });
                answers.appendChild(btn);
                return btn;
            });
        }

        startTyping(character, [{ el: question, text: screen.text }], function () {
            answers.classList.remove("pending");
            answers.classList.add("revealed");
        });
    }

    function makeBossMedia(screen) {
        if (screen.image) {
            const wrap = document.createElement("div");
            wrap.className = "boss-clip revealed";

            const img = document.createElement("img");
            img.className = "boss-video boss-gif";
            img.src = screen.image;
            img.alt = "Реакция";
            wrap.appendChild(img);
            return wrap;
        }

        if (screen.video) {
            const wrap = document.createElement("div");
            wrap.className = "boss-clip revealed";

            const video = document.createElement("video");
            video.className = "boss-video";
            video.src = screen.video;
            video.controls = true;
            video.playsInline = true;
            video.preload = "metadata";
            wrap.appendChild(video);
            watchVideoAudio(video);

            if (screen.twitchClip) {
                const link = document.createElement("a");
                link.className = "boss-clip-link";
                link.href = "https://clips.twitch.tv/" + encodeURIComponent(screen.twitchClip);
                link.target = "_blank";
                link.rel = "noopener";
                link.textContent = "Источник клипа на Twitch ↗";
                wrap.appendChild(link);
            }

            return wrap;
        }
        return makeTwitchClip(screen.twitchClip);
    }

    function makeTwitchClip(clipId) {
        const wrap = document.createElement("div");
        wrap.className = "boss-clip revealed";

        const clipUrl = "https://clips.twitch.tv/" + encodeURIComponent(clipId);

        if (window.location.protocol === "file:") {
            const notice = document.createElement("div");
            notice.className = "boss-clip-notice";

            const title = document.createElement("p");
            title.className = "boss-clip-notice__title";
            title.textContent = "Twitch не даёт встроить клип при открытии через файл";
            notice.appendChild(title);

            const hint = document.createElement("p");
            hint.className = "boss-clip-notice__hint";
            hint.textContent = "Открой страницу через встроенный сервер IntelliJ (в index.html нажми на значок браузера в правом верхнем углу редактора, адрес http://localhost:63342) — тогда плеер появится прямо здесь. А пока можно посмотреть клип на Twitch:";
            notice.appendChild(hint);

            const button = document.createElement("a");
            button.className = "choice-btn boss-clip-btn";
            button.href = clipUrl;
            button.target = "_blank";
            button.rel = "noopener";
            button.textContent = "Смотреть клип на Twitch ↗";
            notice.appendChild(button);

            wrap.appendChild(notice);
            return wrap;
        }

        const iframe = document.createElement("iframe");
        iframe.src = "https://clips.twitch.tv/embed?clip=" + encodeURIComponent(clipId) + "&parent=" + encodeURIComponent(window.location.hostname);
        iframe.setAttribute("allowfullscreen", "true");
        iframe.setAttribute("scrolling", "no");
        iframe.setAttribute("frameborder", "0");
        wrap.appendChild(iframe);

        const link = document.createElement("a");
        link.className = "boss-clip-link";
        link.href = clipUrl;
        link.target = "_blank";
        link.rel = "noopener";
        link.textContent = "Не загружается плеер? Смотреть клип на Twitch ↗";
        wrap.appendChild(link);

        return wrap;
    }

    function makeOrb() {
        const svgNS = "http://www.w3.org/2000/svg";
        const orb = document.createElementNS(svgNS, "svg");
        orb.setAttribute("viewBox", "0 0 40 40");
        orb.setAttribute("class", "orb");

        const outer = document.createElementNS(svgNS, "circle");
        outer.setAttribute("cx", "20");
        outer.setAttribute("cy", "20");
        outer.setAttribute("r", "16");
        outer.setAttribute("class", "orb__outer");
        orb.appendChild(outer);

        const shine = document.createElementNS(svgNS, "circle");
        shine.setAttribute("cx", "15");
        shine.setAttribute("cy", "14");
        shine.setAttribute("r", "5");
        shine.setAttribute("class", "orb__shine");
        orb.appendChild(shine);

        return orb;
    }

    function renderCatch(content, character, screen) {
        const boss = makeBossCard(screen.bossName, screen.bossImage);
        content.appendChild(boss.card);

        const TOTAL_COINS = 8;
        const TIME_LIMIT = 25;

        let caught = 0;
        let lives = 3;
        let timeLeft = TIME_LIMIT;
        let playing = false;
        let rafId = null;
        let lastTime = 0;
        let spawnTimer = 0;
        let items = [];
        let keys = { left: false, right: false };
        let basketX = 260;

        const statusBar = document.createElement("div");
        statusBar.className = "rune-status-bar";
        const status = document.createElement("div");
        status.className = "rune-status";
        status.textContent = "Поймай " + TOTAL_COINS + " монеток за " + TIME_LIMIT + " сек!";
        const livesEl = document.createElement("div");
        livesEl.className = "rune-lives";
        livesEl.textContent = "♥ ♥ ♥";
        statusBar.appendChild(status);
        statusBar.appendChild(livesEl);
        content.appendChild(statusBar);

        const timeBar = document.createElement("div");
        timeBar.className = "catch-timer";
        const timeFill = document.createElement("div");
        timeFill.className = "catch-timer__fill";
        timeBar.appendChild(timeFill);
        content.appendChild(timeBar);

        const arena = document.createElement("div");
        arena.className = "catch-arena";

        const basket = document.createElement("div");
        basket.className = "catch-basket";
        arena.appendChild(basket);
        content.appendChild(arena);

        const bubble = document.createElement("div");
        bubble.className = "bubble rune-bubble";
        const text = document.createElement("p");
        text.className = "dialog-text";
        bubble.appendChild(text);
        content.appendChild(bubble);

        const actionBox = document.createElement("div");
        content.appendChild(actionBox);

        function updateBasketPosition() {
            const width = arena.clientWidth;
            if (!width) {
                return;
            }
            const half = 34;
            basketX = Math.max(half, Math.min(width - half, basketX));
            basket.style.left = basketX + "px";
        }

        function clearItems() {
            items.forEach(function (item) {
                item.el.remove();
            });
            items = [];
        }

        function spawnItem() {
            const width = arena.clientWidth;
            const isCoin = Math.random() < 0.65;
            const el = isCoin ? makeCoin(true) : makeOrb();
            el.setAttribute("class", (isCoin ? "coin coin--filled" : "orb") + " catch-item");
            const x = 22 + Math.random() * Math.max(10, width - 44);
            const item = {
                el: el,
                x: x,
                y: -40,
                size: 34,
                speed: 115 + Math.random() * 45 + caught * 4,
                type: isCoin ? "coin" : "orb"
            };
            el.style.left = x + "px";
            el.style.top = "-40px";
            arena.appendChild(el);
            items.push(item);
        }

        function endRound(won, message) {
            playing = false;
            captureArrows = false;
            if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
            clearItems();

            if (won) {
                boss.hpFill.style.width = "0%";
                boss.card.classList.add("boss-card--defeated");
                status.textContent = "Вихрь остановлен!";
                livesEl.textContent = "✓";
                const winText = document.createElement("p");
                winText.className = "dialog-text boss-answer-text rune-win-text";
                actionBox.appendChild(winText);
                startTyping(character, [{ el: winText, text: screen.victoryText }], function () {
                    const rewardBtn = document.createElement("button");
                    rewardBtn.type = "button";
                    rewardBtn.className = "choice-btn boss-reward-btn revealed";
                    rewardBtn.textContent = "Забрать награду!";
                    rewardBtn.addEventListener("click", function () {
                        showReward(screen.trial);
                    });
                    actionBox.appendChild(rewardBtn);
                });
            } else {
                status.textContent = message;
                const retryBtn = document.createElement("button");
                retryBtn.type = "button";
                retryBtn.className = "choice-btn boss-reward-btn revealed";
                retryBtn.textContent = "Попробовать ещё раз";
                retryBtn.addEventListener("click", function () {
                    retryBtn.remove();
                    resetGame();
                    startGame();
                });
                actionBox.appendChild(retryBtn);
            }
        }

        function tick(now) {
            if (!playing) {
                return;
            }
            const dt = Math.min(0.05, (now - lastTime) / 1000);
            lastTime = now;

            if (keys.left) basketX -= 320 * dt;
            if (keys.right) basketX += 320 * dt;
            updateBasketPosition();

            timeLeft -= dt;
            if (timeLeft <= 0) {
                timeLeft = 0;
                timeFill.style.width = "0%";
                endRound(false, "Время вышло! Поймано монеток: " + caught + " из " + TOTAL_COINS);
                return;
            }
            timeFill.style.width = (timeLeft / TIME_LIMIT * 100) + "%";

            spawnTimer -= dt * 1000;
            if (spawnTimer <= 0) {
                spawnItem();
                spawnTimer = Math.max(380, 680 - caught * 30);
            }

            const arenaHeight = arena.clientHeight;
            const basketY = arenaHeight - 30;
            for (let i = items.length - 1; i >= 0; i--) {
                const item = items[i];
                item.y += item.speed * dt;
                item.el.style.top = item.y + "px";

                if (item.y + item.size >= basketY - 6 && item.y < basketY + 20) {
                    if (Math.abs(item.x - basketX) < 36) {
                        if (item.type === "coin") {
                            caught++;
                            boss.hpFill.style.width = Math.round((TOTAL_COINS - caught) / TOTAL_COINS * 100) + "%";
                            status.textContent = "Монеток: " + caught + " / " + TOTAL_COINS;
                        } else {
                            lives--;
                            arena.classList.remove("rune-grid--error");
                            void arena.offsetWidth;
                            arena.classList.add("rune-grid--error");
                            livesEl.textContent = lives > 0 ? new Array(lives + 1).join("♥ ") : "";
                        }
                        item.el.remove();
                        items.splice(i, 1);

                        if (caught >= TOTAL_COINS) {
                            endRound(true);
                            return;
                        }
                        if (lives <= 0) {
                            endRound(false, "Тёмные сферы помешали! Поймано монеток: " + caught + " из " + TOTAL_COINS);
                            return;
                        }
                        continue;
                    }
                }

                if (item.y > arenaHeight + 10) {
                    item.el.remove();
                    items.splice(i, 1);
                }
            }

            rafId = requestAnimationFrame(tick);
        }

        function startGame() {
            actionBox.innerHTML = "";
            playing = true;
            captureArrows = true;
            updateBasketPosition();
            lastTime = performance.now();
            spawnTimer = 400;
            rafId = requestAnimationFrame(tick);
        }

        function resetGame() {
            clearItems();
            caught = 0;
            lives = 3;
            timeLeft = TIME_LIMIT;
            basketX = (arena.clientWidth / 2) || 260;
            boss.hpFill.style.width = "100%";
            livesEl.textContent = "♥ ♥ ♥";
            timeFill.style.width = "100%";
            status.textContent = "Поймай " + TOTAL_COINS + " монеток за " + TIME_LIMIT + " сек!";
            updateBasketPosition();
        }

        function onPointerMove(event) {
            const rect = arena.getBoundingClientRect();
            basketX = event.clientX - rect.left;
            updateBasketPosition();
        }

        function onKeyDown(event) {
            if (event.key === "ArrowLeft") keys.left = true;
            if (event.key === "ArrowRight") keys.right = true;
        }

        function onKeyUp(event) {
            if (event.key === "ArrowLeft") keys.left = false;
            if (event.key === "ArrowRight") keys.right = false;
        }

        arena.addEventListener("pointermove", onPointerMove);
        arena.addEventListener("pointerdown", onPointerMove);
        document.addEventListener("keydown", onKeyDown);
        document.addEventListener("keyup", onKeyUp);

        cleanupFns.push(function () {
            playing = false;
            if (rafId) cancelAnimationFrame(rafId);
            arena.removeEventListener("pointermove", onPointerMove);
            arena.removeEventListener("pointerdown", onPointerMove);
            document.removeEventListener("keydown", onKeyDown);
            document.removeEventListener("keyup", onKeyUp);
        });

        startTyping(character, [{ el: text, text: screen.text }], function () {
            const playBtn = document.createElement("button");
            playBtn.type = "button";
            playBtn.className = "choice-btn boss-reward-btn revealed";
            playBtn.textContent = "Играть";
            playBtn.addEventListener("click", function () {
                bubble.hidden = true;
                playBtn.remove();
                resetGame();
                startGame();
            });
            actionBox.appendChild(playBtn);
        });
    }

    function renderIntro(content, screen) {
        const intro = document.createElement("div");
        intro.className = "intro";

        const decor = document.createElement("div");
        decor.className = "intro__decor";

        for (let i = 0; i < 10; i++) {
            const heart = document.createElement("span");
            heart.textContent = "♥";
            heart.style.left = Math.random() * 100 + "%";
            heart.style.fontSize = 12 + Math.random() * 18 + "px";
            heart.style.animationDelay = Math.random() * 6 + "s";
            heart.style.animationDuration = 5 + Math.random() * 5 + "s";
            decor.appendChild(heart);
        }

        const balloon1 = document.createElement("div");
        balloon1.className = "balloon balloon--1";
        decor.appendChild(balloon1);

        const balloon2 = document.createElement("div");
        balloon2.className = "balloon balloon--2";
        decor.appendChild(balloon2);

        intro.appendChild(decor);

        const title = document.createElement("h1");
        title.className = "intro__title";
        title.textContent = screen.title;
        intro.appendChild(title);

        const subtitle = document.createElement("p");
        subtitle.className = "intro__subtitle";
        subtitle.textContent = screen.text;
        intro.appendChild(subtitle);

        const progress = document.createElement("div");
        progress.className = "progress";
        const fill = document.createElement("div");
        fill.className = "progress__fill";
        progress.appendChild(fill);
        intro.appendChild(progress);

        const percent = document.createElement("div");
        percent.className = "intro__percent";
        percent.textContent = "0%";
        intro.appendChild(percent);

        const hint = document.createElement("p");
        hint.className = "intro__hint";
        hint.textContent = "Нажми в любом месте, чтобы пропустить";
        intro.appendChild(hint);

        content.appendChild(intro);

        const duration = 3500;
        const start = Date.now();

        const timer = setInterval(function () {
            const value = Math.min(100, Math.round((Date.now() - start) / duration * 100));
            fill.style.width = value + "%";
            percent.textContent = value + "%";

            if (value >= 100) {
                clearActiveTimers();
                subtitle.textContent = "Готово!";
                percent.textContent = "♥";
                const timeout = setTimeout(function () {
                    goTo(1);
                }, 800);
                activeTimers.push(timeout);
            }
        }, 50);
        activeTimers.push(timer);

        intro.addEventListener("click", function () {
            goTo(1);
        });
    }

    const SPEAKER_ON_SVG = '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z"/></svg>';
    const SPEAKER_OFF_SVG = '<svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9H3zm13.6 3l2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4-2.7-2.7z"/></svg>';
    const PAUSE_SVG = '<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';
    const PLAY_SVG = '<svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>';

    function currentTrackVolume() {
        return musicMuted ? 0 : musicVolume;
    }

    function syncBackgroundMusic() {
        if (!bgAudio) {
            return;
        }
        bgAudio.volume = currentTrackVolume();
        const blocked = sessionFinished || musicPaused || !bgUnlocked || !!bossMusic || playingVideos.size > 0 || activeSounds.size > 0;
        if (blocked) {
            if (!bgAudio.paused) {
                bgAudio.pause();
            }
            return;
        }
        if (bgAudio.paused) {
            const playPromise = bgAudio.play();
            if (playPromise) {
                playPromise.catch(function () {});
            }
        }
    }

    function syncMusicVolumes() {
        if (bgAudio) {
            bgAudio.volume = currentTrackVolume();
        }
        if (bossMusic) {
            bossMusic.volume = currentTrackVolume();
            if (musicPaused || sessionFinished) {
                if (!bossMusic.paused) {
                    bossMusic.pause();
                }
            } else if (bossMusic.paused) {
                const playPromise = bossMusic.play();
                if (playPromise) {
                    playPromise.catch(function () {});
                }
            }
        }
        activeSounds.forEach(function (audio) {
            audio.volume = currentTrackVolume();
        });
        syncBackgroundMusic();
    }

    function unlockBackgroundMusic() {
        if (bgUnlocked) {
            return;
        }
        bgUnlocked = true;
        document.removeEventListener("pointerdown", unlockBackgroundMusic);
        document.removeEventListener("keydown", unlockBackgroundMusic);
        syncBackgroundMusic();
    }

    function initBackgroundMusic() {
        if (!BG_PLAYLIST.length) {
            return;
        }
        bgAudio = new Audio(BG_PLAYLIST[bgTrackIndex]);
        bgAudio.preload = "auto";
        bgAudio.volume = currentTrackVolume();
        bgAudio.addEventListener("ended", function () {
            bgTrackIndex = (bgTrackIndex + 1) % BG_PLAYLIST.length;
            bgAudio.src = BG_PLAYLIST[bgTrackIndex];
            syncBackgroundMusic();
        });

        document.addEventListener("pointerdown", unlockBackgroundMusic);
        document.addEventListener("keydown", unlockBackgroundMusic);

        const playPromise = bgAudio.play();
        if (playPromise) {
            playPromise.then(function () {
                bgUnlocked = true;
                document.removeEventListener("pointerdown", unlockBackgroundMusic);
                document.removeEventListener("keydown", unlockBackgroundMusic);
                syncBackgroundMusic();
            }).catch(function () {});
        }
    }

    function watchVideoAudio(video) {
        function onPlay() {
            playingVideos.add(video);
            syncBackgroundMusic();
        }

        function onStop() {
            playingVideos.delete(video);
            syncBackgroundMusic();
        }

        video.addEventListener("play", onPlay);
        video.addEventListener("pause", onStop);
        video.addEventListener("ended", onStop);

        cleanupFns.push(function () {
            video.removeEventListener("play", onPlay);
            video.removeEventListener("pause", onStop);
            video.removeEventListener("ended", onStop);
            playingVideos.delete(video);
            video.pause();
            syncBackgroundMusic();
        });
    }

    function playSound(src) {
        const audio = new Audio(src);
        audio.volume = currentTrackVolume();
        activeSounds.add(audio);
        syncBackgroundMusic();

        function onDone() {
            activeSounds.delete(audio);
            syncBackgroundMusic();
        }

        audio.addEventListener("ended", onDone);
        audio.addEventListener("pause", onDone);

        const playPromise = audio.play();
        if (playPromise) {
            playPromise.catch(function () {
                onDone();
            });
        }

        cleanupFns.push(function () {
            audio.removeEventListener("ended", onDone);
            audio.removeEventListener("pause", onDone);
            activeSounds.delete(audio);
            audio.pause();
            audio.currentTime = 0;
        });
    }

    function playMusic(src) {
        const audio = new Audio(src);
        audio.loop = true;
        audio.volume = currentTrackVolume();
        bossMusic = audio;
        syncBackgroundMusic();

        if (!musicPaused && !sessionFinished) {
            const playPromise = audio.play();
            if (playPromise) {
                playPromise.catch(function () {});
            }
        }

        cleanupFns.push(function () {
            audio.pause();
            audio.currentTime = 0;
            if (bossMusic === audio) {
                bossMusic = null;
            }
            syncBackgroundMusic();
        });
    }

    function initVolumeControl() {
        const wrapper = document.createElement("div");
        wrapper.className = "music-controls";

        const pauseBtn = document.createElement("button");
        pauseBtn.type = "button";
        pauseBtn.className = "music-pause-btn";

        const box = document.createElement("div");
        box.className = "volume-control";

        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "volume-toggle";
        toggle.setAttribute("aria-label", "Включить или выключить звук");

        const slider = document.createElement("input");
        slider.type = "range";
        slider.min = "0";
        slider.max = "100";
        slider.value = String(Math.round(musicVolume * 100));
        slider.className = "volume-slider";
        slider.setAttribute("aria-label", "Громкость музыки");

        function updateIcon() {
            toggle.innerHTML = (musicMuted || musicVolume === 0) ? SPEAKER_OFF_SVG : SPEAKER_ON_SVG;
        }

        function updatePauseBtn() {
            pauseBtn.innerHTML = (musicPaused ? PLAY_SVG + "<span>Включить</span>" : PAUSE_SVG + "<span>Пауза</span>");
            pauseBtn.setAttribute("aria-label", musicPaused ? "Включить музыку" : "Пауза музыки");
        }

        pauseBtn.addEventListener("click", function () {
            musicPaused = !musicPaused;
            syncMusicVolumes();
            updatePauseBtn();
        });

        toggle.addEventListener("click", function () {
            musicMuted = !musicMuted;
            syncMusicVolumes();
            updateIcon();
        });

        slider.addEventListener("input", function () {
            musicVolume = Number(slider.value) / 100;
            musicMuted = musicVolume === 0;
            syncMusicVolumes();
            updateIcon();
        });

        box.appendChild(toggle);
        box.appendChild(slider);
        wrapper.appendChild(pauseBtn);
        wrapper.appendChild(box);
        document.body.appendChild(wrapper);
        updateIcon();
        updatePauseBtn();
    }

    function render() {
        clearActiveTimers();
        app.innerHTML = "";
        dots.innerHTML = "";

        const screen = SCREENS[current];

        const section = document.createElement("section");
        section.className = "screen screen--active";

        const stage = document.createElement("div");
        stage.className = "stage";

        const character = makeCharacter();

        const content = document.createElement("div");
        content.className = "content";

        stage.appendChild(character);
        stage.appendChild(content);
        section.appendChild(stage);

        if (screen.type === "intro") {
            renderIntro(content, screen);
        } else if (screen.type === "choice") {
            renderChoice(content, character, screen);
        } else if (screen.type === "image") {
            renderImage(content, character, screen);
        } else if (screen.type === "boss") {
            renderBoss(content, character, screen);
        } else if (screen.type === "runes") {
            renderRunes(content, character, screen);
        } else if (screen.type === "catch") {
            renderCatch(content, character, screen);
        } else {
            renderStandard(content, character, screen);
        }

        app.appendChild(section);

        if (screen.music) {
            playMusic(screen.music);
        }

        if (screen.sound) {
            playSound(screen.sound);
        }

        syncBackgroundMusic();

        SCREENS.forEach(function (s, index) {
            if (s.hidden) {
                return;
            }
            const dot = document.createElement("button");
            dot.type = "button";
            dot.className = "dot" + (index === current ? " dot--active" : "");
            dot.setAttribute("aria-label", "Экран " + (index + 1));
            dot.addEventListener("click", function () {
                goTo(index);
            });
            dots.appendChild(dot);
        });

        prevBtn.disabled = current === 0;
        nextBtn.textContent = current === SCREENS.length - 1 ? "Сначала" : "Далее";

        const isFinish = !!screen.finish;
        nextBtn.hidden = isFinish;
        finishBtn.hidden = !isFinish;
    }

    function goTo(index) {
        current = Math.max(0, Math.min(index, SCREENS.length - 1));
        render();
    }

    function goToById(id) {
        const index = SCREENS.findIndex(function (s) {
            return s.id === id;
        });
        if (index !== -1) {
            goTo(index);
        }
    }

    function step(from, direction) {
        let index = from;
        while (index + direction >= 0 && index + direction < SCREENS.length) {
            index += direction;
            if (!SCREENS[index].hidden) {
                break;
            }
        }
        return index;
    }

    function goNext() {
        const next = step(current, 1);
        if (next === current) {
            goTo(0);
        } else {
            goTo(next);
        }
    }

    function goPrev() {
        goTo(step(current, -1));
    }

    function showReward(trialNum) {
        if (trialNum > gameState.cleared) {
            gameState.cleared = trialNum;
            gameState.coins = trialNum;
        }

        const overlay = document.createElement("div");
        overlay.className = "overlay reward-overlay";

        const decor = document.createElement("div");
        decor.className = "intro__decor";
        for (let i = 0; i < 12; i++) {
            const heart = document.createElement("span");
            heart.textContent = "♥";
            heart.style.left = Math.random() * 100 + "%";
            heart.style.fontSize = 12 + Math.random() * 18 + "px";
            heart.style.animationDelay = Math.random() * 6 + "s";
            heart.style.animationDuration = 5 + Math.random() * 5 + "s";
            decor.appendChild(heart);
        }
        overlay.appendChild(decor);

        const coin = makeCoin(true);
        coin.setAttribute("class", "coin coin--filled reward-coin");
        overlay.appendChild(coin);

        const title = document.createElement("p");
        title.className = "overlay__text";
        title.textContent = "Испытание пройдено!";
        overlay.appendChild(title);

        const sub = document.createElement("p");
        sub.className = "reward-sub";
        sub.textContent = "+1 золотая монетка (" + gameState.coins + " / 5)";
        overlay.appendChild(sub);

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice-btn";
        btn.textContent = "К карте →";
        btn.addEventListener("click", function () {
            overlay.remove();
            goToById("trials-intro");
        });
        overlay.appendChild(btn);

        document.body.appendChild(overlay);
    }

    function finish() {
        sessionFinished = true;
        if (bossMusic) {
            bossMusic.pause();
        }
        syncBackgroundMusic();
        window.close();

        const overlay = document.createElement("div");
        overlay.className = "overlay";

        const decor = document.createElement("div");
        decor.className = "intro__decor";
        for (let i = 0; i < 12; i++) {
            const heart = document.createElement("span");
            heart.textContent = "♥";
            heart.style.left = Math.random() * 100 + "%";
            heart.style.fontSize = 12 + Math.random() * 18 + "px";
            heart.style.animationDelay = Math.random() * 6 + "s";
            heart.style.animationDuration = 5 + Math.random() * 5 + "s";
            decor.appendChild(heart);
        }
        overlay.appendChild(decor);

        const text = document.createElement("p");
        text.className = "overlay__text";
        text.textContent = "Всё, пока!";
        overlay.appendChild(text);

        const hint = document.createElement("p");
        hint.className = "overlay__hint";
        hint.textContent = "Если вкладка не закрылась сама — закрой её вручную.";
        overlay.appendChild(hint);

        document.body.appendChild(overlay);
    }

    prevBtn.addEventListener("click", goPrev);
    nextBtn.addEventListener("click", goNext);
    finishBtn.addEventListener("click", finish);

    document.addEventListener("keydown", function (event) {
        const tag = event.target && event.target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") {
            return;
        }
        if (captureArrows && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
            return;
        }
        if (event.key === "ArrowRight") {
            goNext();
        } else if (event.key === "ArrowLeft") {
            goPrev();
        }
    });

    initVolumeControl();
    initBackgroundMusic();
    render();
})();
