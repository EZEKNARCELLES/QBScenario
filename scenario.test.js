/**
 * @jest-environment jsdom
 *
 * Unit tests for the bookkeeper scenario game logic (scenario.js).
 *
 * The real markup lives in index.html. To test the logic against the exact
 * DOM it manipulates in production, we load index.html's <body> markup into
 * jsdom before each test, then re-require scenario.js so its internal state
 * (currentStep / decisions) starts fresh every time.
 */
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');

// Extract the <body> inner markup and strip the external <script> tag so the
// module under test is only loaded once, explicitly, per test.
const bodyMarkup = html
    .match(/<body[^>]*>([\s\S]*)<\/body>/i)[1]
    .replace(/<script[\s\S]*?<\/script>/gi, '');

let scenario;

function loadGame() {
    document.body.innerHTML = bodyMarkup;
    jest.resetModules();
    scenario = require('./scenario.js');
}

beforeEach(() => {
    loadGame();
});

const isActive = (id) => document.getElementById(id).classList.contains('active');
const stepEls = () => document.querySelectorAll('.progress-step');
const choiceFor = (step, choice) =>
    [...document.querySelectorAll(`#step${step} .choice`)].find((c) =>
        c.getAttribute('onclick').includes(`'${choice}'`)
    );

describe('scenarioData integrity', () => {
    test('exposes the game API on the global (window) object', () => {
        for (const fn of ['startScenario', 'selectChoice', 'nextStep', 'updateProgress', 'showCompletion', 'restartScenario']) {
            expect(typeof window[fn]).toBe('function');
        }
    });

    test('has exactly 4 steps matching totalSteps', () => {
        expect(scenario.totalSteps).toBe(4);
        expect(Object.keys(scenario.scenarioData)).toEqual(['1', '2', '3', '4']);
    });

    test('every step defines a correct answer and both feedback variants', () => {
        for (const step of Object.values(scenario.scenarioData)) {
            expect(typeof step.correct).toBe('string');
            expect(step.correct.length).toBeGreaterThan(0);
            for (const variant of ['correctFeedback', 'incorrectFeedback']) {
                expect(step[variant].title).toBeTruthy();
                expect(step[variant].text).toBeTruthy();
            }
        }
    });

    test('each step markup contains a choice matching its correct answer', () => {
        for (const [step, data] of Object.entries(scenario.scenarioData)) {
            expect(choiceFor(step, data.correct)).toBeTruthy();
        }
    });
});

describe('startScenario', () => {
    test('hides intro, shows step 1 and advances progress', () => {
        expect(isActive('intro')).toBe(true);
        scenario.startScenario();
        expect(isActive('intro')).toBe(false);
        expect(isActive('step1')).toBe(true);

        const steps = stepEls();
        expect(steps[0].classList.contains('completed')).toBe(true); // Start done
        expect(steps[1].classList.contains('active')).toBe(true); // Invoice active
        expect(document.getElementById('progressFill').style.width).toBe('20%');
    });
});

describe('selectChoice - correct answer', () => {
    test('marks choice correct, shows correct feedback and enables Continue', () => {
        scenario.startScenario();
        scenario.selectChoice(1, 'invoice');

        const chosen = choiceFor(1, 'invoice');
        expect(chosen.classList.contains('correct')).toBe(true);
        expect(chosen.classList.contains('incorrect')).toBe(false);
        expect(chosen.querySelector('.choice-icon').textContent).toBe('✓');

        // All choices become disabled after answering.
        document.querySelectorAll('#step1 .choice').forEach((c) => {
            expect(c.classList.contains('disabled')).toBe(true);
        });

        const feedback = document.querySelector('#step1 .feedback');
        expect(feedback.classList.contains('show')).toBe(true);
        expect(feedback.classList.contains('correct')).toBe(true);
        expect(feedback.querySelector('.feedback-icon').textContent).toBe('✅');
        expect(feedback.querySelector('.feedback-title').textContent).toBe(
            scenario.scenarioData[1].correctFeedback.title
        );
        expect(feedback.querySelector('.feedback-text').textContent).toBe(
            scenario.scenarioData[1].correctFeedback.text
        );

        expect(document.getElementById('nextBtn1').disabled).toBe(false);
    });
});

describe('selectChoice - incorrect answer', () => {
    test('marks the wrong choice incorrect and reveals the correct one', () => {
        scenario.startScenario();
        scenario.selectChoice(1, 'estimate');

        const wrong = choiceFor(1, 'estimate');
        expect(wrong.classList.contains('incorrect')).toBe(true);
        expect(wrong.querySelector('.choice-icon').textContent).toBe('✗');

        const correct = choiceFor(1, 'invoice');
        expect(correct.classList.contains('correct')).toBe(true);
        expect(correct.querySelector('.choice-icon').textContent).toBe('✓');

        const feedback = document.querySelector('#step1 .feedback');
        expect(feedback.classList.contains('incorrect')).toBe(true);
        expect(feedback.querySelector('.feedback-icon').textContent).toBe('❌');
        expect(feedback.querySelector('.feedback-title').textContent).toBe(
            scenario.scenarioData[1].incorrectFeedback.title
        );

        expect(document.getElementById('nextBtn1').disabled).toBe(false);
    });

    test('works for every step with a plausible wrong answer', () => {
        const wrongAnswers = { 1: 'sales-receipt', 2: 'purchase-order', 3: 'deposit', 4: 'balance-sheet' };
        scenario.startScenario();
        for (const step of [1, 2, 3, 4]) {
            scenario.selectChoice(step, wrongAnswers[step]);
            const feedback = document.querySelector(`#step${step} .feedback`);
            expect(feedback.classList.contains('incorrect')).toBe(true);
            expect(choiceFor(step, scenario.scenarioData[step].correct).classList.contains('correct')).toBe(true);
            if (step < 4) scenario.nextStep(step);
        }
    });
});

