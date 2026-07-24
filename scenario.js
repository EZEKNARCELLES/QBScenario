(function (global) {
    let currentStep = 0;
    const totalSteps = 4;
    let decisions = [];

    // Canonical icon for each choice, keyed by its exact choice token. Used to
    // restore the original emoji when the scenario is restarted.
    const choiceIcons = {
        'invoice': '📄',
        'sales-receipt': '🧾',
        'estimate': '📋',
        'bill': '💳',
        'purchase-order': '📝',
        'enter-bill': '📑',
        'write-check': '✍️',
        'receive-payment': '💵',
        'deposit': '🏦',
        'credit-memo': '📋',
        'balance-sheet': '⚖️',
        'ar-aging': '📊',
        'profit-loss': '📈',
        'cash-flow': '💸'
    };

    const scenarioData = {
        1: {
            correct: 'invoice',
            correctFeedback: {
                title: 'Perfect Choice!',
                text: 'You correctly created an Invoice. Since the customer will pay in 30 days (not immediately), an invoice is the right transaction type. This records the sale and creates an account receivable.'
            },
            incorrectFeedback: {
                title: 'Not Quite',
                text: 'The correct answer is Invoice. A Sales Receipt is for immediate payment, an Estimate is just a quote, and a Bill is for money you owe vendors. Since payment is due in 30 days, use an Invoice to record the sale and account receivable.'
            }
        },
        2: {
            correct: 'enter-bill',
            correctFeedback: {
                title: 'Excellent!',
                text: 'You correctly chose to Enter Bill. Since you received the supplies and have a bill with payment due later, entering the bill records what you owe (accounts payable) and tracks it until you pay.'
            },
            incorrectFeedback: {
                title: 'Not Quite',
                text: 'The correct answer is Enter Bill. A Purchase Order is for ordering (not receiving), Write Check is for immediate payment, and Invoice is for customer sales. Since you received goods with payment due later, enter the bill to record accounts payable.'
            }
        },
        3: {
            correct: 'receive-payment',
            correctFeedback: {
                title: 'Great Job!',
                text: 'You correctly chose Receive Payment. This applies the check to the existing invoice, reduces accounts receivable, and properly tracks the payment against Invoice #1047.'
            },
            incorrectFeedback: {
                title: 'Not Quite',
                text: 'The correct answer is Receive Payment. Sales Receipt is for new sales, Deposit doesn\'t link to the invoice, and Credit Memo is for returns/refunds. Since this pays an existing invoice, use Receive Payment to properly apply it.'
            }
        },
        4: {
            correct: 'profit-loss',
            correctFeedback: {
                title: 'Perfect!',
                text: 'You correctly selected the Profit & Loss Report. This report shows total revenue, all expenses, and calculates net profit/loss over a period—exactly what your manager needs for the board meeting.'
            },
            incorrectFeedback: {
                title: 'Not Quite',
                text: 'The correct answer is Profit & Loss Report. The Balance Sheet shows financial position, not performance. A/R Aging shows unpaid invoices, and Cash Flow shows cash movement. For revenue, expenses, and profit, always use Profit & Loss.'
            }
        }
    };

    function startScenario() {
        document.getElementById('intro').classList.remove('active');
        document.getElementById('step1').classList.add('active');
        currentStep = 1;
        updateProgress();
    }

    function selectChoice(step, choice) {
        const stepData = scenarioData[step];
        const isCorrect = choice === stepData.correct;

        // Disable all choices
        const choices = document.querySelectorAll(`#step${step} .choice`);
        choices.forEach(c => {
            c.classList.add('disabled');
            if (c.getAttribute('onclick').includes(choice)) {
                c.classList.add(isCorrect ? 'correct' : 'incorrect');
                if (isCorrect) {
                    c.querySelector('.choice-icon').textContent = '✓';
                } else {
                    c.querySelector('.choice-icon').textContent = '✗';
                }
            }
            // Show correct answer if user chose wrong
            if (!isCorrect && c.getAttribute('onclick').includes(stepData.correct)) {
                c.classList.add('correct');
                c.querySelector('.choice-icon').textContent = '✓';
            }
        });

        // Show feedback
        const feedback = document.querySelector(`#step${step} .feedback`);
        const feedbackData = isCorrect ? stepData.correctFeedback : stepData.incorrectFeedback;

        feedback.classList.add('show', isCorrect ? 'correct' : 'incorrect');
        feedback.querySelector('.feedback-icon').textContent = isCorrect ? '✅' : '❌';
        feedback.querySelector('.feedback-title').textContent = feedbackData.title;
        feedback.querySelector('.feedback-text').textContent = feedbackData.text;

        // Enable next button
        document.getElementById(`nextBtn${step}`).disabled = false;

        // Store decision
        decisions[step - 1] = { step, choice, isCorrect };
    }

    function nextStep(step) {
        document.getElementById(`step${step}`).classList.remove('active');

        if (step < totalSteps) {
            currentStep = step + 1;
            document.getElementById(`step${currentStep}`).classList.add('active');
            updateProgress();
        } else {
            showCompletion();
        }
    }

    function updateProgress() {
        // Update step indicators
        document.querySelectorAll('.progress-step').forEach((step, index) => {
            if (index < currentStep) {
                step.classList.add('completed');
                step.classList.remove('active');
            } else if (index === currentStep) {
                step.classList.add('active');
                step.classList.remove('completed');
            } else {
                step.classList.remove('active', 'completed');
            }
        });

        // Update progress bar
        const progress = (currentStep / 5) * 100;
        document.getElementById('progressFill').style.width = progress + '%';
    }

    function showCompletion() {
        document.getElementById('completion').classList.add('active');
        currentStep = 5;
        updateProgress();
    }

    function restartScenario() {
        // Reset all variables
        currentStep = 0;
        decisions = [];

        // Reset all steps
        document.querySelectorAll('.scenario-content').forEach(content => {
            content.classList.remove('active');
        });

        // Reset all choices
        document.querySelectorAll('.choice').forEach(choice => {
            choice.classList.remove('selected', 'correct', 'incorrect', 'disabled');
            const icon = choice.querySelector('.choice-icon');
            const match = (choice.getAttribute('onclick') || '').match(/selectChoice\(\s*\d+\s*,\s*'([^']+)'\s*\)/);
            const key = match && match[1];
            if (key && Object.prototype.hasOwnProperty.call(choiceIcons, key)) {
                icon.textContent = choiceIcons[key];
            }
        });

        // Hide all feedback
        document.querySelectorAll('.feedback').forEach(fb => {
            fb.classList.remove('show', 'correct', 'incorrect');
        });

        // Disable all next buttons
        for (let i = 1; i <= totalSteps; i++) {
            document.getElementById(`nextBtn${i}`).disabled = true;
        }

        // Show intro
        document.getElementById('intro').classList.add('active');

        // Reset progress
        updateProgress();
    }

    // Expose the game API. Assigning to the global object keeps the inline
    // `onclick` handlers in index.html working exactly as before, while the
    // CommonJS export makes the same functions unit-testable under Node/jsdom.
    const api = {
        totalSteps,
        scenarioData,
        startScenario,
        selectChoice,
        nextStep,
        updateProgress,
        showCompletion,
        restartScenario
    };

    global.startScenario = startScenario;
    global.selectChoice = selectChoice;
    global.nextStep = nextStep;
    global.updateProgress = updateProgress;
    global.showCompletion = showCompletion;
    global.restartScenario = restartScenario;

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
