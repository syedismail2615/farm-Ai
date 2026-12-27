(function () {
  "use strict";

  var UI = window.KisanUI;
  var content = window.KisanContent;
  var API_BASE_URL = String(window.KISAN_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
  var API_TIMEOUT_MS = 12000;
  var STORAGE_KEY = "kisansaathi-demo-history-v1";
  var state = {
    sessions: [],
    activeId: null,
    mode: "auto",
    demoOnly: false,
    category: "All",
    apiConnected: false,
    retrievalAvailable: false,
    onlineAiConfigured: false,
    remoteFaqs: [],
    remoteFaqTotal: 0,
    chatPending: false
  };
  var pageNames = {
    home: "Dashboard", assistant: "AI Farmer Assistant", diseases: "Crop diseases",
    pests: "Pest management", fertilizer: "Fertilizer guidance", schemes: "Government schemes",
    search: "Search questions", history: "Conversation history", support: "Feedback & support", about: "About project"
  };
  var currentPage = "home";
  var searchRequestNumber = 0;
  var recognition = null;
  var recognitionActive = false;
  var recognitionHadResult = false;
  var recognitionErrorMessage = "";
  var recognitionPrefix = "";
  var recognitionTranscript = "";
  var speechVoices = [];
  var speechState = "idle";
  var speechToken = 0;
  var activeSpeechIndex = null;
  var activeSpeechSessionId = null;
  var welcomeText = {
    en: "Hello! I can search Kisan Call Centre records for relevant agricultural information. Offline mode shows retrieved source answers; online mode can add a Granite response when configured. This is not a substitute for local expert advice.",
    hi: "नमस्ते! मैं कृषि जानकारी के लिए किसान कॉल सेंटर के रिकॉर्ड खोज सकता हूँ। ऑफ़लाइन मोड स्रोत उत्तर दिखाता है; कॉन्फ़िगर होने पर ऑनलाइन मोड Granite का जवाब भी दे सकता है। यह स्थानीय विशेषज्ञ की सलाह का विकल्प नहीं है।",
    kn: "ನಮಸ್ಕಾರ! ಕೃಷಿ ಮಾಹಿತಿಗಾಗಿ ಕಿಸಾನ್ ಕಾಲ್ ಸೆಂಟರ್ ದಾಖಲೆಗಳನ್ನು ಹುಡುಕಬಹುದು. ಆಫ್‌ಲೈನ್ ಮೋಡ್ ಮೂಲ ಉತ್ತರಗಳನ್ನು ತೋರಿಸುತ್ತದೆ; ಕಾನ್ಫಿಗರ್ ಮಾಡಿದಾಗ ಆನ್‌ಲೈನ್ ಮೋಡ್ Granite ಉತ್ತರವನ್ನು ನೀಡಬಹುದು. ಇದು ಸ್ಥಳೀಯ ತಜ್ಞರ ಸಲಹೆಗೆ ಬದಲಿಯಲ್ಲ."
  };

  function icon(name, size) { return UI.icon(name, size); }
  function escapeHTML(value) { return UI.escapeHTML(value); }
  function el(id) { return document.getElementById(id); }
  function activeSession() { return state.sessions.find(function (session) { return session.id === state.activeId; }) || null; }

  function getRecognitionConstructor() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }

  function speechPlaybackAvailable() {
    return Boolean(
      window.speechSynthesis &&
      typeof window.speechSynthesis.speak === "function" &&
      typeof window.SpeechSynthesisUtterance === "function"
    );
  }

  function voiceLanguageName(locale) {
    return {
      "en-US": "English",
      "hi-IN": "Hindi",
      "te-IN": "Telugu",
      "ta-IN": "Tamil",
      "kn-IN": "Kannada",
      "mr-IN": "Marathi"
    }[locale] || locale;
  }

  function setVoiceInputStatus(message, kind) {
    var status = el("voiceInputStatus");
    status.textContent = message;
    status.classList.toggle("is-listening", kind === "listening");
    status.classList.toggle("is-error", kind === "error");
  }

  function setSpeechStatus(message, nextState) {
    speechState = nextState;
    el("speechStatusLabel").textContent = message;
    updateSpeechControls();
  }

  function updateSpeechControls() {
    var supported = speechPlaybackAvailable();
    document.querySelectorAll("[data-speech-action]").forEach(function (button) {
      var action = button.dataset.speechAction;
      var index = Number(button.dataset.speechIndex);
      var session = activeSession();
      var thisAnswerIsActive = index === activeSpeechIndex &&
        session && session.id === activeSpeechSessionId;
      var synthesis = window.speechSynthesis;
      var actionSupported = action === "pause"
        ? Boolean(synthesis && typeof synthesis.pause === "function")
        : action === "resume"
          ? Boolean(synthesis && typeof synthesis.resume === "function")
          : action === "stop"
            ? Boolean(synthesis && typeof synthesis.cancel === "function")
            : true;
      button.disabled = !supported || !actionSupported || (
        action === "pause" ? !thisAnswerIsActive || speechState !== "speaking" :
        action === "resume" ? !thisAnswerIsActive || speechState !== "paused" :
        action === "stop" ? !thisAnswerIsActive || (speechState !== "speaking" && speechState !== "paused") :
        false
      );
      button.setAttribute(
        "aria-pressed",
        action === "speak" && thisAnswerIsActive && speechState === "speaking" ? "true" : "false"
      );
    });
  }

  function updateSpeechVoices() {
    if (!speechPlaybackAvailable()) {
      speechVoices = [];
      el("speechVoiceSelect").innerHTML = '<option value="">Unavailable</option>';
      el("speechVoiceSelect").disabled = true;
      el("speechRateSelect").disabled = true;
      updateSpeechControls();
      return;
    }

    var voiceEnumerationFailed = false;
    try {
      speechVoices = window.speechSynthesis.getVoices();
      if (!Array.isArray(speechVoices)) {
        speechVoices = [];
        voiceEnumerationFailed = true;
      }
    } catch (error) {
      speechVoices = [];
      voiceEnumerationFailed = true;
    }
    var selectedVoice = el("speechVoiceSelect").value;
    var languagePrefix = el("voiceLanguageSelect").value.slice(0, 2).toLowerCase();
    var matchingVoices = speechVoices.filter(function (voice) {
      return String(voice.lang || "").replace("_", "-").slice(0, 2).toLowerCase() === languagePrefix;
    });
    el("speechVoiceSelect").innerHTML = '<option value="">Browser default</option>' +
      matchingVoices.map(function (voice) {
        var voiceId = voice.voiceURI || voice.name + "|" + voice.lang;
        return '<option value="' + escapeHTML(voiceId) + '">' +
          escapeHTML(voice.name + " (" + voice.lang + ")") + "</option>";
      }).join("");
    if (matchingVoices.some(function (voice) {
      return (voice.voiceURI || voice.name + "|" + voice.lang) === selectedVoice;
    })) {
      el("speechVoiceSelect").value = selectedVoice;
    } else {
      el("speechVoiceSelect").value = "";
    }
    el("speechVoiceSelect").disabled = false;
    el("speechRateSelect").disabled = false;

    var locale = el("voiceLanguageSelect").value;
    var localeNote = voiceEnumerationFailed
      ? "Installed voices could not be listed; the browser may use its default voice."
      : matchingVoices.length
      ? matchingVoices.length + " installed " + voiceLanguageName(locale) +
        " voice" + (matchingVoices.length === 1 ? "" : "s") + " available. Browser support varies."
      : "No installed " + voiceLanguageName(locale) +
        " voice is listed; the browser may use its default voice.";
    if (!getRecognitionConstructor()) {
      localeNote += " Speech recognition is unavailable here; you can still type.";
    }
    el("voiceCapabilitiesNote").textContent = localeNote +
      " Recognition audio may use the browser's service. API responses follow the response-language setting above.";
    updateSpeechControls();
  }

  function initializeVoiceControls() {
    var Recognition = getRecognitionConstructor();
    el("voiceInputButton").disabled = !Recognition;
    if (!Recognition) {
      setVoiceInputStatus(
        "Speech recognition is not supported in this browser. Type your question instead.",
        "error"
      );
    }
    updateSpeechVoices();
    if (speechPlaybackAvailable()) {
      if (typeof window.speechSynthesis.addEventListener === "function") {
        window.speechSynthesis.addEventListener("voiceschanged", updateSpeechVoices);
      } else {
        window.speechSynthesis.onvoiceschanged = updateSpeechVoices;
      }
    } else {
      setSpeechStatus("Speech playback is unavailable here; answer text remains available.", "idle");
    }
  }

  function recognitionErrorText(errorCode) {
    if (errorCode === "not-allowed" || errorCode === "service-not-allowed") {
      return "Microphone access was denied. Allow microphone access in browser settings, or type your question.";
    }
    if (errorCode === "no-speech") {
      return "No speech detected. Try speaking clearly, or type your question.";
    }
    if (errorCode === "audio-capture") {
      return "No microphone is available. Check the microphone connection, or type your question.";
    }
    if (errorCode === "language-not-supported") {
      return "Speech recognition does not support this language in your browser. Try another language or type.";
    }
    if (errorCode === "network") {
      return "The browser speech service is unavailable. Check your connection, or type your question.";
    }
    if (errorCode === "aborted") {
      return "Voice input stopped. You can try again or type your question.";
    }
    return "Voice input could not start. Check microphone permission or type your question.";
  }

  function startVoiceInput() {
    if (recognitionActive && recognition) {
      try {
        recognition.stop();
        setVoiceInputStatus("Stopping voice input…", "listening");
      } catch (error) {
        setVoiceInputStatus("Could not stop voice input. You can continue typing.", "error");
      }
      return;
    }

    var Recognition = getRecognitionConstructor();
    if (!Recognition) {
      el("voiceInputButton").disabled = true;
      setVoiceInputStatus(
        "Speech recognition is not supported in this browser. Type your question instead.",
        "error"
      );
      return;
    }
    if (state.chatPending) return;

    try {
      stopSpeech();
      recognition = new Recognition();
      recognition.lang = el("voiceLanguageSelect").value;
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognitionPrefix = el("chatInput").value.trim();
      recognitionTranscript = "";
      recognitionHadResult = false;
      recognitionErrorMessage = "";
      recognitionActive = true;

      recognition.onstart = function () {
        recognitionActive = true;
        el("voiceInputButton").classList.add("is-listening");
        el("voiceInputButton").setAttribute("aria-pressed", "true");
        el("voiceInputButton").setAttribute("aria-label", "Stop voice input");
        el("voiceButtonText").textContent = "Stop listening";
        setVoiceInputStatus("Listening in " + voiceLanguageName(recognition.lang) + "…", "listening");
      };
      recognition.onresult = function (event) {
        var finalParts = [];
        var interimParts = [];
        for (var index = 0; index < event.results.length; index += 1) {
          var result = event.results[index];
          var transcript = result[0] && result[0].transcript || "";
          (result.isFinal ? finalParts : interimParts).push(transcript);
        }
        recognitionTranscript = finalParts.join(" ").trim();
        var transcriptText = [recognitionTranscript, interimParts.join(" ").trim()]
          .filter(Boolean).join(" ").trim();
        if (!transcriptText) return;
        recognitionHadResult = true;
        var combinedText = [recognitionPrefix, transcriptText].filter(Boolean).join(" ");
        var exceedsLimit = combinedText.length > 500;
        el("chatInput").value = combinedText.slice(0, 500);
        updateCharCount();
        setVoiceInputStatus(
          exceedsLimit
            ? "Text reached the 500-character limit. Review or edit it before sending."
            : recognitionTranscript
              ? "Speech recognized. Review or edit the text before sending."
              : "Hearing speech… review the text before sending.",
          "listening"
        );
      };
      recognition.onerror = function (event) {
        recognitionErrorMessage = recognitionErrorText(event.error);
        setVoiceInputStatus(recognitionErrorMessage, "error");
      };
      recognition.onend = function () {
        recognitionActive = false;
        el("voiceInputButton").classList.remove("is-listening");
        el("voiceInputButton").setAttribute("aria-pressed", "false");
        el("voiceInputButton").setAttribute("aria-label", "Start voice input");
        el("voiceButtonText").textContent = "Speak";
        if (recognitionErrorMessage) {
          setVoiceInputStatus(recognitionErrorMessage, "error");
        } else if (recognitionHadResult) {
          setVoiceInputStatus("Speech captured. Review or edit the text before sending.", "");
        } else {
          setVoiceInputStatus("No clear speech detected. Try again or type your question.", "error");
        }
      };
      setVoiceInputStatus("Starting microphone…", "listening");
      recognition.start();
    } catch (error) {
      recognitionActive = false;
      el("voiceInputButton").classList.remove("is-listening");
      el("voiceInputButton").setAttribute("aria-pressed", "false");
      el("voiceInputButton").setAttribute("aria-label", "Start voice input");
      el("voiceButtonText").textContent = "Speak";
      setVoiceInputStatus(
        error && error.name === "NotAllowedError"
          ? recognitionErrorText("not-allowed")
          : "Voice input could not start. Check microphone permission or type your question.",
        "error"
      );
    }
  }

  function speakAnswer(index) {
    if (!speechPlaybackAvailable()) {
      setSpeechStatus("Speech playback is unavailable here; answer text remains available.", "idle");
      return;
    }
    var session = activeSession();
    var answers = session
      ? session.messages.filter(function (message) { return message.role === "assistant"; })
      : [];
    var message = answers[index];
    if (!message) return;
    var text = String(message.onlineAnswer || message.text || message.offlineAnswer || "").trim();
    if (!text) {
      setSpeechStatus("There is no answer text to read aloud.", "idle");
      return;
    }

    var token = ++speechToken;
    try {
      window.speechSynthesis.cancel();
      activeSpeechIndex = index;
      var utterance = new window.SpeechSynthesisUtterance(text);
      utterance.lang = el("voiceLanguageSelect").value;
      utterance.rate = Number(el("speechRateSelect").value);
      activeSpeechSessionId = session.id;
      var selectedVoiceId = el("speechVoiceSelect").value;
      if (selectedVoiceId) {
        utterance.voice = speechVoices.find(function (voice) {
          return (voice.voiceURI || voice.name + "|" + voice.lang) === selectedVoiceId;
        }) || null;
      }
      utterance.onstart = function () {
        if (token === speechToken) setSpeechStatus("Reading the answer aloud.", "speaking");
      };
      utterance.onend = function () {
        if (token === speechToken) {
          activeSpeechIndex = null;
          activeSpeechSessionId = null;
          setSpeechStatus("Answer playback finished.", "idle");
        }
      };
      utterance.onerror = function (event) {
        if (token !== speechToken) return;
        activeSpeechIndex = null;
        activeSpeechSessionId = null;
        setSpeechStatus(
          event.error === "canceled" || event.error === "interrupted"
            ? "Answer playback stopped."
            : "Answer playback failed. Try another browser voice; the answer text is still available.",
          "idle"
        );
      };
      setSpeechStatus("Starting answer playback…", "speaking");
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      activeSpeechIndex = null;
      activeSpeechSessionId = null;
      setSpeechStatus("Answer playback could not start. The answer text is still available.", "idle");
    }
  }

  function pauseSpeech() {
    if (!speechPlaybackAvailable() || speechState !== "speaking") return;
    try {
      window.speechSynthesis.pause();
      setSpeechStatus("Answer playback paused.", "paused");
    } catch (error) {
      setSpeechStatus("Could not pause answer playback in this browser.", "speaking");
    }
  }

  function resumeSpeech() {
    if (!speechPlaybackAvailable() || speechState !== "paused") return;
    try {
      window.speechSynthesis.resume();
      setSpeechStatus("Reading the answer aloud.", "speaking");
    } catch (error) {
      setSpeechStatus("Could not resume answer playback in this browser.", "paused");
    }
  }

  function stopSpeech() {
    if (!speechPlaybackAvailable() || typeof window.speechSynthesis.cancel !== "function" || speechState === "idle") return;
    speechToken += 1;
    try {
      window.speechSynthesis.cancel();
    } catch (error) {
      setSpeechStatus("Could not stop answer playback in this browser.", speechState);
      return;
    }
    activeSpeechIndex = null;
    activeSpeechSessionId = null;
    setSpeechStatus("Answer playback stopped.", "idle");
  }

  async function apiRequest(path, options) {
    var controller = new AbortController();
    var timeoutMs = options && options.timeoutMs || API_TIMEOUT_MS;
    var timeout = window.setTimeout(function () { controller.abort(); }, timeoutMs);
    var fetchOptions = Object.assign({}, options || {});
    delete fetchOptions.timeoutMs;
    var requestOptions = Object.assign({}, fetchOptions, {
      signal: controller.signal,
      headers: Object.assign({ "Content-Type": "application/json" }, options && options.headers || {})
    });
    try {
      var response = await fetch(API_BASE_URL + path, requestOptions);
      var data = null;
      if (response.status !== 204) {
        try { data = await response.json(); } catch (error) {
          throw new Error("The API returned an unreadable response. Check that the backend is running.");
        }
      }
      if (!response.ok) {
        var detail = data && data.detail;
        var message = typeof detail === "string" ? detail : "Request failed with HTTP " + response.status + ".";
        throw new Error(message);
      }
      return data;
    } catch (error) {
      if (error.name === "AbortError") {
        throw new Error("The API request timed out. Check that the local backend is responsive.");
      }
      if (error instanceof TypeError) {
        throw new Error("Could not reach the local API at " + API_BASE_URL + ". Start the FastAPI backend and check CORS settings.");
      }
      throw error;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function setApiStatus(connected) {
    state.apiConnected = connected;
    var label = connected ? "LOCAL API READY" : "API UNAVAILABLE";
    el("apiStatusLabel").textContent = label;
    el("apiStatusBadge").classList.toggle("api-status-online", connected);
    el("apiStatusBadge").classList.toggle("api-status-offline", !connected);
    el("chatStatusLabel").textContent = connected
      ? (state.retrievalAvailable ? "FAISS retrieval ready" : "Local API · index not ready")
      : "Local API unavailable";
    el("chatStatusDot").classList.toggle("status-offline", !connected);
    el("connectionLabel").textContent = state.demoOnly
      ? "Frontend demo"
      : connected ? "Online API" : "API unavailable";
    el("connectionToggle").classList.toggle("is-offline", state.demoOnly || !connected);
    updateModeLabels();
  }

  function setMode(mode) {
    state.mode = mode;
    el("chatModeSelect").value = mode;
    updateModeLabels();
    el("searchIntro").textContent = state.demoOnly
      ? "Filter the local demonstration question set."
      : "Search questions from the processed Kisan Call Centre dataset.";
    el("librarySearchInput").placeholder = state.demoOnly
      ? "Search sample questions"
      : "Search the processed KCC dataset";
    el("librarySearchInput").setAttribute(
      "aria-label",
      state.demoOnly ? "Search sample questions" : "Search processed KCC questions"
    );
    el("searchResultNote").textContent = state.demoOnly
      ? "Sample content · Not professional advice"
      : "Source dataset only · No AI";
  }

  function updateModeLabels() {
    el("connectionLabel").textContent = state.demoOnly
      ? "Frontend demo"
      : state.apiConnected ? "AI API" : "API unavailable";
    el("connectionToggle").classList.toggle("is-offline", state.demoOnly || !state.apiConnected);
    el("composerNote").textContent = state.demoOnly
      ? "Mock replies stay in this browser"
      : state.apiConnected ? "Question text sent only to your local API" : "Start the local API to send";
  }

  function fromApiMessage(message) {
    return {
      role: message.role,
      text: message.content,
      mode: message.response_mode,
      language: message.language,
      timestamp: message.created_at,
      offlineAnswer: message.offline_answer,
      onlineAnswer: message.online_answer,
      sources: message.sources || [],
      confidence: message.confidence,
      fallbackStatus: message.fallback_status,
      error: null
    };
  }

  function fromApiSummary(summary) {
    return {
      id: summary.id,
      title: summary.title,
      updatedAt: summary.updated_at,
      createdAt: summary.created_at,
      language: summary.language,
      mode: summary.response_mode,
      message_count: summary.message_count,
      source: "api",
      messages: []
    };
  }

  async function refreshApiHistory() {
    if (!state.apiConnected) return;
    var result = await apiRequest("/api/history?limit=100");
    var localSessions = state.sessions.filter(function (session) { return session.source !== "api"; });
    var remoteSessions = result.items.map(fromApiSummary);
    var activeRemote = state.sessions.find(function (session) { return session.id === state.activeId && session.source === "api"; });
    if (activeRemote) {
      var replacement = remoteSessions.find(function (session) { return session.id === activeRemote.id; });
      if (replacement) {
        replacement.messages = activeRemote.messages;
        replacement.title = activeRemote.title || replacement.title;
      }
    }
    state.sessions = remoteSessions.concat(localSessions).slice(0, 50);
    if (state.activeId && !state.sessions.some(function (session) { return session.id === state.activeId; })) {
      state.activeId = null;
    }
    persistState();
    renderDashboard();
    renderChatRecent();
    if (currentPage === "history") renderHistory();
  }

  async function initializeBackend() {
    try {
      var health = await apiRequest("/api/health");
      state.retrievalAvailable = health.retrieval_available;
      state.onlineAiConfigured = health.online_ai_configured;
      setApiStatus(true);
      var results = await Promise.allSettled([
        apiRequest("/api/languages"),
        refreshApiHistory()
      ]);
      if (results[0].status === "fulfilled") {
        var languages = results[0].value.items;
        el("languageSelect").innerHTML = languages.map(function (language) {
          return '<option value="' + escapeHTML(language.code) + '">' + escapeHTML(language.native_name) + "</option>";
        }).join("");
        renderChat();
      } else {
        UI.toast(results[0].reason.message, "error");
      }
      if (results[1].status === "rejected") UI.toast(results[1].reason.message, "error");
      renderSearchFilters();
      renderSearch();
      if (currentPage === "search") loadSearchResults();
      if (!state.retrievalAvailable) {
        UI.toast("The FAISS index is not ready. Add raw_kcc.csv, process it, and build the index.", "error");
      }
      if (!state.onlineAiConfigured) {
        UI.toast("Online Granite is not configured. Automatic mode will use offline retrieval when available.", "error");
      }
    } catch (error) {
      setApiStatus(false);
    }
  }

  function loadState() {
    try {
      var stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        var parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          state.sessions = parsed.filter(function (session) {
            return session && typeof session.id === "string" && Array.isArray(session.messages);
          }).map(function (session) {
            session.source = "local";
            return session;
          }).slice(0, 30);
        }
      }
      if (state.sessions.length) state.activeId = state.sessions[0].id;
    } catch (error) {
      UI.toast("Local chat history could not be loaded in this browser.", "error");
    }
  }

  function persistState() {
    try {
      var localSessions = state.sessions.filter(function (session) { return session.source !== "api"; });
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(localSessions.slice(0, 30)));
    } catch (error) {
      UI.toast("Could not save chat history. Check your browser storage settings.", "error");
    }
  }

  function navigateTo(page) {
    if (!pageNames[page]) return;
    if (page !== "assistant") stopSpeech();
    currentPage = page;
    document.querySelectorAll(".page-view").forEach(function (section) {
      section.classList.toggle("active", section.id === "page-" + page);
    });
    document.querySelectorAll(".nav-link[data-page]").forEach(function (link) {
      var selected = link.dataset.page === page;
      link.classList.toggle("active", selected);
      if (selected) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    el("pageBreadcrumb").textContent = pageNames[page];
    document.title = pageNames[page] + " | KisanSaathi";
    closeMobileMenu();
    if (page === "history") {
      renderHistory();
      if (state.apiConnected) refreshApiHistory().catch(function (error) { UI.toast(error.message, "error"); });
    }
    if (page === "assistant") { renderChat(); renderChatRecent(); }
    if (page === "home") renderDashboard();
    if (page === "search") loadSearchResults();
  }

  function closeMobileMenu() {
    document.body.classList.remove("sidebar-open");
    el("menuToggle").setAttribute("aria-expanded", "false");
    el("menuToggle").setAttribute("aria-label", "Open navigation");
  }

  function goToAssistant(question) {
    navigateTo("assistant");
    if (question) {
      el("chatInput").value = question;
      updateCharCount();
      submitQuestion(question);
    } else {
      el("chatInput").focus();
    }
  }

  function renderServices() {
    el("serviceGrid").innerHTML = content.services.map(function (service) {
      return '<button class="service-card" type="button" data-page="' + service.page + '">' +
        '<span class="service-icon icon-' + service.color + '">' + icon(service.icon) + '</span>' +
        '<span class="service-copy"><strong>' + escapeHTML(service.title) + '</strong><span>' + escapeHTML(service.description) + '</span><span class="service-open">Explore ' + icon("arrow-right", 15) + '</span></span></button>';
    }).join("");
  }

  function renderQuestions() {
    el("popularQuestions").innerHTML = content.questions.slice(0, 4).map(function (item) {
      return '<button type="button" class="question-row" data-ask="' + escapeHTML(item.question) + '"><span class="question-row-icon">' + icon(item.icon, 16) + '</span><span>' + escapeHTML(item.question) + '</span>' + icon("chevron", 15) + '</button>';
    }).join("");
    el("suggestionQuestions").innerHTML = content.questions.slice(0, 3).map(function (item) {
      return '<button type="button" class="suggestion-chip" data-ask="' + escapeHTML(item.question) + '">' + escapeHTML(item.question) + '</button>';
    }).join("");
  }

  function recentUserMessage(session) {
    var last = session.messages.filter(function (message) { return message.role === "user"; }).slice(-1)[0];
    return last ? last.text : session.title || "New demonstration conversation";
  }

  function renderDashboard() {
    var recent = state.sessions.filter(function (session) {
      return session.source === "api" ? session.message_count > 0 : session.messages.length > 0;
    }).slice(0, 4);
    el("recentQueries").innerHTML = recent.length ? recent.map(function (session) {
      return '<button class="recent-row" type="button" data-open-session="' + escapeHTML(session.id) + '"><span class="recent-icon">' + icon("message", 16) + '</span><span class="recent-copy"><strong>' + escapeHTML(recentUserMessage(session)) + '</strong><small>' + UI.relativeDate(session.updatedAt) + '</small></span>' + icon("arrow-right", 15) + '</button>';
    }).join("") : '<div class="recent-empty"><span>' + icon("history", 18) + '</span><span>Your local demo questions will show up here.</span></div>';
  }

  function renderCards(targetId, items) {
    el(targetId).innerHTML = items.map(function (item) {
      return '<article class="module-card"><div class="module-card-head"><span class="module-icon icon-' + item.color + '">' + icon(item.icon) + '</span><span class="module-subtitle">' + escapeHTML(item.subtitle) + '</span></div><h2>' + escapeHTML(item.title) + '</h2><ul>' + item.items.map(function (line) { return '<li>' + escapeHTML(line) + '</li>'; }).join("") + '</ul><span class="module-demo">' + icon("info", 14) + ' Sample checklist</span></article>';
    }).join("");
  }

  function answerFor(question, language) {
    var text = question.toLowerCase();
    var kind = text.match(/pest|insect|bug|कीट|ಕೀಟ/) ? "pest" :
      text.match(/fertili|soil|nutrient|उर्वरक|मिट्टी|ಗೊಬ್ಬರ|ಮಣ್ಣು/) ? "fertilizer" :
      text.match(/scheme|government|subsid|योजना|सरकार|ಯೋಜನೆ|ಸರ್ಕಾರ/) ? "scheme" :
      text.match(/crop|leaf|plant|disease|spot|wilting|फसल|पौध|ರೋಗ|ಬೆಳೆ|ಸಸ್ಯ/) ? "crop" : "general";
    var response = content.response[language] || content.response.en;
    return response[kind];
  }

  function newSession() {
    var session = { id: "chat-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7), title: "", updatedAt: Date.now(), messages: [], source: state.demoOnly ? "local" : "api" };
    state.sessions.unshift(session);
    state.activeId = session.id;
    return session;
  }

  function addMessage(session, role, text, mode) {
    session.messages.push({ role: role, text: text, mode: mode || state.mode, timestamp: Date.now() });
    session.updatedAt = Date.now();
    if (role === "user" && !session.title) session.title = text.slice(0, 72);
    session.message_count = session.messages.length;
    state.sessions.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    state.sessions = state.sessions.slice(0, 30);
    persistState();
  }

  function renderChat() {
    var language = el("languageSelect").value;
    var session = activeSession();
    if (speechState !== "idle" && (!session || session.id !== activeSpeechSessionId)) stopSpeech();
    var messages = session ? session.messages : [];
    var assistantIndex = 0;
    var html = '<div class="chat-message assistant-message"><span class="message-avatar">' + icon("spark", 15) + '</span><div class="message-main"><div class="message-meta"><strong>KisanSaathi</strong><span>' + (state.demoOnly ? "Frontend demo" : "KCC retrieval assistant") + '</span></div><div class="message-bubble">' + escapeHTML(welcomeText[language] || welcomeText.en) + '</div></div></div>';
    messages.forEach(function (message) {
      var user = message.role === "user";
      var errorMessage = message.role === "error";
      var answerIndex = assistantIndex;
      if (!user && !errorMessage) assistantIndex += 1;
      html += '<div class="chat-message ' + (user ? "user-message" : "assistant-message") + (errorMessage ? " api-error-message" : "") + '">' +
        (user ? "" : '<span class="message-avatar">' + icon("spark", 15) + '</span>') +
        '<div class="message-main">' +
        (user ? "" : '<div class="message-meta"><strong>' + (errorMessage ? "Request error" : "KisanSaathi") + '</strong><span>' + escapeHTML(message.mode || "auto") + '</span></div>') +
        (user || errorMessage ? '<div class="message-bubble">' + escapeHTML(message.text) + '</div>' : renderAnswerContent(message)) +
        '<div class="message-foot"><span class="message-time">' + UI.relativeDate(message.timestamp) + '</span>' +
        (user || errorMessage ? "" : renderAssistantActions(answerIndex)) +
        '</div></div></div>';
    });
    el("chatMessages").innerHTML = html;
    el("chatMessages").scrollTop = el("chatMessages").scrollHeight;
    el("chatModeSelect").value = state.mode;
    updateSpeechControls();
  }

  function renderAssistantActions(index) {
    return '<div class="answer-actions">' +
      '<button class="copy-answer" type="button" data-copy="' + index + '">' + icon("copy", 13) + ' Copy</button>' +
      '<button class="answer-audio-button" type="button" data-speech-action="speak" data-speech-index="' + index + '" aria-label="Listen to answer">' + icon("volume", 13) + ' Listen</button>' +
      '<button class="answer-audio-button" type="button" data-speech-action="pause" data-speech-index="' + index + '" aria-label="Pause answer audio">' + icon("pause", 13) + ' Pause</button>' +
      '<button class="answer-audio-button" type="button" data-speech-action="resume" data-speech-index="' + index + '" aria-label="Resume answer audio">' + icon("play", 13) + ' Resume</button>' +
      '<button class="answer-audio-button" type="button" data-speech-action="stop" data-speech-index="' + index + '" aria-label="Stop answer audio">' + icon("stop", 13) + ' Stop</button>' +
      '</div>';
  }

  function renderAnswerContent(message) {
    var sections = "";
    var selectedMode = message.mode || state.mode;
    if (message.offlineAnswer) {
      sections += '<section class="answer-section"><h3>' + icon("book", 14) + ' Offline answer</h3><p>' + escapeHTML(message.offlineAnswer) + '</p><small>FAISS retrieval · Source text, not generated advice</small></section>';
    }
    if (selectedMode !== "offline") {
      var onlineText = message.onlineAnswer
        ? '<p>' + escapeHTML(message.onlineAnswer) + '</p><small>IBM Granite · AI-generated from retrieved KCC context</small>'
        : '<p class="answer-unavailable">' + escapeHTML(message.error || "No online AI answer was returned for this request.") + '</p>';
      sections += '<section class="answer-section online-answer"><h3>' + icon("spark", 14) + ' Online AI answer</h3>' + onlineText + '</section>';
    }
    if (!sections) sections = '<div class="message-bubble">' + escapeHTML(message.text || "") + '</div>';
    var sources = Array.isArray(message.sources) ? message.sources : [];
    if (sources.length) {
      sections += '<details class="source-records"><summary>Retrieved source records (' + sources.length + ')' +
        (Number.isFinite(message.confidence) ? ' · confidence ' + Math.round(message.confidence * 100) + '%' : "") +
        '</summary>' + sources.map(function (source, index) {
          return '<article class="source-record"><strong>Source ' + (index + 1) + ' · similarity ' + Math.round(source.similarity * 100) + '%</strong><p><b>Question:</b> ' + escapeHTML(source.question) + '</p><p><b>Answer:</b> ' + escapeHTML(source.answer) + '</p></article>';
        }).join("") + '</details>';
    }
    if (message.fallbackStatus) sections += '<small class="fallback-status">Status: ' + escapeHTML(message.fallbackStatus) + '</small>';
    return '<div class="answer-content">' + sections + '</div>';
  }

  async function submitQuestion(value) {
    var question = String(value || el("chatInput").value).trim();
    if (!question) {
      el("chatInput").focus();
      return;
    }
    if (question.length > 500) {
      UI.toast("Please keep your question under 500 characters.", "error");
      return;
    }
    if (state.chatPending) return;
    if (recognitionActive && recognition) {
      try { recognition.stop(); } catch (error) {
        setVoiceInputStatus("Voice input could not be stopped cleanly; you can continue typing.", "error");
      }
    }
    if (!state.demoOnly && !state.apiConnected) {
      UI.toast("The local API is unavailable. Start the backend or switch to frontend demo mode.", "error");
      el("chatInput").focus();
      return;
    }
    var session = activeSession();
    if (session && ((state.demoOnly && session.source === "api") || (!state.demoOnly && session.source !== "api"))) {
      session = null;
    }
    session = session || newSession();
    var selectedMode = state.mode;
    addMessage(session, "user", question, selectedMode);
    el("chatInput").value = "";
    updateCharCount();
    renderChat();
    renderChatRecent();
    var messages = el("chatMessages");
    var loading = document.createElement("div");
    loading.className = "chat-message assistant-message loading-message";
    loading.innerHTML = '<span class="message-avatar">' + icon("spark", 15) + '</span><div class="message-main"><div class="message-bubble typing-bubble"><span></span><span></span><span></span></div></div>';
    messages.appendChild(loading);
    messages.scrollTop = messages.scrollHeight;
    state.chatPending = true;
    el("chatInput").disabled = true;
    el("chatForm").querySelector(".send-button").disabled = true;
    el("voiceInputButton").disabled = true;
    try {
      var language = el("languageSelect").value;
      if (state.demoOnly) {
        await new Promise(function (resolve) { window.setTimeout(resolve, 500); });
        var offlineResponse = content.response[language] || content.response.en;
        var sampleAnswer = offlineResponse.opening + "\n\n" + answerFor(question, language) + "\n\n" + offlineResponse.note;
        addMessage(session, "assistant", sampleAnswer, selectedMode);
      } else {
        var result = await apiRequest("/api/chat", {
          timeoutMs: 120000,
          method: "POST",
          body: JSON.stringify({
            query: question,
            session_id: session.source === "api" && !session.id.startsWith("chat-") ? session.id : undefined,
            language: language,
            response_mode: selectedMode
          })
        });
        var previousSessionId = session.id;
        session.id = result.session_id;
        if (state.activeId === previousSessionId) state.activeId = result.session_id;
        session.source = "api";
        session.updatedAt = result.created_at;
        session.language = result.language;
        session.mode = result.response_mode;
        var assistantMessage = {
          role: "assistant",
          text: result.answer,
          mode: result.response_mode,
          language: result.language,
          timestamp: result.created_at,
          offlineAnswer: result.offline_answer,
          onlineAnswer: result.online_answer,
          sources: result.sources || [],
          confidence: result.confidence,
          fallbackStatus: result.fallback_status,
          error: result.error
        };
        session.messages.push(assistantMessage);
        session.message_count = session.messages.length;
        session.updatedAt = result.created_at;
        persistState();
        if (result.error) UI.toast(result.error, "error");
        if (!result.dataset_available) UI.toast("No source dataset is loaded; the answer explains this limitation.", "error");
      }
    } catch (error) {
      if (session.source === "api" && session.id.startsWith("chat-")) session.source = "local";
      addMessage(session, "error", error.message, selectedMode);
      UI.toast(error.message, "error");
    } finally {
      loading.remove();
      state.chatPending = false;
      el("chatInput").disabled = false;
      el("chatForm").querySelector(".send-button").disabled = false;
      el("voiceInputButton").disabled = !getRecognitionConstructor();
      updateCharCount();
      renderChat();
      renderChatRecent();
      renderDashboard();
      if (currentPage === "history") renderHistory();
    }
  }

  function renderChatRecent() {
    var sessions = state.sessions.filter(function (session) {
      return session.source === "api" ? session.message_count > 0 : session.messages.length > 0;
    }).slice(0, 4);
    el("chatRecentList").innerHTML = sessions.length ? sessions.map(function (session) {
      return '<button class="mini-history-row" type="button" data-open-session="' + escapeHTML(session.id) + '"><span>' + escapeHTML(recentUserMessage(session)) + '</span><small>' + UI.relativeDate(session.updatedAt) + '</small></button>';
    }).join("") : '<p class="mini-history-empty">No saved demo chats yet.</p>';
  }

  function renderHistory() {
    var sessions = state.sessions.filter(function (session) {
      return session.source === "api" ? session.message_count > 0 : session.messages.length > 0;
    });
    el("historyList").innerHTML = sessions.map(function (session) {
      var count = session.source === "api" ? Math.floor((session.message_count || 0) / 2) : session.messages.filter(function (message) { return message.role === "user"; }).length;
      return '<button class="history-card" type="button" data-open-session="' + escapeHTML(session.id) + '"><span class="history-card-icon">' + icon("message", 19) + '</span><span class="history-card-copy"><strong>' + escapeHTML(session.title || recentUserMessage(session)) + '</strong><small>' + count + (count === 1 ? " question" : " questions") + ' · ' + UI.relativeDate(session.updatedAt) + '</small></span><span class="history-card-open">Open chat ' + icon("arrow-right", 15) + '</span></button>';
    }).join("");
    el("historyEmpty").classList.toggle("hidden", sessions.length > 0);
    el("historyList").classList.toggle("hidden", sessions.length === 0);
  }

  function renderSearchFilters() {
    var categories = state.demoOnly
      ? ["All"].concat(Array.from(new Set(content.questions.map(function (item) { return item.category; }))))
      : ["All"];
    if (!categories.includes(state.category)) state.category = "All";
    el("searchFilters").innerHTML = categories.map(function (category) {
      return '<button type="button" class="filter-chip' + (category === state.category ? " selected" : "") + '" data-category="' + escapeHTML(category) + '">' + escapeHTML(category) + '</button>';
    }).join("");
  }

  function renderSearch() {
    var query = el("librarySearchInput").value.trim().toLowerCase();
    var matches = !state.demoOnly && state.apiConnected
      ? state.remoteFaqs
      : content.questions.filter(function (item) {
        var textMatch = (item.question + " " + item.category).toLowerCase().includes(query);
        return textMatch && (state.category === "All" || item.category === state.category);
      });
    el("faqResults").innerHTML = matches.map(function (item) {
      return '<button class="faq-card" type="button" data-ask="' + escapeHTML(item.question) + '"><span class="faq-icon">' + icon(item.icon || "leaf") + '</span><span class="faq-card-copy"><strong>' + escapeHTML(item.question) + '</strong><small>' + escapeHTML(item.category || (state.demoOnly ? "Sample question" : "KCC dataset")) + '</small></span><span class="faq-card-ask">Ask <span>' + icon("arrow-right", 15) + '</span></span></button>';
    }).join("");
    var apiSearch = !state.demoOnly && state.apiConnected;
    var total = apiSearch ? state.remoteFaqTotal : matches.length;
    el("searchResultCount").textContent = total + (total === 1 ? " question" : " questions") + (apiSearch ? " in KCC dataset" : " · sample data");
    el("searchEmpty").classList.toggle("hidden", matches.length > 0);
    el("faqResults").classList.toggle("hidden", matches.length === 0);
  }

  async function loadSearchResults() {
    if (state.demoOnly || !state.apiConnected) {
      renderSearch();
      return;
    }
    var requestNumber = ++searchRequestNumber;
    var query = el("librarySearchInput").value.trim();
    try {
      var result = await apiRequest("/api/agriculture/faqs?limit=50" + (query ? "&q=" + encodeURIComponent(query) : ""));
      if (requestNumber !== searchRequestNumber) return;
      state.remoteFaqs = result.items;
      state.remoteFaqTotal = result.total;
      renderSearch();
    } catch (error) {
      if (requestNumber !== searchRequestNumber) return;
      state.remoteFaqs = [];
      state.remoteFaqTotal = 0;
      renderSearch();
      UI.toast(error.message, "error");
    }
  }

  function updateCharCount() { el("charCount").textContent = el("chatInput").value.length + " / 500"; }

  async function openSession(sessionId) {
    var session = state.sessions.find(function (item) { return item.id === sessionId; });
    if (!session) return;
    state.activeId = sessionId;
    persistState();
    navigateTo("assistant");
    if (session.source === "api" && state.apiConnected) {
      try {
        var detail = await apiRequest("/api/history/" + encodeURIComponent(sessionId));
        session.messages = detail.messages.map(fromApiMessage);
        session.title = detail.title;
        session.updatedAt = detail.updated_at;
        session.message_count = detail.message_count;
        el("languageSelect").value = detail.language;
        renderChatRecent();
      } catch (error) {
        UI.toast(error.message, "error");
      }
    }
    renderChat();
    renderChatRecent();
  }

  function copyAnswer(index) {
    var session = activeSession();
    var message = session && session.messages.filter(function (item) { return item.role === "assistant"; })[index];
    if (!message) return;
    function fallbackCopy() {
      var field = document.createElement("textarea");
      field.value = message.text;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      var copied = false;
      try { copied = document.execCommand("copy"); } catch (error) { copied = false; }
      field.remove();
      if (copied) UI.toast("Answer copied to clipboard.");
      else UI.toast("Could not copy the answer in this browser.", "error");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(message.text).then(function () { UI.toast("Answer copied to clipboard."); }).catch(fallbackCopy);
    } else fallbackCopy();
  }

  function bindEvents() {
    document.addEventListener("click", function (event) {
      var pageButton = event.target.closest("[data-page]");
      if (pageButton) {
        event.preventDefault();
        navigateTo(pageButton.dataset.page);
        return;
      }
      var askButton = event.target.closest("[data-ask]");
      if (askButton) { goToAssistant(askButton.dataset.ask); return; }
      var openButton = event.target.closest("[data-open-session]");
      if (openButton) { openSession(openButton.dataset.openSession); return; }
      var copyButton = event.target.closest("[data-copy]");
      if (copyButton) { copyAnswer(Number(copyButton.dataset.copy)); return; }
      var speechButton = event.target.closest("[data-speech-action]");
      if (speechButton) {
        var speechAction = speechButton.dataset.speechAction;
        if (speechAction === "speak") speakAnswer(Number(speechButton.dataset.speechIndex));
        else if (speechAction === "pause") pauseSpeech();
        else if (speechAction === "resume") resumeSpeech();
        else if (speechAction === "stop") stopSpeech();
        return;
      }
      var categoryButton = event.target.closest("[data-category]");
      if (categoryButton) {
        state.category = categoryButton.dataset.category;
        renderSearchFilters();
        renderSearch();
      }
    });

    el("menuToggle").addEventListener("click", function () {
      var open = !document.body.classList.contains("sidebar-open");
      document.body.classList.toggle("sidebar-open", open);
      el("menuToggle").setAttribute("aria-expanded", open ? "true" : "false");
      el("menuToggle").setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    });
    el("sidebarScrim").addEventListener("click", closeMobileMenu);

    el("dashboardSearch").addEventListener("submit", function (event) {
      event.preventDefault();
      var query = el("dashboardSearchInput").value.trim();
      if (!query) { el("dashboardSearchInput").focus(); return; }
      goToAssistant(query);
    });

    el("librarySearchForm").addEventListener("submit", function (event) { event.preventDefault(); loadSearchResults(); });
    el("librarySearchInput").addEventListener("input", function () {
      window.clearTimeout(state.searchTimer);
      state.searchTimer = window.setTimeout(loadSearchResults, 280);
    });
    el("chatForm").addEventListener("submit", function (event) { event.preventDefault(); submitQuestion(); });
    el("voiceInputButton").addEventListener("click", startVoiceInput);
    el("chatInput").addEventListener("input", updateCharCount);
    el("chatInput").addEventListener("keydown", function (event) {
      if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); submitQuestion(); }
    });
    el("languageSelect").addEventListener("change", renderChat);
    el("voiceLanguageSelect").addEventListener("change", function () {
      if (recognitionActive && recognition) {
        try { recognition.stop(); } catch (error) {
          setVoiceInputStatus("Could not stop voice input after changing languages.", "error");
        }
      }
      stopSpeech();
      updateSpeechVoices();
      setVoiceInputStatus(
        "Speech language set to " + voiceLanguageName(el("voiceLanguageSelect").value) +
        ". Review the transcript; API replies follow the response language setting.",
        ""
      );
    });
    ["speechVoiceSelect", "speechRateSelect"].forEach(function (id) {
      el(id).addEventListener("change", function () {
        el("speechStatusLabel").textContent = speechState === "idle"
          ? "Voice settings saved. Audio plays only when you choose Listen."
          : "Settings apply next time; current answer playback continues.";
      });
    });

    function toggleDemoMode() {
      state.demoOnly = !state.demoOnly;
      state.category = "All";
      updateModeLabels();
      renderSearchFilters();
      renderChat();
      renderSearch();
      if (currentPage === "search") loadSearchResults();
      UI.toast(state.demoOnly ? "Frontend-only demonstration mode selected." : "KCC retrieval API mode selected.");
    }
    el("connectionToggle").addEventListener("click", toggleDemoMode);
    el("chatModeSelect").addEventListener("change", function () {
      setMode(el("chatModeSelect").value);
      if (currentPage === "search") loadSearchResults();
    });

    el("clearChat").addEventListener("click", function () {
      var session = activeSession();
      if (session && session.messages.length) {
        if (!window.confirm("Start a new conversation? This chat will remain in your local history.")) return;
        stopSpeech();
        state.activeId = null;
      }
      el("chatInput").value = "";
      updateCharCount();
      renderChat();
      renderChatRecent();
      UI.toast("Ready for a new conversation.");
    });

    el("clearHistory").addEventListener("click", function () {
      if (!state.sessions.some(function (session) {
        return session.source === "api" ? session.message_count > 0 : session.messages.length > 0;
      })) {
        UI.toast("There is no conversation history to clear.");
        return;
      }
      if (!window.confirm("Clear all saved conversations from this browser and local backend?")) return;
      var deleteRemoteHistory = async function () {
        var clearButton = el("clearHistory");
        clearButton.disabled = true;
        try {
          while (state.apiConnected) {
            var page = await apiRequest("/api/history?limit=100");
            if (!page.items.length) break;
            for (var index = 0; index < page.items.length; index += 1) {
              await apiRequest("/api/history/" + encodeURIComponent(page.items[index].id), { method: "DELETE" });
            }
          }
          state.sessions = [];
          state.activeId = null;
          persistState();
          renderHistory();
          renderChatRecent();
          renderDashboard();
          UI.toast("Conversation history cleared.");
        } catch (error) {
          UI.toast(error.message, "error");
          if (state.apiConnected) refreshApiHistory().catch(function (refreshError) { UI.toast(refreshError.message, "error"); });
        } finally {
          clearButton.disabled = false;
        }
      };
      deleteRemoteHistory();
    });

    el("feedbackForm").addEventListener("submit", async function (event) {
      event.preventDefault();
      var topic = el("feedbackTopic").value;
      var message = el("feedbackMessage").value.trim();
      el("topicError").textContent = topic ? "" : "Please choose a topic.";
      el("messageError").textContent = message ? "" : "Please enter a message.";
      el("feedbackTopic").classList.toggle("input-invalid", !topic);
      el("feedbackMessage").classList.toggle("input-invalid", !message);
      if (!topic || !message) { UI.toast("Please complete the required fields.", "error"); return; }
      if (!el("feedbackForm").reportValidity()) return;
      if (!state.apiConnected) {
        UI.toast("The local API is unavailable. Start the backend to submit feedback.", "error");
        return;
      }
      var submitButton = el("feedbackForm").querySelector('button[type="submit"]');
      submitButton.disabled = true;
      try {
        await apiRequest("/api/feedback", {
          method: "POST",
          body: JSON.stringify({
            name: el("feedbackName").value.trim() || null,
            email: el("feedbackEmail").value.trim() || null,
            topic: topic,
            message: message
          })
        });
        el("feedbackForm").reset();
        UI.toast("Feedback saved in the local backend.");
      } catch (error) {
        UI.toast(error.message, "error");
      } finally {
        submitButton.disabled = false;
      }
    });
    el("feedbackTopic").addEventListener("change", function () {
      el("feedbackTopic").classList.remove("input-invalid");
      el("topicError").textContent = "";
    });
    el("feedbackMessage").addEventListener("input", function () {
      if (el("feedbackMessage").value.trim()) {
        el("feedbackMessage").classList.remove("input-invalid");
        el("messageError").textContent = "";
      }
    });

    window.addEventListener("hashchange", function () {
      var page = window.location.hash.slice(1);
      if (pageNames[page]) navigateTo(page);
    });
  }

  function init() {
    loadState();
    renderServices();
    renderQuestions();
    renderCards("diseaseGrid", content.diseases);
    renderCards("pestGrid", content.pests);
    renderCards("fertilizerGrid", content.fertilizer);
    renderCards("schemeGrid", content.schemes);
    renderSearchFilters();
    renderSearch();
    renderDashboard();
    renderChat();
    initializeVoiceControls();
    renderChatRecent();
    el("todayDate").textContent = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date());
    setMode(state.mode);
    setApiStatus(false);
    bindEvents();
    var initialPage = window.location.hash.slice(1);
    if (pageNames[initialPage]) navigateTo(initialPage);
    initializeBackend();
  }

  init();
})();