describe('nextStep', () => {
    test('advances from one step to the next and updates progress', () => {
        scenario.startScenario();
        scenario.selectChoice(1, 'invoice');
        scenario.nextStep(1);

        expect(isActive('step1')).toBe(false);
        expect(isActive('step2')).toBe(true);
        expect(document.getElementById('progressFill').style.width).toBe('40%');
    });

    test('shows the completion screen after the final step', () => {
        scenario.startScenario();
        for (const step of [1, 2, 3, 4]) {
            scenario.selectChoice(step, scenario.scenarioData[step].correct);
            scenario.nextStep(step);
        }
        expect(isActive('completion')).toBe(true);
        expect(document.getElementById('progressFill').style.width).toBe('100%');

        // All four workflow steps show as completed.
        const steps = stepEls();
        for (let i = 0; i < 5; i++) {
            expect(steps[i].classList.contains('completed')).toBe(true);
        }
    });
});

describe('updateProgress', () => {
    test.each([
        [0, '0%'],
        [1, '20%'],
        [2, '40%'],
        [3, '60%'],
        [4, '80%'],
        [5, '100%'],
    ])('renders %i/5 as width %s and correct active/completed markers', (target, width) => {
        // Drive internal currentStep to `target` via public functions.
        scenario.startScenario(); // step 1
        for (let s = 1; s < target; s++) scenario.nextStep(s);
        if (target === 0) scenario.restartScenario();
        if (target === 5) scenario.showCompletion();

        expect(document.getElementById('progressFill').style.width).toBe(width);
        const steps = stepEls();
        steps.forEach((el, index) => {
            if (index < target) {
                expect(el.classList.contains('completed')).toBe(true);
                expect(el.classList.contains('active')).toBe(false);
            } else if (index === target) {
                expect(el.classList.contains('active')).toBe(true);
            } else {
                expect(el.classList.contains('active')).toBe(false);
                expect(el.classList.contains('completed')).toBe(false);
            }
        });
    });
});

describe('showCompletion', () => {
    test('activates completion screen and sets progress to 100%', () => {
        scenario.showCompletion();
        expect(isActive('completion')).toBe(true);
        expect(document.getElementById('progressFill').style.width).toBe('100%');
    });
});

describe('restartScenario', () => {
    test('resets DOM state back to a fresh intro screen', () => {
        // Play through a full (mixed) run first.
        scenario.startScenario();
        scenario.selectChoice(1, 'estimate'); // wrong
        scenario.nextStep(1);
        scenario.selectChoice(2, 'enter-bill'); // right
        scenario.nextStep(2);

        scenario.restartScenario();

        // Intro is shown, everything else hidden.
        expect(isActive('intro')).toBe(true);
        ['step1', 'step2', 'step3', 'step4', 'completion'].forEach((id) => {
            expect(isActive(id)).toBe(false);
        });

        // No lingering choice state.
        document.querySelectorAll('.choice').forEach((c) => {
            ['selected', 'correct', 'incorrect', 'disabled'].forEach((cls) => {
                expect(c.classList.contains(cls)).toBe(false);
            });
        });

        // Feedback cleared and next buttons disabled again.
        document.querySelectorAll('.feedback').forEach((fb) => {
            expect(fb.classList.contains('show')).toBe(false);
        });
        for (let i = 1; i <= scenario.totalSteps; i++) {
            expect(document.getElementById(`nextBtn${i}`).disabled).toBe(true);
        }

        expect(document.getElementById('progressFill').style.width).toBe('0%');
    });

    test('restores every choice icon to its original emoji', () => {
        const expectedIcons = {
            1: { invoice: '📄', 'sales-receipt': '🧾', estimate: '📋', bill: '💳' },
            2: { 'purchase-order': '📝', 'enter-bill': '📑', 'write-check': '✍️', invoice: '📄' },
            3: { 'sales-receipt': '🧾', 'receive-payment': '💵', deposit: '🏦', 'credit-memo': '📋' },
            4: { 'balance-sheet': '⚖️', 'ar-aging': '📊', 'profit-loss': '📈', 'cash-flow': '💸' },
        };

        scenario.startScenario();
        scenario.selectChoice(1, 'bill'); // wrong; mutates icons
        scenario.restartScenario();

        for (const [step, mapping] of Object.entries(expectedIcons)) {
            for (const [choice, emoji] of Object.entries(mapping)) {
                expect(choiceFor(step, choice).querySelector('.choice-icon').textContent).toBe(emoji);
            }
        }
    });

    test('allows a full second playthrough after restart', () => {
        scenario.startScenario();
        for (const step of [1, 2, 3, 4]) {
            scenario.selectChoice(step, scenario.scenarioData[step].correct);
            scenario.nextStep(step);
        }
        scenario.restartScenario();
        scenario.startScenario();

        expect(isActive('step1')).toBe(true);
        scenario.selectChoice(1, 'invoice');
        expect(document.getElementById('nextBtn1').disabled).toBe(false);
    });
});
