const SCREENS = [
    {
        id: "intro",
        type: "intro",
        title: "С днём рождения!",
        text: "Загружаю поздравление…"
    },
    {
        id: "greeting",
        type: "choice",
        title: "Привет Тома, ты же Тома, верно?",
        choices: [
            { label: "Да", goTo: "birthday-check" },
            { label: "Нет", goTo: "not-toma" }
        ]
    },
    {
        id: "not-toma",
        type: "choice",
        hidden: true,
        title: "Ты пиздишь, пацаны не пиздят!",
        choices: [
            { label: "Ладно, я Тома", goTo: "birthday-check" },
            { label: "Да не Тома я!", goTo: "ok-fine" }
        ]
    },
    {
        id: "ok-fine",
        type: "image",
        hidden: true,
        finish: true,
        title: "Ну ладно",
        image: "assets/images/ok-smile.png"
    },
    {
        id: "birthday-check",
        type: "choice",
        title: "Очень рад знакомству, Тома, мне передали, что сегодня у тебя день рождения! Или наврали?",
        choices: [
            { label: "Наврали", goTo: "yobana" },
            { label: "Да, у меня сегодня День Рождения!", goTo: "quest-intro" }
        ]
    },
    {
        id: "yobana",
        type: "image",
        hidden: true,
        finish: true,
        title: "Ну йобана",
        image: "assets/images/yobana.jpg"
    },
    {
        id: "quest-intro",
        dialog: true,
        title: "Отлично!",
        text: "Я очень рад, что мне выпала честь поздравить тебя! Как раз недавно я подслушал у одного егеря, что где-то здесь припрятаны целые горы сокровищ! Пройти весь путь достоин только избранный — ты готова пройти испытания?",
        choices: [
            { label: "А что за испытания?", goTo: "next" }
        ]
    },
    {
        id: "trials-intro",
        dialog: true,
        map: true,
        text: "Тебе предстоит большой путь из пяти испытаний, пять противников, за победу над каждым ты получишь по монетке! Начнем?",
        victoryTexts: [
            "",
            "Первая монетка уже у тебя! Впереди ещё четыре испытания — точка 2 на карте открыта.",
            "Две монетки из пяти уже твои! Кукумбер повержен. Осталось три испытания — точка 3 на карте открыта.",
            "Три монетки уже у тебя! Мастер Моменталок повержен. Осталось два испытания — точка 4 открыта.",
            "Четыре монетки из пяти уже у тебя! Ябучая ящерица повержена. Осталось последнее испытание — точка 5 открыта!",
            "Пять монет из пяти! Все противники повержены, Тома, ты прошла весь путь. Загляни в сокровища — они твои!"
        ],
        choices: [
            { label: "Начнем!", goTo: "next" }
        ]
    },
    {
        id: "trial-1",
        type: "boss",
        trial: 1,
        bossName: "Босс 1: Дулик в твоей команде",
        bossImage: "assets/images/boss-4.png",
        text: "Какой ужин идеальный?",
        choices: [
            {
                label: "Хинкали с вином",
                answer: "У тебя прекрасный вкус, но все же вот полный гайд на лучшее меню"
            },
            {
                label: "Бутерброд с вонючими носками",
                correct: true,
                answer: "У вас хороший вкус, вот наглядное пособие"
            }
        ],
        video: "assets/video/trial-4.mp4"
    },
    {
        id: "trial-2",
        type: "boss",
        trial: 2,
        bossName: "Босс 2: Кукумбер",
        bossImage: "assets/images/boss-2.png",
        text: "Продолжи фразу — с нами лучше не балуй, лишь бы цел остался ...?",
        choices: [
            { label: "Хуй" },
            { label: "…лишь бы цел остался и всегда улыбался.", answer: "Ну вообще в рифму было все же \"Хуй\", но при даме выражаться не положено." }
        ],
        answer: "Неправильно, при даме выражаться не положено.",
        video: "assets/video/trial-2.mp4"
    },
    {
        id: "trial-3",
        type: "boss",
        trial: 3,
        bossName: "Босс 3: Мастер Моменталок",
        bossImage: "assets/images/boss-1.jpg",
        text: "Как правильно кидать моменталку в Apex Legends?",
        choices: [
            "Встать на месте, задрать экран к верху, кинуть гранату.",
            "Встать на месте, задрать экран к верху, кинуть гранату в прыжке."
        ],
        answer: "Неправильно, правильно кидать вот так:",
        video: "assets/video/trial-1.mp4",
        twitchClip: "RockyHelplessPeanutHassanChop-RjhKqTfhB2TMP-MO"
    },
    {
        id: "trial-4",
        type: "boss",
        trial: 4,
        bossName: "Босс 4: Ябучая ящерица",
        bossImage: "assets/images/boss-3.png",
        input: true,
        text: "Из какого отверстия вылетает сперма у саммона Гекко?",
        answer: "Я чесно хрен знает, но вы посмотрите, как эта дура зеленая флексит",
        video: "assets/video/trial-3.mp4"
    },
    {
        id: "trial-5",
        type: "boss",
        trial: 5,
        bossName: "Босс 5: Гений лайнапов",
        bossImage: "assets/images/boss-5.png",
        music: "assets/audio/the-rebel-path.mp3",
        text: "Финальный вопрос. Не против если я спрошу? Что, на твой взгляд, лучше: быть никем и спокойно дожить до старости? Или вписать свое имя в историю и отдать богу душу еще до тридцати?",
        choices: [
            { label: "Дожить до старости никем", correct: true },
            { label: "Вписать свое имя в историю", correct: true }
        ],
        image: "assets/images/trial-5-result.gif"
    },
    {
        id: "final",
        type: "image",
        large: true,
        title: "Вы получаете кота в мешке и двадцать тысяч золотых!",
        image: "assets/images/treasure.jpg",
        sound: "assets/audio/victory.mp3",
        choices: [
            { label: "Забрать", goTo: "next" }
        ]
    },
    {
        id: "wishes",
        dialog: true,
        text: "Наше небольшое путешествие подходит к концу, поэтому пришло время пожеланий.\n\nДорогая Тома!\n\nВ этот день я желаю тебе, чтобы твой смех всегда был таким же звонким и искренним. Чтобы в любом диалоге всегда находились нужные слова. Чтобы все гранаты были идеальными моменталками. Чтобы ты всегда была в хорошем настроении и флексила как Гекко. Ну и конечно же чтобы ты всегда делала правильный выбор в любой жизненной ситуации.\n\nМы все тебя очень любим и желаем, чтобы ты цвела дальше как прекрасный цветок.\n\nС днем рождения!",
        videoTitle: "На этом все! Спасибо что уделила время",
        video: "assets/video/wishes.mp4",
        videoVolume: 0.5
    }
];
