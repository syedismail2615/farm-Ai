# Final demonstration workflow

## Readiness check

The current workspace has no original KCC CSV, processed records, FAISS artifacts, or Watsonx credentials. It can demonstrate the interface, API status, persistence, and safe missing-data fallback. It **cannot honestly demonstrate a real retrieved KCC answer or a live Granite answer yet**.

Before an academic demo that includes retrieval/Granite:

1. Obtain authorization to use the original KCC dataset and place it at `backend/data/raw/raw_kcc.csv`.
2. Install the optional AI requirements, run the processor, build the FAISS index, and run the ten-query evaluator.
3. Review the returned sources and answer behavior with an agricultural domain reviewer; do not report unverified similarity as accuracy.
4. Configure Watsonx credentials/project/region in backend environment variables and verify a real request.
5. Confirm the target browser has microphone permission, speech recognition, and an installed voice for the selected locale. Use HTTPS or localhost.

## Presentation sequence

1. Open `http://127.0.0.1:8765` and introduce the dashboard.
2. Navigate through the ten sections and call out sample/demo labels.
3. Open **AI Farmer Assistant**, select a response language and **Offline retrieval**.
4. Enter a test question that the evaluator has confirmed is present/relevant in the prepared KCC dataset. Show the retrieved answer, source records, similarity, and fallback status.
5. Switch to **Online Granite AI** (or **Automatic**) and submit the same question. Only show a live response if the configured service returns one.
6. Compare offline source text with the separately labeled online explanation. Explain that similarity is not an accuracy score.
7. Select a supported voice locale, press **Speak**, review/edit the transcript, then submit it.
8. Press **Listen** on an answer; demonstrate pause/resume/stop if supported. Do not auto-play.
9. Open **Conversation history** and show the stored test conversation. Use a disposable test database/account.
10. Demonstrate graceful error handling in a separate test instance: no dataset/index should produce an explicit fallback; an unavailable API should display a connection error. Do not stop or delete data from a shared/production instance.

## If prerequisites are unavailable during presentation

Show the explicit missing-data/online-not-configured status, explain why no real answer is returned, and use the Phase 5/6 test reports as evidence. Do not describe frontend demo responses as FAISS results, do not claim a live Granite connection, and do not claim a deployed system.
