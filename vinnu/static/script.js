/**
 * Flow AI - Frontend Logic & Backend API Integration
 * Communicates with Flask backend via Fetch API and manages session-based conversation context.
 */

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const chatForm = document.getElementById('chat-form');
    const userInput = document.getElementById('user-input');
    const btnSend = document.getElementById('btn-send');
    const chatMessages = document.getElementById('chat-messages');
    const typingIndicator = document.getElementById('typing-indicator');
    const btnNewChat = document.getElementById('btn-new-chat');
    const btnClearChat = document.getElementById('btn-clear-chat');
    const searchInput = document.getElementById('search-input');
    const recentList = document.getElementById('recent-list');
    const btnAttachment = document.getElementById('btn-attachment');
    const btnMic = document.getElementById('btn-mic');

    // Conversation State
    let currentSessionId = sessionStorage.getItem('flow_ai_session_id') || generateUUID();
    sessionStorage.setItem('flow_ai_session_id', currentSessionId);
    let isWaitingForResponse = false;

    /**
     * Generate a RFC4122 compliant UUID v4
     */
    function generateUUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
            const r = (Math.random() * 16) | 0;
            const v = c === 'x' ? r : (r & 0x3) | 0x8;
            return v.toString(16);
        });
    }

    /**
     * Format current time as HH:MM AM/PM
     */
    function formatTime(date = new Date()) {
        let hours = date.getHours();
        const minutes = date.getMinutes().toString().padStart(2, '0');
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12;
        return `${hours}:${minutes} ${ampm}`;
    }

    /**
     * Escape HTML to prevent XSS
     */
    function escapeHTML(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    /**
     * Convert markdown and code snippets to safe HTML
     */
    function formatMarkdown(text) {
        if (!text) return '';

        // Preserve and extract code blocks first
        const codeBlocks = [];
        let processed = text.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (match, lang, code) => {
            const placeholder = `__CODE_BLOCK_${codeBlocks.length}__`;
            codeBlocks.push({
                lang: lang || 'text',
                code: escapeHTML(code.trim())
            });
            return placeholder;
        });

        // Escape general HTML
        processed = escapeHTML(processed);

        // Format inline code
        processed = processed.replace(/`([^`]+)`/g, '<code>$1</code>');

        // Format bold (**text** or __text__)
        processed = processed.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

        // Format italics (*text* or _text_)
        processed = processed.replace(/(?<!\*)\*(?!\*)(.*?)(?<!\*)\*(?!\*)/g, '<em>$1</em>');

        // Format bullet points
        processed = processed.replace(/^\s*[\-\*]\s+(.*)$/gm, '<li>$1</li>');
        processed = processed.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');

        // Format paragraphs and line breaks
        const paragraphs = processed.split(/\n\n+/);
        processed = paragraphs.map(p => {
            if (p.startsWith('<ul>') || p.startsWith('<pre') || p.includes('__CODE_BLOCK_')) {
                return p;
            }
            return `<p>${p.replace(/\n/g, '<br>')}</p>`;
        }).join('');

        // Restore code blocks
        codeBlocks.forEach((item, index) => {
            const placeholder = `__CODE_BLOCK_${index}__`;
            const codeHtml = `
                <pre><code class="language-${item.lang}">${item.code}</code></pre>
            `;
            processed = processed.replace(placeholder, codeHtml);
        });

        return processed;
    }

    /**
     * Scroll chat container smoothly to bottom
     */
    function scrollToBottom() {
        requestAnimationFrame(() => {
            chatMessages.scrollTop = chatMessages.scrollHeight;
        });
    }

    /**
     * Append a message bubble to the chat container
     */
    function appendMessage(sender, text, timestamp = formatTime()) {
        const messageRow = document.createElement('div');
        messageRow.className = `message-row ${sender === 'user' ? 'message-user' : 'message-ai'}`;

        const isUser = sender === 'user';
        const senderLabel = isUser ? 'You' : 'Flow AI';
        const formattedContent = isUser ? `<p>${escapeHTML(text).replace(/\n/g, '<br>')}</p>` : formatMarkdown(text);

        const avatarHtml = isUser
            ? `<div class="avatar user-avatar">
                 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                   <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                   <circle cx="12" cy="7" r="4"></circle>
                 </svg>
               </div>`
            : `<div class="avatar ai-avatar">
                 <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                   <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                 </svg>
               </div>`;

        messageRow.innerHTML = `
            <div class="avatar-col">
                ${avatarHtml}
            </div>
            <div class="message-bubble-col">
                <div class="message-meta">
                    <span class="sender-name">${senderLabel}</span>
                    <span class="message-time">${timestamp}</span>
                </div>
                <div class="message-bubble">
                    ${formattedContent}
                </div>
            </div>
        `;

        chatMessages.appendChild(messageRow);
        scrollToBottom();
        return messageRow;
    }

    /**
     * Show/Hide Typing Indicator
     */
    function setTyping(isTyping) {
        isWaitingForResponse = isTyping;
        btnSend.disabled = isTyping;
        typingIndicator.style.display = isTyping ? 'flex' : 'none';
        if (isTyping) {
            scrollToBottom();
        }
    }

    /**
     * Auto-resize textarea height as content expands
     */
    function adjustTextareaHeight() {
        userInput.style.height = 'auto';
        userInput.style.height = Math.min(userInput.scrollHeight, 160) + 'px';
    }

    userInput.addEventListener('input', adjustTextareaHeight);

    /**
     * Handle Sending Message
     */
    async function sendMessage() {
        const rawMessage = userInput.value.trim();

        // 1. & 2. Check that it is not empty and not already processing
        if (!rawMessage || isWaitingForResponse) {
            return;
        }

        // 3. Immediately display the user's message
        appendMessage('user', rawMessage);

        // 4. Clear the input field and reset height
        userInput.value = '';
        adjustTextareaHeight();
        userInput.focus();

        // 5. Show typing indicator
        setTyping(true);

        try {
            // 6. Send POST request to /api/chat using fetch
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    message: rawMessage,
                    session_id: currentSessionId
                })
            });

            // 7. Wait for the Flask response
            const data = await response.json();

            // 8. Remove the typing indicator
            setTyping(false);

            if (response.ok && data.reply) {
                // Update session ID if server assigned a new one
                if (data.session_id) {
                    currentSessionId = data.session_id;
                    sessionStorage.setItem('flow_ai_session_id', currentSessionId);
                }

                // 9. Display the Gemini response as an AI message
                appendMessage('ai', data.reply);
            } else {
                // Handle friendly error message
                const errorMsg = data.error || "Sorry, I'm having trouble connecting right now. Please try again.";
                appendMessage('ai', errorMsg);
            }
        } catch (error) {
            console.error('Flow AI Network Error:', error);
            // 8. & 9. Remove typing and display friendly error
            setTyping(false);
            appendMessage('ai', "Sorry, I'm having trouble connecting right now. Please try again.");
        }
    }

    /**
     * Form submit handler
     */
    chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        sendMessage();
    });

    btnSend.addEventListener('click', (e) => {
        e.preventDefault();
        sendMessage();
    });

    /**
     * Keyboard Functionality:
     * Enter -> Send message
     * Shift + Enter -> New line
     */
    userInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    /**
     * Global Shortcut: Ctrl + K / Cmd + K to trigger New Chat
     */
    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            handleNewChat();
        }
    });

    /**
     * Handle "+ New Chat" Action
     */
    async function handleNewChat() {
        try {
            const response = await fetch('/api/chat/new', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    session_id: currentSessionId
                })
            });

            if (response.ok) {
                const data = await response.json();
                currentSessionId = data.session_id || generateUUID();
                sessionStorage.setItem('flow_ai_session_id', currentSessionId);
            } else {
                currentSessionId = generateUUID();
                sessionStorage.setItem('flow_ai_session_id', currentSessionId);
            }
        } catch (err) {
            currentSessionId = generateUUID();
            sessionStorage.setItem('flow_ai_session_id', currentSessionId);
        }

        // Reset Chat UI to initial welcome state
        chatMessages.innerHTML = `
            <div class="message-row message-ai" id="welcome-message">
                <div class="avatar-col">
                    <div class="avatar ai-avatar">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                        </svg>
                    </div>
                </div>
                <div class="message-bubble-col">
                    <div class="message-meta">
                        <span class="sender-name">Flow AI</span>
                        <span class="message-time">${formatTime()}</span>
                    </div>
                    <div class="message-bubble">
                        <p>New conversation started! Welcome back to <strong>Flow AI</strong>.</p>
                        <p>What would you like to explore or build next?</p>
                        <div class="suggestion-chips">
                            <button class="suggestion-chip" data-prompt="What is Flask and how does it connect with frontend JavaScript?">💡 What is Flask?</button>
                            <button class="suggestion-chip" data-prompt="Explain how Google Gemini multi-turn chat works in Python.">⚡ How Gemini Chat works</button>
                            <button class="suggestion-chip" data-prompt="Show me an example of modern CSS neon glassmorphism.">🎨 Neon CSS Design</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        attachSuggestionListeners();
        userInput.value = '';
        adjustTextareaHeight();
        userInput.focus();
    }

    btnNewChat.addEventListener('click', handleNewChat);

    /**
     * Clear Chat Button (Header)
     */
    btnClearChat.addEventListener('click', () => {
        handleNewChat();
    });

    /**
     * Suggestion Chips Click Handler
     */
    function attachSuggestionListeners() {
        document.querySelectorAll('.suggestion-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                const prompt = chip.getAttribute('data-prompt');
                if (prompt) {
                    userInput.value = prompt;
                    adjustTextareaHeight();
                    sendMessage();
                }
            });
        });
    }
    attachSuggestionListeners();

    /**
     * Search Box Filtering
     */
    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim();
        const messages = chatMessages.querySelectorAll('.message-row');

        messages.forEach(msg => {
            const bubble = msg.querySelector('.message-bubble');
            if (bubble) {
                const text = bubble.textContent.toLowerCase();
                if (!query || text.includes(query)) {
                    msg.style.display = 'flex';
                } else {
                    msg.style.display = 'none';
                }
            }
        });
    });

    /**
     * Interactive sidebar topics
     */
    if (recentList) {
        recentList.querySelectorAll('.recent-item').forEach(item => {
            item.addEventListener('click', () => {
                const topic = item.getAttribute('data-topic');
                if (topic) {
                    userInput.value = `Tell me about ${topic}`;
                    adjustTextareaHeight();
                    sendMessage();
                }
            });
        });
    }

    /**
     * Attachment & Mic Buttons feedback
     */
    btnAttachment.addEventListener('click', () => {
        userInput.value += "\n```\n// Paste code or context here\n```\n";
        adjustTextareaHeight();
        userInput.focus();
    });

    btnMic.addEventListener('click', () => {
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            const recognition = new SpeechRecognition();
            recognition.lang = 'en-US';
            recognition.interimResults = false;

            btnMic.style.color = '#38BDF8';
            btnMic.title = "Listening...";

            recognition.onresult = (event) => {
                const transcript = event.results[0][0].transcript;
                userInput.value = (userInput.value ? userInput.value + ' ' : '') + transcript;
                adjustTextareaHeight();
            };

            recognition.onend = () => {
                btnMic.style.color = '';
                btnMic.title = "Voice dictation";
            };

            recognition.onerror = () => {
                btnMic.style.color = '';
                btnMic.title = "Voice dictation";
            };

            recognition.start();
        } else {
            alert('Voice input is supported in Chrome/Edge browsers.');
        }
    });

    // Auto focus input on load
    userInput.focus();
});
