/* Mini games. Each game is a function that builds its own controls inside the
   dialog and returns a cleanup function that stops timers and key handlers. */
(function () {
    'use strict';

    const dialog = document.getElementById('game-dialog');
    const titleEl = document.getElementById('game-title');
    const statusEl = document.getElementById('game-status');
    const bodyEl = document.getElementById('game-body');
    const closeBtn = document.getElementById('game-close');
    if (!dialog || !bodyEl) return;

    const store = window.VibgyorStore || { get() { return null; }, set() {} };
    const bestKey = name => 'vibgyor-best-' + name;
    const getBest = name => { const v = Number(store.get(bestKey(name))); return Number.isFinite(v) && v > 0 ? v : 0; };
    const setBest = (name, v) => store.set(bestKey(name), String(v));

    const shuffle = list => {
        const a = list.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    };
    const setStatus = text => { statusEl.textContent = text; };
    const restartButton = (api, label) => h('button', { class: 'btn', type: 'button', onclick: api.restart }, label || 'Restart');

    /* ---------- Snake ---------- */
    function mountSnake(root, api) {
        const N = 14;
        const board = h('div', { class: 'snake-board', role: 'img', 'aria-label': 'Snake board' });
        board.style.setProperty('--n', N);
        const cells = [];
        for (let i = 0; i < N * N; i++) { const c = h('div', { class: 'snake-cell' }); board.append(c); cells.push(c); }

        const dirs = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
        const arrow = (name, label, glyph) => h('button', { class: 'btn btn-sq', type: 'button', 'data-dir': name, 'aria-label': label, onclick: () => turn(dirs[name]) }, glyph);
        const dpad = h('div', { class: 'dpad' }, arrow('up', 'Move up', '↑'), arrow('left', 'Move left', '←'), arrow('down', 'Move down', '↓'), arrow('right', 'Move right', '→'));
        root.append(board, dpad, h('div', { class: 'game-tools' }, restartButton(api)));

        let snake, dir, queued, food, score, started, over, timer;

        function placeFood() {
            const free = [];
            for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
                if (!snake.some(p => p.x === x && p.y === y)) free.push({ x, y });
            }
            food = free[Math.floor(Math.random() * free.length)];
        }
        function draw() {
            const body = new Set(snake.map(p => p.y * N + p.x));
            const head = snake[0].y * N + snake[0].x;
            const f = food.y * N + food.x;
            cells.forEach((c, i) => {
                c.classList.toggle('snake', body.has(i) && i !== head);
                c.classList.toggle('head', i === head);
                c.classList.toggle('food', i === f);
            });
        }
        function turn(d) {
            if (over) return;
            if (dir.x + d.x === 0 && dir.y + d.y === 0) return;
            queued = d;
            if (!started) { started = true; setStatus('Score: 0 · Best: ' + getBest('snake')); timer = setTimeout(tick, 200); }
        }
        function tick() {
            dir = queued;
            const head = { x: (snake[0].x + dir.x + N) % N, y: (snake[0].y + dir.y + N) % N };
            const eating = head.x === food.x && head.y === food.y;
            const body = eating ? snake : snake.slice(0, -1);
            if (body.some(p => p.x === head.x && p.y === head.y)) {
                over = true;
                const best = Math.max(score, getBest('snake'));
                if (score > getBest('snake')) setBest('snake', score);
                setStatus('Game over · Score: ' + score + ' · Best: ' + best);
                return;
            }
            snake.unshift(head);
            if (eating) {
                score += 10;
                setStatus('Score: ' + score + ' · Best: ' + Math.max(score, getBest('snake')));
                placeFood();
            } else snake.pop();
            draw();
            timer = setTimeout(tick, Math.max(100, 200 - (score / 10) * 6));
        }
        function reset() {
            clearTimeout(timer);
            snake = [{ x: 6, y: 7 }, { x: 5, y: 7 }, { x: 4, y: 7 }];
            dir = dirs.right; queued = dir; score = 0; started = false; over = false;
            placeFood(); draw();
            setStatus('Press an arrow key or a direction button to start. Best: ' + getBest('snake'));
        }

        const keyMap = { arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right' };
        const onKey = e => {
            const name = keyMap[e.key.toLowerCase()];
            if (!name) return;
            e.preventDefault();
            turn(dirs[name]);
        };
        let tx = 0, ty = 0;
        const onTouchStart = e => { tx = e.changedTouches[0].clientX; ty = e.changedTouches[0].clientY; };
        const onTouchEnd = e => {
            const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
            turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? dirs.right : dirs.left) : (dy > 0 ? dirs.down : dirs.up));
        };
        document.addEventListener('keydown', onKey);
        board.addEventListener('touchstart', onTouchStart, { passive: true });
        board.addEventListener('touchend', onTouchEnd, { passive: true });
        reset();
        return () => { clearTimeout(timer); document.removeEventListener('keydown', onKey); };
    }

    /* ---------- Dragon Jump ---------- */
    function mountDragon(root, api) {
        const GRAVITY = 1800, JUMP = 640, GROUND = 24, DX = 40, DW = 44, DH = 40;
        const dragon = h('span', { class: 'dragon-sprite', 'aria-hidden': 'true' }, '🐉');
        const arena = h('div', { class: 'dragon-arena', tabindex: '0', role: 'button', 'aria-label': 'Game area. Press space or the up arrow, or tap, to jump.' }, h('div', { class: 'dragon-ground' }), dragon);
        const jumpBtn = h('button', { class: 'btn btn-primary', type: 'button', onclick: () => jump() }, 'Jump');
        root.append(arena, h('div', { class: 'game-tools' }, jumpBtn, restartButton(api)));

        let y, vy, speed, score, started, over, raf, last, obstacles, gap;

        obstacles = [];
        y = 0; vy = 0; speed = 260; score = 0; started = false; over = false; gap = 360;
        dragon.style.transform = 'translateY(0)';
        setStatus('Press Jump, space, or tap the game area to start. Best: ' + getBest('dragon'));

        function spawn(width) {
            const w = 24 + Math.floor(Math.random() * 10);
            const hgt = 28 + Math.floor(Math.random() * 18);
            const el = h('div', { class: 'cactus', 'aria-hidden': 'true' });
            el.style.width = w + 'px'; el.style.height = hgt + 'px';
            arena.append(el);
            obstacles.push({ el, x: width + 10, w, h: hgt, passed: false });
            gap = 280 + Math.random() * 180 + speed * 0.25;
        }
        function frame(now) {
            const dt = last === null ? 0 : Math.max(0, Math.min(0.04, (now - last) / 1000));
            last = now;
            const width = arena.clientWidth;

            vy -= GRAVITY * dt;
            y += vy * dt;
            if (y <= 0 && vy <= 0) { y = 0; vy = 0; }

            const lastObs = obstacles[obstacles.length - 1];
            if (!lastObs || lastObs.x < width - gap) spawn(width);

            for (const o of obstacles) {
                o.x -= speed * dt;
                o.el.style.transform = 'translateX(' + o.x + 'px)';
                if (!o.passed && o.x + o.w < DX) {
                    o.passed = true; score++; speed = Math.min(520, speed + 8);
                    setStatus('Score: ' + score + ' · Best: ' + Math.max(score, getBest('dragon')));
                }
                const hit = DX + DW - 10 > o.x && DX + 8 < o.x + o.w && y + 4 < o.h;
                if (hit) { finish(); return; }
            }
            while (obstacles.length && obstacles[0].x + obstacles[0].w < -10) obstacles.shift().el.remove();
            dragon.style.transform = 'translateY(' + (-y) + 'px)';
            raf = requestAnimationFrame(frame);
        }
        function finish() {
            over = true;
            if (score > getBest('dragon')) setBest('dragon', score);
            setStatus('Game over · Score: ' + score + ' · Best: ' + Math.max(score, getBest('dragon')));
        }
        function jump() {
            if (over) return;
            if (!started) { started = true; last = null; raf = requestAnimationFrame(frame); setStatus('Score: 0 · Best: ' + getBest('dragon')); }
            if (y === 0) vy = JUMP;
        }

        const onKey = e => {
            if (e.code === 'Space' || e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
                if (e.target.closest && e.target.closest('button')) return;
                e.preventEvent();
                jump();
            }
        };
        const onPointer = e => { e.preventDefault(); jump(); };
        document.addEventListener('keydown', onKey);
        arena.addEventListener('pointerdown', onPointer);
        arena.focus({ preventScroll: true });
        return () => { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); };
    }

    /* ---------- Gobang ---------- */
    function mountGobang(root, api) {
        const N = 15;
        const board = h('div', { class: 'gobang-board' });
        const cells = [];
        const marks = Array(N * N).fill(0);
        const history = [];
        let turn = 1, over = false;

        const label = i => 'Row ' + (Math.floor(i / N) + 1) + ', column ' + ((i % N) + 1);
        for (let i = 0; i < N * N; i++) {
            const cell = h('button', { class: 'gb-cell', type: 'button', 'aria-label': label(i) + ', empty', onclick: () => place(i) });
            cells.push(cell); board.append(cell);
        }
        const undoBtn = h('button', { class: 'btn', type: 'button', onclick: undo }, 'Undo');
        root.append(board, h('div', { class: 'game-tools' }, undoBtn, restartButton(api)));

        const name = p => (p === 1 ? 'Black' : 'White');
        function paint(i) {
            const cell = cells[i];
            cell.replaceChildren();
            cell.classList.remove('taken', 'last', 'win');
            if (marks[i]) {
                cell.classList.add('taken');
                cell.append(h('span', { class: 'stone ' + (marks[i] === 1 ? 'black' : 'white') }));
                cell.setAttribute('aria-label', label(i) + ', ' + name(marks[i]));
            } else cell.setAttribute('aria-label', label(i) + ', empty');
        }
        function winningLine(i) {
            const r = Math.floor(i / N), c = i % N, p = marks[i];
            for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
                const line = [i];
                for (const sign of [-1, 1]) {
                    let y = r + dr * sign, x = c + dc * sign;
                    while (y >= 0 && y < N && x >= 0 && x < N && marks[y * N + x] === p) { line.push(y * N + x); y += dr * sign; x += dc * sign; }
                }
                if (line.length >= 5) return line;
            }
            return null;
        }
        function place(i) {
            if (over || marks[i]) return;
            marks[i] = turn; history.push(i);
            cells.forEach(c => c.classList.remove('last'));
            paint(i); cells[i].classList.add('last');
            const line = winningLine(i);
            if (line) { over = true; line.forEach(n => cells[n].classList.add('win')); setStatus(name(turn) + ' wins.'); }
            else if (history.length === N * N) { over = true; setStatus('Draw.'); }
            else { turn = turn === 1 ? 2 : 1; setStatus(name(turn) + "'s turn"); }
            undoBtn.disabled = history.length === 0;
        }
        function undo() {
            if (!history.length) return;
            const i = history.pop();
            cells.forEach(c => c.classList.remove('win', 'last'));
            marks[i] = 0; paint(i);
            turn = over ? turn : (turn === 1 ? 2 : 1);
            over = false;
            if (history.length) cells[history[history.length - 1]].classList.add('last');
            setStatus(name(turn) + "'s turn");
            undoBtn.disabled = history.length === 0;
        }
        undoBtn.disabled = true;
        setStatus("Black's turn. Connect five stones in a row.");
        return () => {};
    }

    /* ---------- Tic-Tac-Toe ---------- */
    const tally = { X: 0, O: 0, draw: 0 };
    function mountTicTacToe(root) {
        const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
        const board = h('div', { class: 'ttt-board' });
        const score = h('p', { class: 'game-msg' });
        let marks, turn, over;
        const cells = [];
        for (let i = 0; i < 9; i++) {
            const c = h('button', { class: 'ttt-cell', type: 'button', 'aria-label': 'Square ' + (i + 1) + ', empty', onclick: () => play(i) });
            cells.push(c); board.append(c);
        }
        root.append(board, score, h('div', { class: 'game-tools' }, h('button', { class: 'btn', type: 'button', onclick: reset }, 'New round')));

        const showScore = () => { score.textContent = 'X: ' + tally.X + '  ·  O: ' + tally.O + '  ·  Draws: ' + tally.draw; };
        function play(i) {
            if (over || marks[i]) return;
            marks[i] = turn;
            cells[i].textContent = turn;
            cells[i].disabled = true;
            cells[i].setAttribute('aria-label', 'Square ' + (i + 1) + ', ' + turn);
            const win = lines.find(l => l.every(n => marks[n] === turn));
            if (win) { over = true; tally[turn]++; win.forEach(n => cells[n].classList.add('win')); setStatus(turn + ' wins.'); cells.forEach(c => { c.disabled = true; }); }
            else if (marks.every(Boolean)) { over = true; tally.draw++; setStatus('Draw.'); }
            else { turn = turn === 'X' ? 'O' : 'X'; setStatus('Turn: ' + turn); }
            showScore();
        }
        function reset() {
            marks = Array(9).fill(''); turn = 'X'; over = false;
            cells.forEach((c, i) => { c.textContent = ''; c.disabled = false; c.classList.remove('win'); c.setAttribute('aria-label', 'Square ' + (i + 1) + ', empty'); });
            setStatus('Turn: X'); showScore();
        }
        reset();
        return () => {};
    }

    /* ---------- Memory Match ---------- */
    function mountMemory(root, api) {
        const faces = { '🍉': 'watermelon', '🍊': 'orange', '🍋': 'lemon', '🍇': 'grapes', '🍒': 'cherries', '🍓': 'strawberry' };
        const values = shuffle(Object.keys(faces).flatMap(f => [f, f]));
        const board = h('div', { class: 'memory-board' });
        const cards = [];
        const timers = [];
        let open = [], moves = 0, lock = false, matched = 0;

        values.forEach((v, i) => {
            const b = h('button', { class: 'memory-card', type: 'button', 'aria-label': 'Card ' + (i + 1) + ', face down', onclick: () => flip(i) }, '?');
            cards.push(b); board.append(b);
        });
        root.append(board, h('div', { class: 'game-tools' }, restartButton(api, 'New game')));

        const best = () => getBest('memory');
        setStatus('Moves: 0' + (best() ? ' · Best: ' + best() : ''));

        function show(i, up) {
            cards[i].textContent = up ? values[i] : '?';
            cards[i].setAttribute('aria-label', 'Card ' + (i + 1) + ', ' + (up ? faces[values[i]] : 'face down'));
        }
        function flip(i) {
            if (lock || open.includes(i) || cards[i].classList.contains('matched')) return;
            show(i, true); open.push(i);
            if (open.length < 2) return;
            moves++;
            const [a, b] = open;
            if (values[a] === values[b]) {
                [a, b].forEach(n => { cards[n].classList.add('matched'); cards[n].disabled = true; });
                open = []; matched += 2;
                if (matched === values.length) {
                    if (!best() || moves < best()) setBest('memory', moves);
                    setStatus('You matched every pair in ' + moves + ' moves. Best: ' + best());
                    return;
                }
            } else {
                lock = true;
                timers.push(setTimeout(() => { show(a, false); show(b, false); open = []; lock = false; }, 700));
            }
            setStatus('Moves: ' + moves + (best() ? ' · Best: ' + best() : ''));
        }
        return () => timers.forEach(clearTimeout);
    }

    /* ---------- Guess Number ---------- */
    function mountGuess(root, api) {
        const MAX_TRIES = 6;
        const target = Math.floor(Math.random() * 20) + 1;
        let tries = 0, done = false;
        const input = h('input', { class: 'guess-input', id: 'guess-input', type: 'number', min: '1', max: '20', inputmode: 'numeric', autocomplete: 'off' });
        const result = h('p', { class: 'game-msg', 'aria-live': 'polite' }, 'I picked a number from 1 to 20.');
        const history = h('ul', { class: 'guess-history', 'aria-label': 'Your guesses' });
        const submit = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Guess');
        const form = h('form', { class: 'guess-form', novalidate: true, onsubmit: onSubmit }, h('label', { for: 'guess-input' }, 'Your guess', input), submit);
        root.append(form, result, history, h('div', { class: 'game-tools' }, restartButton(api, 'New game')));
        setStatus(MAX_TRIES + ' tries left');

        function onSubmit(e) {
            e.preventDefault();
            if (done) return;
            const n = Number(input.value);
            if (!Number.isInteger(n) || n < 1 || n > 20) { result.textContent = 'Enter a whole number from 1 to 20.'; return; }
            tries++;
            history.append(h('li', {}, String(n)));
            input.value = '';
            if (n === target) { done = true; result.textContent = 'Correct. You got it in ' + tries + (tries === 1 ? ' try.' : ' tries.'); setStatus('You win'); }
            else if (tries >= MAX_TRIES) { done = true; result.textContent = 'Out of tries. The number was ' + target + '.'; setStatus('Game over'); }
            else { result.textContent = (n < target ? 'Too low.' : 'Too high.') + ' Try again.'; setStatus((MAX_TRIES - tries) + ' tries left'); }
            if (done) submit.disabled = true; else input.focus();
        }
        input.focus();
        return () => {};
    }

    /* ---------- Quick Quiz ---------- */
    const bank = [
        ['Which language is mainly used to make web pages interactive?', ['JavaScript', 'HTML', 'CSS']],
        ['What does AI stand for?', ['Artificial Intelligence', 'Automated Internet', 'Advanced Input']],
        ['Which company created ChatGPT?', ['OpenAI', 'Google', 'Apple']],
        ['What does CSS stand for?', ['Cascading Style Sheets', 'Computer Style Syntax', 'Creative Sheet System']],
        ['What does HTML describe on a web page?', ['Its structure and content', 'Its database', 'Its server speed']],
        ['What does CPU stand for?', ['Central Processing Unit', 'Computer Personal Unit', 'Central Program Utility']],
        ['Which of these is a programming language?', ['Python', 'HTTP', 'USB']],
        ['Which company makes the Pixel phones?', ['Google', 'Samsung', 'Xiaomi']],
        ['How many bits are in one byte?', ['8', '4', '16']],
        ['What does Wi-Fi let devices do?', ['Connect to a network without cables', 'Charge faster', 'Store more files']]
    ];
    function mountQuiz(root, api) {
        const questions = shuffle(bank).slice(0, 5);
        const box = h('div');
        root.append(box);
        let index = 0, score = 0;

        function show() {
            const [text, answers] = questions[index];
            const correct = answers[0];
            setStatus('Question ' + (index + 1) + ' of ' + questions.length + ' · Score: ' + score);
            const feedback = h('p', { class: 'game-msg', 'aria-live': 'polite' });
            const next = h('button', { class: 'btn btn-primary', type: 'button', onclick: advance }, index === questions.length - 1 ? 'See result' : 'Next question');
            next.hidden = true;
            const options = shuffle(answers).map(a => h('button', { class: 'quiz-option', type: 'button', onclick: e => choose(e.currentTarget, a === correct) }, a));
            function choose(btn, right) {
                options.forEach(o => { o.disabled = true; if (o.textContent === correct) o.classList.add('correct'); });
                if (right) { score++; feedback.textContent = 'Correct.'; } else { btn.classList.add('wrong'); feedback.textContent = 'Not quite. The answer is ' + correct + '.'; }
                setStatus('Question ' + (index + 1) + ' of ' + questions.length + ' · Score: ' + score);
                next.hidden = false; next.focus();
            }
            box.replaceChildren(h('h3', { class: 'quiz-question' }, text), h('div', { class: 'quiz-options' }, options), feedback, h('div', { class: 'game-tools' }, next));
        }
        function advance() {
            index++;
            if (index < questions.length) { show(); return; }
            setStatus('Quiz complete');
            box.replaceChildren(h('div', { class: 'quiz-result' }, h('strong', {}, score + ' / ' + questions.length), h('p', { class: 'muted' }, score === questions.length ? 'Perfect score.' : 'Play again for a new set of questions.')), h('div', { class: 'game-tools' }, restartButton(api, 'Play again')));
        }
        show();
        return () => {};
    }

    /* ---------- Dialog plumbing ---------- */
    const games = {
        snake: { title: 'Snake', mount: mountSnake },
        dragon: { title: 'Dragon Jump', mount: mountDragon },
        gobang: { title: 'Gobang', mount: mountGobang },
        tictactoe: { title: 'Tic-Tac-Toe', mount: mountTicTacToe },
        memory: { title: 'Memory Match', mount: mountMemory },
        guess: { title: 'Guess Number', mount: mountGuess },
        quiz: { title: 'Quick Quiz', mount: mountQuiz }
    };
    let cleanup = null, trigger = null;

    function unmount() {
        if (cleanup) { cleanup(); cleanup = null; }
        bodyEl.replaceChildren();
    }
    function open(key, from) {
        const game = games[key];
        if (!game) return;
        unmount();
        if (from) trigger = from;
        titleEl.textContent = game.title;
        setStatus('');
        if (!dialog.open) {
            if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
        }
        cleanup = game.mount(bodyEl, { restart: () => open(key) });
    }

    document.addEventListener('click', e => {
        const btn = e.target.closest('[data-game]');
        if (btn) open(btn.dataset.game, btn);
    });
    closeBtn.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => {
        unmount();
        if (trigger && document.contains(trigger)) trigger.focus();
    });

    window.VibgyorGames = { open, close: () => dialog.open && dialog.close() };
})();
