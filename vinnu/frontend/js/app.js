/**
 * ConversaAI — Frontend Application Logic
 * Pure Vanilla JavaScript (ES6+)
 * Communicates with Flask REST API (/api/chat, /api/conversations, /api/health)
 * Zero frontend framework dependencies.
 */

(() => {
  'use strict';

  // -------------------------------------------------------------------------
  // 1. Application State & Storage Keys
  // -------------------------------------------------------------------------
  const STORAGE_KEYS = {
    CONVERSATIONS: 'conversa_conversations_v1',
    ACTIVE_ID: 'conversa_active_conv_id_v1',
    THEME: 'conversa_theme_v1',
    CONTEXT_PANEL: 'conversa_context_visible_v1'
  };

  const state = {
    activeConversationId: null,
    conversations: [],
    isGenerating: false,
    theme: 'dark',
    isContextOpen: true,
    renameTargetId: null,
    pipelineTimer: null
  };

  // -------------------------------------------------------------------------
  // 2. DOM Elements Cache
  // -------------------------------------------------------------------------
  const DOM = {
    appLayout: document.getElementById('appLayout'),
    sidebarLeft: document.getElementById('sidebarLeft'),
    sidebarOverlay: document.getElementById('sidebarOverlay'),
    sidebarRight: document.getElementById('sidebarRight'),
    btnMobileMenu: document.getElementById('btnMobileMenu'),
    
    // Conversation management
    btnNewConversation: document.getElementById('btnNewConversation'),
    btnHeaderNewChat: document.getElementById('btnHeaderNewChat'),
    btnHeaderClearChat: document.getElementById('btnHeaderClearChat'),
    conversationSearchInput: document.getElementById('conversationSearchInput'),
    btnClearSearch: document.getElementById('btnClearSearch'),
    historyListToday: document.getElementById('historyListToday'),
    historyListPrevious: document.getElementById('historyListPrevious'),
    
    // Chat views
    messagesViewport: document.getElementById('messagesViewport'),
    welcomeScreen: document.getElementById('welcomeScreen'),
    messagesList: document.getElementById('messagesList'),
    thinkingIndicator: document.getElementById('thinkingIndicator'),
    suggestionCards: document.querySelectorAll('.suggestion-card'),
    
    // Composer
    chatForm: document.getElementById('chatForm'),
    messageInput: document.getElementById('messageInput'),
    btnSendMessage: document.getElementById('btnSendMessage'),
    sendIcon: document.getElementById('sendIcon'),
    charCounter: document.getElementById('charCounter'),
    btnAttachment: document.getElementById('btnAttachment'),
    btnVoiceInput: document.getElementById('btnVoiceInput'),
    
    // Header & Controls
    btnThemeToggle: document.getElementById('btnThemeToggle'),
    themeIcon: document.getElementById('themeIcon'),
    btnToggleContext: document.getElementById('btnToggleContext'),
    btnCloseContext: document.getElementById('btnCloseContext'),
    btnOpenSettings: document.getElementById('btnOpenSettings'),
    btnSidebarSettings: document.getElementById('btnSidebarSettings'),
    connectionStatusPill: document.getElementById('connectionStatusPill'),
    connectionStatusText: document.getElementById('connectionStatusText'),
    headerModelBadge: document.getElementById('headerModelBadge'),
    
    // Context Intelligence Panel
    detectedIntentBadge: document.getElementById('detectedIntentBadge'),
    intentConfidence: document.getElementById('intentConfidence'),
    intentDescription: document.getElementById('intentDescription'),
    topicsTagsCloud: document.getElementById('topicsTagsCloud'),
    statTotalMessages: document.getElementById('statTotalMessages'),
    statUserMessages: document.getElementById('statUserMessages'),
    statAiMessages: document.getElementById('statAiMessages'),
    statTokens: document.getElementById('statTokens'),
    contextModelName: document.getElementById('contextModelName'),
    pipelineNodes: document.querySelectorAll('.pipeline-node'),
    
    // Modals
    settingsModal: document.getElementById('settingsModal'),
    btnCloseSettingsModal: document.getElementById('btnCloseSettingsModal'),
    btnSaveSettings: document.getElementById('btnSaveSettings'),
    modalDarkBtn: document.getElementById('modalDarkBtn'),
    modalLightBtn: document.getElementById('modalLightBtn'),
    btnClearAllHistory: document.getElementById('btnClearAllHistory'),
    
    renameModal: document.getElementById('renameModal'),
    renameInput: document.getElementById('renameInput'),
    btnCloseRenameModal: document.getElementById('btnCloseRenameModal'),
    btnCancelRename: document.getElementById('btnCancelRename'),
    btnConfirmRename: document.getElementById('btnConfirmRename'),
    
    toastContainer: document.getElementById('toastContainer')
  };

  // -------------------------------------------------------------------------
  // 3. Markdown Parser and Syntax Highlighting Setup
  // -------------------------------------------------------------------------
  function initMarkdownRenderer() {
    if (typeof marked !== 'undefined') {
      const renderer = new marked.Renderer();

      // Custom code block renderer with language badge and Copy Code button
      renderer.code = function(code, language) {
        const lang = language || 'plaintext';
        let highlighted = '';

        if (typeof hljs !== 'undefined' && hljs.getLanguage(lang)) {
          try {
            highlighted = hljs.highlight(code, { language: lang, ignoreIllegals: true }).value;
          } catch (e) {
            highlighted = escapeHtml(code);
          }
        } else if (typeof hljs !== 'undefined') {
          try {
            highlighted = hljs.highlightAuto(code).value;
          } catch (e) {
            highlighted = escapeHtml(code);
          }
        } else {
          highlighted = escapeHtml(code);
        }

        const safeCodeForAttr = encodeURIComponent(code);

        return `
          <div class="code-block-wrapper">
            <div class="code-block-header">
              <span class="code-language-tag">${lang}</span>
              <button type="button" class="btn-copy-code" data-code="${safeCodeForAttr}" title="Copy code snippet">
                <i class="fa-regular fa-copy"></i>
                <span>Copy Code</span>
              </button>
            </div>
            <pre><code class="hljs language-${lang}">${highlighted}</code></pre>
          </div>
        `;
      };

      marked.setOptions({
        renderer: renderer,
        gfm: true,
        breaks: true,
        smartLists: true,
        headerIds: false,
        mangle: false
      });
    }
  }

  function renderMarkdown(rawText) {
    if (!rawText) return '';
    try {
      if (typeof marked !== 'undefined') {
        const rawHtml = marked.parse(rawText);
        if (typeof DOMPurify !== 'undefined') {
          return DOMPurify.sanitize(rawHtml, {
            ADD_TAGS: ['button', 'i', 'span', 'pre', 'code', 'table', 'thead', 'tbody', 'tr', 'th', 'td'],
            ADD_ATTR: ['data-code', 'class', 'target', 'title']
          });
        }
        return rawHtml;
      }
      return escapeHtml(rawText).replace(/\n/g, '<br>');
    } catch (err) {
      console.error('Markdown rendering error:', err);
      return escapeHtml(rawText).replace(/\n/g, '<br>');
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // -------------------------------------------------------------------------
  // 4. Persistence & Storage Helpers
  // -------------------------------------------------------------------------
  function loadLocalConversations() {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.CONVERSATIONS);
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      console.warn('Failed to parse local conversations:', e);
      return [];
    }
  }

  function saveLocalConversations(conversations) {
    try {
      localStorage.setItem(STORAGE_KEYS.CONVERSATIONS, JSON.stringify(conversations));
    } catch (e) {
      console.error('Failed to save conversations to localStorage:', e);
    }
  }

  function getActiveConversation() {
    return state.conversations.find(c => c.id === state.activeConversationId) || null;
  }

  // -------------------------------------------------------------------------
  // 5. Intent and Context Metadata Definitions
  // -------------------------------------------------------------------------
  const INTENT_DESCRIPTIONS = {
    greeting: "User is initiating contact or greeting ConversaAI.",
    farewell: "User is saying goodbye or ending the conversation session.",
    coding_question: "User is seeking code implementations, bug fixes, or architecture scripts.",
    technical_question: "User is asking about system design, databases, RAG, or infrastructure.",
    question: "User is asking an informative or conceptual question.",
    general_information: "User is exploring concepts or requesting general assistance.",
    unknown: "General inquiry."
  };

  // -------------------------------------------------------------------------
  // 6. UI Rendering: Sidebar & Conversation History
  // -------------------------------------------------------------------------
  function renderConversationList(filterQuery = '') {
    const todayList = DOM.historyListToday;
    const prevList = DOM.historyListPrevious;
    
    todayList.innerHTML = '';
    prevList.innerHTML = '';

    const query = filterQuery.trim().toLowerCase();
    const filtered = state.conversations.filter(c => {
      if (!query) return true;
      const matchTitle = (c.title || '').toLowerCase().includes(query);
      const matchMsg = (c.messages || []).some(m => (m.content || '').toLowerCase().includes(query));
      return matchTitle || matchMsg;
    });

    if (filtered.length === 0) {
      todayList.innerHTML = `
        <div style="padding: 12px 8px; font-size: 11px; color: var(--text-muted); text-align: center;">
          ${query ? 'No matching conversations' : 'No chats yet'}
        </div>
      `;
      return;
    }

    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    filtered.forEach(conv => {
      const updatedAt = conv.updated_at ? new Date(conv.updated_at).getTime() : Date.now();
      const isToday = updatedAt >= todayMidnight;
      const targetContainer = isToday ? todayList : prevList;

      const item = document.createElement('div');
      item.className = `history-item ${conv.id === state.activeConversationId ? 'active' : ''}`;
      item.setAttribute('data-id', conv.id);

      item.innerHTML = `
        <div class="history-item-main">
          <i class="fa-regular fa-message history-item-icon"></i>
          <span class="history-item-title" title="${escapeHtml(conv.title || 'Untitled')}">${escapeHtml(conv.title || 'New Conversation')}</span>
        </div>
        <div class="history-item-actions">
          <button type="button" class="btn-item-action action-rename" data-id="${conv.id}" title="Rename conversation">
            <i class="fa-solid fa-pencil"></i>
          </button>
          <button type="button" class="btn-item-action action-delete" data-id="${conv.id}" title="Delete conversation">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      `;

      // Click to activate
      item.addEventListener('click', (e) => {
        if (e.target.closest('.btn-item-action')) return;
        switchConversation(conv.id);
        if (window.innerWidth <= 820) {
          closeMobileSidebar();
        }
      });

      targetContainer.appendChild(item);
    });
  }

  // -------------------------------------------------------------------------
  // 7. UI Rendering: Messages Viewport
  // -------------------------------------------------------------------------
  function renderActiveConversation() {
    const conv = getActiveConversation();

    if (!conv || !conv.messages || conv.messages.length === 0) {
      DOM.welcomeScreen.style.display = 'flex';
      DOM.messagesList.style.display = 'none';
      DOM.messagesList.innerHTML = '';
      resetContextPanel();
      return;
    }

    DOM.welcomeScreen.style.display = 'none';
    DOM.messagesList.style.display = 'flex';
    DOM.messagesList.innerHTML = '';

    conv.messages.forEach((msg, idx) => {
      appendMessageToDOM(msg, idx === conv.messages.length - 1);
    });

    updateContextPanelForConversation(conv);
    scrollToBottom();
  }

  function appendMessageToDOM(msg, isLatest = false) {
    const turn = document.createElement('div');
    const isUser = msg.role === 'user';
    turn.className = `message-turn ${isUser ? 'user-turn' : 'ai-turn'}`;

    const formattedTime = msg.timestamp ? formatTime(msg.timestamp) : formatTime(new Date().toISOString());

    if (isUser) {
      turn.innerHTML = `
        <div class="avatar user-avatar">
          <i class="fa-solid fa-user"></i>
        </div>
        <div class="message-body-wrapper">
          <div class="message-header">
            <span class="sender-name">You</span>
            <span class="timestamp">${formattedTime}</span>
          </div>
          <div class="message-bubble">${escapeHtml(msg.content).replace(/\n/g, '<br>')}</div>
        </div>
      `;
    } else {
      const renderedContent = renderMarkdown(msg.content);
      turn.innerHTML = `
        <div class="avatar ai-avatar">✦</div>
        <div class="message-body-wrapper">
          <div class="message-header">
            <span class="sender-name">ConversaAI</span>
            <span class="timestamp">${formattedTime}</span>
          </div>
          <div class="message-bubble">${renderedContent}</div>
          <div class="message-actions-bar">
            <button type="button" class="btn-msg-tool btn-copy-msg" title="Copy response to clipboard">
              <i class="fa-regular fa-copy"></i>
              <span>Copy</span>
            </button>
            <button type="button" class="btn-msg-tool btn-regenerate-msg" title="Regenerate this response">
              <i class="fa-solid fa-rotate-right"></i>
              <span>Regenerate</span>
            </button>
            <button type="button" class="btn-msg-tool btn-feedback-like" title="Helpful answer">
              <i class="fa-regular fa-thumbs-up"></i>
            </button>
            <button type="button" class="btn-msg-tool btn-feedback-dislike" title="Not helpful">
              <i class="fa-regular fa-thumbs-down"></i>
            </button>
          </div>
        </div>
      `;

      // Bind message action buttons
      const copyBtn = turn.querySelector('.btn-copy-msg');
      copyBtn.addEventListener('click', () => {
        copyToClipboard(msg.content, 'AI response copied to clipboard!');
      });

      const regenBtn = turn.querySelector('.btn-regenerate-msg');
      regenBtn.addEventListener('click', () => {
        regenerateLastResponse();
      });

      const likeBtn = turn.querySelector('.btn-feedback-like');
      const dislikeBtn = turn.querySelector('.btn-feedback-dislike');

      likeBtn.addEventListener('click', () => {
        likeBtn.classList.toggle('active-feedback');
        dislikeBtn.classList.remove('active-dislike');
        showToast('Thanks for your feedback!', 'success');
      });

      dislikeBtn.addEventListener('click', () => {
        dislikeBtn.classList.toggle('active-dislike');
        likeBtn.classList.remove('active-feedback');
        showToast('Feedback noted. We will keep improving!', 'info');
      });
    }

    DOM.messagesList.appendChild(turn);
  }

  // -------------------------------------------------------------------------
  // 8. Context Intelligence Panel Synchronization
  // -------------------------------------------------------------------------
  function updateContextPanelForConversation(conv) {
    if (!conv) {
      resetContextPanel();
      return;
    }

    const messages = conv.messages || [];
    const userMsgs = messages.filter(m => m.role === 'user');
    const aiMsgs = messages.filter(m => m.role === 'assistant');

    DOM.statTotalMessages.textContent = messages.length;
    DOM.statUserMessages.textContent = userMsgs.length;
    DOM.statAiMessages.textContent = aiMsgs.length;

    // Estimate total tokens
    const totalChars = messages.reduce((acc, m) => acc + (m.content ? m.content.length : 0), 0);
    const estimatedTokens = Math.max(Math.round(totalChars / 4), messages.length > 0 ? 12 : 0);
    DOM.statTokens.textContent = estimatedTokens.toLocaleString();

    // Get latest intent & topics from last AI turn or User turn
    let latestIntent = 'general_information';
    let latestTopics = ['AI', 'ConversaAI'];

    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].intent) {
        latestIntent = messages[i].intent;
      }
      if (messages[i].topics && messages[i].topics.length > 0) {
        latestTopics = messages[i].topics;
        break;
      }
    }

    DOM.detectedIntentBadge.textContent = latestIntent;
    DOM.intentDescription.textContent = INTENT_DESCRIPTIONS[latestIntent] || INTENT_DESCRIPTIONS.general_information;

    // Render topics cloud
    DOM.topicsTagsCloud.innerHTML = '';
    latestTopics.forEach(topic => {
      const tag = document.createElement('span');
      tag.className = 'topic-tag';
      tag.textContent = topic;
      DOM.topicsTagsCloud.appendChild(tag);
    });
  }

  function resetContextPanel() {
    DOM.detectedIntentBadge.textContent = 'general_information';
    DOM.intentDescription.textContent = INTENT_DESCRIPTIONS.general_information;
    DOM.intentConfidence.textContent = '100% confidence';
    DOM.statTotalMessages.textContent = '0';
    DOM.statUserMessages.textContent = '0';
    DOM.statAiMessages.textContent = '0';
    DOM.statTokens.textContent = '0';
    DOM.topicsTagsCloud.innerHTML = `
      <span class="topic-tag">AI</span>
      <span class="topic-tag">Gemini</span>
      <span class="topic-tag">Python</span>
    `;
    clearPipelineAnimation();
  }

  function runPipelineAnimation() {
    clearPipelineAnimation();
    const nodes = Array.from(DOM.pipelineNodes);
    let currentStep = 0;

    function step() {
      if (currentStep < nodes.length) {
        nodes.forEach((n, idx) => {
          if (idx === currentStep) {
            n.classList.add('node-active');
          } else if (idx < currentStep) {
            n.classList.add('node-active');
          } else {
            n.classList.remove('node-active');
          }
        });
        currentStep++;
        state.pipelineTimer = setTimeout(step, 240);
      }
    }
    step();
  }

  function clearPipelineAnimation() {
    if (state.pipelineTimer) {
      clearTimeout(state.pipelineTimer);
      state.pipelineTimer = null;
    }
    DOM.pipelineNodes.forEach((node, idx) => {
      if (idx === 0 || idx === DOM.pipelineNodes.length - 1) {
        node.classList.remove('node-active');
      } else {
        node.classList.remove('node-active');
      }
    });
  }

  // -------------------------------------------------------------------------
  // 9. Conversation Management Actions (Create, Switch, Rename, Delete)
  // -------------------------------------------------------------------------
  function createNewConversation(initialTitle = 'New Conversation') {
    const newId = generateUUID();
    const now = new Date().toISOString();
    const newConv = {
      id: newId,
      title: initialTitle,
      created_at: now,
      updated_at: now,
      messages: []
    };

    state.conversations.unshift(newConv);
    state.activeConversationId = newId;
    saveLocalConversations(state.conversations);
    localStorage.setItem(STORAGE_KEYS.ACTIVE_ID, newId);

    renderConversationList();
    renderActiveConversation();
    DOM.messageInput.focus();

    // Async sync with Flask API
    fetch('/api/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversation_id: newId, title: initialTitle })
    }).catch(err => console.log('Backend sync note:', err));

    return newConv;
  }

  function switchConversation(convId) {
    if (state.isGenerating) return;
    state.activeConversationId = convId;
    localStorage.setItem(STORAGE_KEYS.ACTIVE_ID, convId);
    renderConversationList();
    renderActiveConversation();
  }

  function openRenameModal(convId) {
    const conv = state.conversations.find(c => c.id === convId);
    if (!conv) return;
    state.renameTargetId = convId;
    DOM.renameInput.value = conv.title || '';
    DOM.renameModal.style.display = 'flex';
    setTimeout(() => DOM.renameInput.focus(), 50);
  }

  function closeRenameModal() {
    DOM.renameModal.style.display = 'none';
    state.renameTargetId = null;
  }

  function saveRename() {
    const targetId = state.renameTargetId;
    const newTitle = DOM.renameInput.value.trim();
    if (!newTitle || !targetId) {
      closeRenameModal();
      return;
    }

    const conv = state.conversations.find(c => c.id === targetId);
    if (conv) {
      conv.title = newTitle;
      conv.updated_at = new Date().toISOString();
      saveLocalConversations(state.conversations);
      renderConversationList();
      showToast('Conversation renamed.', 'success');

      // Sync with backend
      fetch(`/api/conversations/${targetId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle })
      }).catch(err => console.log('Backend rename sync error:', err));
    }
    closeRenameModal();
  }

  function deleteConversation(convId) {
    const idx = state.conversations.findIndex(c => c.id === convId);
    if (idx === -1) return;

    state.conversations.splice(idx, 1);
    saveLocalConversations(state.conversations);

    if (state.activeConversationId === convId) {
      if (state.conversations.length > 0) {
        state.activeConversationId = state.conversations[0].id;
      } else {
        createNewConversation();
        return;
      }
    }

    renderConversationList();
    renderActiveConversation();
    showToast('Conversation deleted.', 'info');

    // Sync with backend
    fetch(`/api/conversations/${convId}`, {
      method: 'DELETE'
    }).catch(err => console.log('Backend delete sync error:', err));
  }

  function clearCurrentConversation() {
    const conv = getActiveConversation();
    if (!conv) return;
    if (conv.messages.length === 0) return;

    if (confirm('Are you sure you want to clear all messages in this chat?')) {
      conv.messages = [];
      conv.updated_at = new Date().toISOString();
      saveLocalConversations(state.conversations);
      renderActiveConversation();
      renderConversationList();
      showToast('Conversation cleared.', 'info');
    }
  }

  function clearAllConversations() {
    if (confirm('Are you sure you want to delete ALL conversation history?')) {
      state.conversations = [];
      saveLocalConversations([]);
      createNewConversation();
      DOM.settingsModal.style.display = 'none';
      showToast('All conversation history cleared.', 'info');
    }
  }

  // -------------------------------------------------------------------------
  // 10. Sending Messages & Gemini Communication
  // -------------------------------------------------------------------------
  async function sendMessage(textOverride = null) {
    if (state.isGenerating) return;

    const rawMessage = textOverride !== null ? textOverride : DOM.messageInput.value;
    const messageText = (rawMessage || '').trim();

    if (!messageText) return;

    let conv = getActiveConversation();
    if (!conv) {
      conv = createNewConversation();
    }

    const conversationId = conv.id;
    const nowIso = new Date().toISOString();

    // 1. Add user message locally
    const userMsgObj = {
      id: generateUUID(),
      role: 'user',
      content: messageText,
      timestamp: nowIso
    };

    conv.messages.push(userMsgObj);
    conv.updated_at = nowIso;

    // Auto title if first message
    if (conv.messages.length <= 2 && (conv.title === 'New Conversation' || !conv.title)) {
      conv.title = messageText.slice(0, 32) + (messageText.length > 32 ? '...' : '');
    }

    saveLocalConversations(state.conversations);

    // 2. Clear input & reset heights
    DOM.messageInput.value = '';
    updateComposerHeight();
    updateCharCounter();

    // 3. Render UI updates
    DOM.welcomeScreen.style.display = 'none';
    DOM.messagesList.style.display = 'flex';
    appendMessageToDOM(userMsgObj, true);
    renderConversationList();
    scrollToBottom();

    // 4. Set Generating State
    setGeneratingState(true);
    runPipelineAnimation();

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: messageText,
          conversation_id: conversationId
        })
      });

      if (!response.ok) {
        const errorJson = await response.json().catch(() => ({}));
        throw new Error(errorJson.error || `Server responded with ${response.status}`);
      }

      const data = await response.json();
      const aiReply = data.response || "I received your message, but didn't have an answer.";
      const detectedIntent = data.intent || 'general_information';
      const detectedTopics = data.topics || ['AI'];

      // 5. Append AI message
      const aiMsgObj = {
        id: generateUUID(),
        role: 'assistant',
        content: aiReply,
        timestamp: data.timestamp || new Date().toISOString(),
        intent: detectedIntent,
        topics: detectedTopics
      };

      conv.messages.push(aiMsgObj);
      conv.updated_at = new Date().toISOString();
      saveLocalConversations(state.conversations);

      appendMessageToDOM(aiMsgObj, true);
      updateContextPanelForConversation(conv);
      renderConversationList();
      scrollToBottom();

    } catch (err) {
      console.error('Chat API Error:', err);
      const errorMsgObj = {
        id: generateUUID(),
        role: 'assistant',
        content: `⚠️ **Error Processing Request**\n\nSomething went wrong while contacting the AI service: *${escapeHtml(err.message)}*\n\nPlease check your backend connection or Gemini API key and try again.`,
        timestamp: new Date().toISOString(),
        intent: 'unknown',
        topics: ['Error']
      };

      conv.messages.push(errorMsgObj);
      saveLocalConversations(state.conversations);
      appendMessageToDOM(errorMsgObj, true);
      scrollToBottom();
      showToast('Error sending message. Please try again.', 'error');
    } finally {
      setGeneratingState(false);
    }
  }

  async function regenerateLastResponse() {
    if (state.isGenerating) return;
    const conv = getActiveConversation();
    if (!conv || !conv.messages || conv.messages.length === 0) return;

    // Pop the last assistant message if present
    if (conv.messages[conv.messages.length - 1].role === 'assistant') {
      conv.messages.pop();
      saveLocalConversations(state.conversations);
      renderActiveConversation();
    }

    setGeneratingState(true);
    runPipelineAnimation();

    try {
      const response = await fetch('/api/chat/regenerate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversation_id: conv.id })
      });

      if (!response.ok) {
        throw new Error('Failed to regenerate response');
      }

      const data = await response.json();
      const aiReply = data.response;
      const aiMsgObj = {
        id: generateUUID(),
        role: 'assistant',
        content: aiReply,
        timestamp: data.timestamp || new Date().toISOString(),
        intent: data.intent || 'general_information',
        topics: data.topics || ['AI']
      };

      conv.messages.push(aiMsgObj);
      saveLocalConversations(state.conversations);

      appendMessageToDOM(aiMsgObj, true);
      updateContextPanelForConversation(conv);
      scrollToBottom();
      showToast('Response regenerated.', 'success');

    } catch (err) {
      console.error('Regenerate Error:', err);
      showToast('Failed to regenerate response.', 'error');
    } finally {
      setGeneratingState(false);
    }
  }

  function setGeneratingState(isBusy) {
    state.isGenerating = isBusy;
    DOM.btnSendMessage.disabled = isBusy;
    DOM.messageInput.disabled = isBusy;

    if (isBusy) {
      DOM.thinkingIndicator.style.display = 'flex';
      DOM.sendIcon.className = 'fa-solid fa-spinner fa-spin';
      scrollToBottom();
    } else {
      DOM.thinkingIndicator.style.display = 'none';
      DOM.sendIcon.className = 'fa-solid fa-paper-plane';
      DOM.messageInput.focus();
    }
  }

  // -------------------------------------------------------------------------
  // 11. Theme & Layout Toggle Controls
  // -------------------------------------------------------------------------
  function setTheme(newTheme) {
    state.theme = newTheme;
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem(STORAGE_KEYS.THEME, newTheme);

    if (newTheme === 'light') {
      DOM.themeIcon.className = 'fa-solid fa-sun';
      DOM.modalLightBtn.classList.add('active');
      DOM.modalDarkBtn.classList.remove('active');
      updateHighlightTheme('light');
    } else {
      DOM.themeIcon.className = 'fa-solid fa-moon';
      DOM.modalDarkBtn.classList.add('active');
      DOM.modalLightBtn.classList.remove('active');
      updateHighlightTheme('dark');
    }
  }

  function toggleTheme() {
    setTheme(state.theme === 'dark' ? 'light' : 'dark');
  }

  function updateHighlightTheme(theme) {
    const hljsTheme = document.getElementById('hljs-theme');
    if (hljsTheme) {
      hljsTheme.href = theme === 'light'
        ? 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css'
        : 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/atom-one-dark.min.css';
    }
  }

  function toggleContextPanel() {
    state.isContextOpen = !state.isContextOpen;
    DOM.appLayout.classList.toggle('context-collapsed', !state.isContextOpen);
    DOM.appLayout.classList.toggle('context-open', state.isContextOpen);
    localStorage.setItem(STORAGE_KEYS.CONTEXT_PANEL, state.isContextOpen ? 'true' : 'false');
  }

  function openMobileSidebar() {
    DOM.sidebarLeft.classList.add('sidebar-open');
    DOM.sidebarOverlay.classList.add('active');
  }

  function closeMobileSidebar() {
    DOM.sidebarLeft.classList.remove('sidebar-open');
    DOM.sidebarOverlay.classList.remove('active');
  }

  // -------------------------------------------------------------------------
  // 12. Utilities & Event Handlers
  // -------------------------------------------------------------------------
  function updateComposerHeight() {
    const el = DOM.messageInput;
    el.style.height = 'auto';
    const newHeight = Math.min(el.scrollHeight, 160);
    el.style.height = `${newHeight}px`;
  }

  function updateCharCounter() {
    const length = DOM.messageInput.value.length;
    DOM.charCounter.textContent = `${length} / 8000`;
  }

  function scrollToBottom() {
    setTimeout(() => {
      DOM.messagesViewport.scrollTop = DOM.messagesViewport.scrollHeight;
    }, 50);
  }

  function formatTime(isoString) {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  }

  function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  function copyToClipboard(text, successMsg = 'Copied to clipboard!') {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => {
        showToast(successMsg, 'success');
      }).catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      document.execCommand('copy');
      showToast(successMsg, 'success');
    } catch (err) {
      showToast('Failed to copy text', 'error');
    }
    document.body.removeChild(textArea);
  }

  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconClass = 'fa-solid fa-circle-info';
    if (type === 'success') iconClass = 'fa-solid fa-circle-check';
    if (type === 'error') iconClass = 'fa-solid fa-triangle-exclamation';

    toast.innerHTML = `
      <i class="${iconClass}"></i>
      <span>${escapeHtml(message)}</span>
    `;

    DOM.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(12px)';
      toast.style.transition = 'all 0.25s ease';
      setTimeout(() => toast.remove(), 250);
    }, 2800);
  }

  // Check Backend and Gemini Connectivity
  async function checkBackendHealth() {
    try {
      const res = await fetch('/api/health');
      if (res.ok) {
        const data = await res.json();
        if (data.gemini === 'connected') {
          DOM.connectionStatusText.textContent = 'Gemini Connected';
          DOM.connectionStatusPill.style.display = 'flex';
          if (data.model) {
            DOM.headerModelBadge.textContent = data.model;
            DOM.contextModelName.textContent = data.model;
          }
        } else {
          DOM.connectionStatusText.textContent = 'AI Key Pending';
          DOM.headerModelBadge.textContent = 'Key Required';
        }
      }
    } catch (err) {
      console.log('Backend health polling info:', err);
      DOM.connectionStatusText.textContent = 'Offline Mode';
    }
  }

  // -------------------------------------------------------------------------
  // 13. Event Listeners Setup
  // -------------------------------------------------------------------------
  function setupEventListeners() {
    // Composer input events
    DOM.messageInput.addEventListener('input', () => {
      updateComposerHeight();
      updateCharCounter();
    });

    DOM.messageInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });

    DOM.chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      sendMessage();
    });

    // Suggestion Cards
    DOM.suggestionCards.forEach(card => {
      card.addEventListener('click', () => {
        const prompt = card.getAttribute('data-prompt');
        if (prompt) {
          sendMessage(prompt);
        }
      });
    });

    // Code Copy delegate on message viewport
    DOM.messagesViewport.addEventListener('click', (e) => {
      const copyCodeBtn = e.target.closest('.btn-copy-code');
      if (copyCodeBtn) {
        const encodedCode = copyCodeBtn.getAttribute('data-code');
        if (encodedCode) {
          const rawCode = decodeURIComponent(encodedCode);
          copyToClipboard(rawCode, 'Code copied to clipboard!');
          const span = copyCodeBtn.querySelector('span');
          if (span) {
            span.textContent = 'Copied!';
            setTimeout(() => { span.textContent = 'Copy Code'; }, 2000);
          }
        }
      }

      // Action: Rename in history list
      const renameBtn = e.target.closest('.action-rename');
      if (renameBtn) {
        e.stopPropagation();
        const convId = renameBtn.getAttribute('data-id');
        openRenameModal(convId);
      }

      // Action: Delete in history list
      const deleteBtn = e.target.closest('.action-delete');
      if (deleteBtn) {
        e.stopPropagation();
        const convId = deleteBtn.getAttribute('data-id');
        deleteConversation(convId);
      }
    });

    // Left Sidebar Conversation actions
    DOM.conversationsContainer.addEventListener('click', (e) => {
      const renameBtn = e.target.closest('.action-rename');
      if (renameBtn) {
        e.stopPropagation();
        const convId = renameBtn.getAttribute('data-id');
        openRenameModal(convId);
        return;
      }
      const deleteBtn = e.target.closest('.action-delete');
      if (deleteBtn) {
        e.stopPropagation();
        const convId = deleteBtn.getAttribute('data-id');
        deleteConversation(convId);
      }
    });

    // Top Controls
    DOM.btnNewConversation.addEventListener('click', () => createNewConversation());
    DOM.btnHeaderNewChat.addEventListener('click', () => createNewConversation());
    DOM.btnHeaderClearChat.addEventListener('click', () => clearCurrentConversation());
    DOM.btnThemeToggle.addEventListener('click', () => toggleTheme());
    DOM.btnToggleContext.addEventListener('click', () => toggleContextPanel());
    DOM.btnCloseContext.addEventListener('click', () => toggleContextPanel());

    // Search Conversation Input
    DOM.conversationSearchInput.addEventListener('input', (e) => {
      const val = e.target.value;
      DOM.btnClearSearch.style.display = val ? 'block' : 'none';
      renderConversationList(val);
    });

    DOM.btnClearSearch.addEventListener('click', () => {
      DOM.conversationSearchInput.value = '';
      DOM.btnClearSearch.style.display = 'none';
      renderConversationList('');
    });

    // Attachment & Voice placeholders
    DOM.btnAttachment.addEventListener('click', () => {
      showToast('Attachment upload will be supported in upcoming multimodal updates.', 'info');
    });

    DOM.btnVoiceInput.addEventListener('click', () => {
      showToast('Voice input is initialized and ready.', 'info');
    });

    // Mobile Drawer
    DOM.btnMobileMenu.addEventListener('click', () => openMobileSidebar());
    DOM.sidebarOverlay.addEventListener('click', () => closeMobileSidebar());

    // Modals
    DOM.btnOpenSettings.addEventListener('click', () => {
      DOM.settingsModal.style.display = 'flex';
    });
    DOM.btnSidebarSettings.addEventListener('click', () => {
      DOM.settingsModal.style.display = 'flex';
    });
    DOM.btnCloseSettingsModal.addEventListener('click', () => {
      DOM.settingsModal.style.display = 'none';
    });
    DOM.btnSaveSettings.addEventListener('click', () => {
      DOM.settingsModal.style.display = 'none';
    });

    DOM.modalDarkBtn.addEventListener('click', () => setTheme('dark'));
    DOM.modalLightBtn.addEventListener('click', () => setTheme('light'));
    DOM.btnClearAllHistory.addEventListener('click', () => clearAllConversations());

    // Rename Modal
    DOM.btnCloseRenameModal.addEventListener('click', () => closeRenameModal());
    DOM.btnCancelRename.addEventListener('click', () => closeRenameModal());
    DOM.btnConfirmRename.addEventListener('click', () => saveRename());
    DOM.renameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveRename();
      if (e.key === 'Escape') closeRenameModal();
    });

    // Global Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      // Ctrl + N: New Conversation
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        createNewConversation();
      }
      // Ctrl + B: Toggle Context Sidebar
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleContextPanel();
      }
      // Escape: Close Modals
      if (e.key === 'Escape') {
        DOM.settingsModal.style.display = 'none';
        closeRenameModal();
      }
    });
  }

  // -------------------------------------------------------------------------
  // 14. Application Initialization
  // -------------------------------------------------------------------------
  function init() {
    initMarkdownRenderer();

    // Theme initialization
    const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME) || 'dark';
    setTheme(savedTheme);

    // Context Panel visibility
    const savedContextVisible = localStorage.getItem(STORAGE_KEYS.CONTEXT_PANEL);
    if (savedContextVisible === 'false' || window.innerWidth <= 1100) {
      state.isContextOpen = false;
      DOM.appLayout.classList.add('context-collapsed');
    }

    // Load conversations from localStorage
    state.conversations = loadLocalConversations();
    const savedActiveId = localStorage.getItem(STORAGE_KEYS.ACTIVE_ID);

    if (savedActiveId && state.conversations.some(c => c.id === savedActiveId)) {
      state.activeConversationId = savedActiveId;
    } else if (state.conversations.length > 0) {
      state.activeConversationId = state.conversations[0].id;
    } else {
      createNewConversation();
    }

    renderConversationList();
    renderActiveConversation();
    setupEventListeners();
    checkBackendHealth();

    console.log('ConversaAI frontend initialized successfully.');
  }

  // Boot on DOMContentLoaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
