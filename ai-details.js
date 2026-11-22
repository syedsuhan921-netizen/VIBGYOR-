(() => {
    const models = {
        gemini: {
            name: 'Google Gemini', icon: '✦', provider: 'Google',
            summary: 'A family of AI assistants and models from Google. Gemini can help explain topics, draft and improve writing, brainstorm ideas, and work with different kinds of information.',
            goodFor: ['Explaining ideas and answering everyday questions', 'Brainstorming, summarizing, and writing', 'Working across text, images, and other supported input types'],
            strengths: 'A versatile choice when you want one assistant for research, creative tasks, and multimodal work. Available features can vary by product, plan, and region.',
            url: 'https://gemini.google.com/'
        },
        chatgpt: {
            name: 'ChatGPT', icon: '💬', provider: 'OpenAI',
            summary: 'An AI assistant from OpenAI that can have a conversation and help with writing, learning, planning, brainstorming, and many other tasks.',
            goodFor: ['Getting a topic explained in simpler words', 'Drafting, editing, and brainstorming', 'Exploring supported tools for tasks such as analysis or image work'],
            strengths: 'Flexible and easy to use for a wide range of everyday tasks. Available models and tools depend on your account and product settings.',
            url: 'https://chatgpt.com/'
        },
        copilot: {
            name: 'GitHub Copilot', icon: '💻', provider: 'GitHub',
            summary: 'An AI coding assistant that helps developers understand code, plan changes, write suggestions, and work through programming questions.',
            goodFor: ['Getting help while writing or understanding code', 'Exploring ideas and troubleshooting programming questions', 'Working with AI features in supported GitHub and coding tools'],
            strengths: 'Designed to fit into developer workflows, so coding help is available where supported. Suggestions should always be reviewed and tested.',
            url: 'https://github.com/features/copilot'
        },
        claude: {
            name: 'Claude', icon: '🧠', provider: 'Anthropic',
            summary: 'An AI assistant from Anthropic for conversation, writing, learning, analysis, and working with documents or code.',
            goodFor: ['Drafting and refining clear writing', 'Summarizing and discussing longer documents', 'Explaining ideas and helping explore code'],
            strengths: 'Often chosen for thoughtful writing and working through detailed material. Features and limits depend on the Claude product and plan.',
            url: 'https://claude.ai/'
        },
        deepseek: {
            name: 'DeepSeek', icon: '🐋', provider: 'DeepSeek',
            summary: 'A family of AI models and assistants from DeepSeek, with options intended for general conversation, reasoning, and coding tasks.',
            goodFor: ['Asking questions and exploring ideas', 'Getting help with code and technical topics', 'Trying reasoning-focused model options where available'],
            strengths: 'Offers model choices for different kinds of tasks, including coding and reasoning. Access, features, and model availability may differ by service.',
            url: 'https://chat.deepseek.com/'
        }
    };

    const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);

    window.openAiDetails = key => {
        const model = models[key];
        const target = document.getElementById('aiDetailContent');
        if (!model || !target) return;

        target.innerHTML = `
            <section class="ai-detail-hero">
                <p class="ai-detail-kicker">${escapeHtml(model.provider)} · AI assistant</p>
                <h1>${escapeHtml(model.icon)} ${escapeHtml(model.name)}</h1>
                <p>${escapeHtml(model.summary)}</p>
                <a class="explore" href="${escapeHtml(model.url)}" target="_blank" rel="noopener noreferrer">Visit the official ${escapeHtml(model.name)} website ↗</a>
            </section>
            <div class="ai-detail-grid">
                <section class="ai-detail-section">
                    <h2>What can it help with?</h2>
                    <ul>${model.goodFor.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
                </section>
                <section class="ai-detail-section">
                    <h2>Why people choose it</h2>
                    <p>${escapeHtml(model.strengths)}</p>
                </section>
            </div>
            <p class="ai-performance-note">AI can make mistakes or provide outdated information. Check important facts, and avoid sharing private or sensitive information. Model features and access can change over time.</p>
        `;
        window.showPage('aiDetailPage');
    };

    // Make every model card open a detail page, including cards that were not yet wired up.
    document.addEventListener('DOMContentLoaded', () => {
        const cards = document.querySelectorAll('#aiPage .ai-model-card, #aiPage .full-sub-card');
        cards.forEach(card => {
            const heading = card.querySelector('h4')?.textContent.toLowerCase() || '';
            const key = heading.includes('gemini') ? 'gemini'
                : heading.includes('chatgpt') ? 'chatgpt'
                : heading.includes('copilot') ? 'copilot'
                : heading.includes('claude') ? 'claude'
                : heading.includes('deepseek') ? 'deepseek' : null;
            if (!key) return;
            card.classList.add('ai-open-card', 'ai-model-card');
            card.setAttribute('role', 'button');
            card.setAttribute('tabindex', '0');
            card.setAttribute('aria-label', `Explore ${models[key].name}: description, strengths, and official link`);
            card.addEventListener('click', event => {
                // The original HTML handlers are preserved; avoid opening the same detail twice.
                if (event.target.closest('a')) return;
                event.stopPropagation();
                window.openAiDetails(key);
            });
            card.addEventListener('keydown', event => {
                if ((event.key === 'Enter' || event.key === ' ') && event.target === card) {
                    event.preventDefault();
                    window.openAiDetails(key);
                }
            });
            const hint = card.querySelector('.card-hint');
            if (!hint) {
                const label = document.createElement('span');
                label.className = 'card-hint';
                label.textContent = `Explore ${models[key].name} →`;
                card.appendChild(label);
            }
        });
    });
})();
