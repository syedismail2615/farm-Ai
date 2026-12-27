# Kisan Call Centre Query Assistant — Phase 5 Test Report

## Test environment and scope

- Windows, Python 3.12.0, project virtual environment.
- Frontend exercised in the integrated browser at desktop, tablet, and mobile viewport sizes.
- Live API checks used a temporary SQLite database in the session directory. The existing `backend/data/kcc.db` was not used.
- No application source code was changed during this test phase.
- Status meanings: **PASS** = observed behavior met the test expectation; **FAIL** = observed behavior did not; **BLOCKED** = prerequisites were missing; **NOT RUN** = deliberately not exercised or not verifiable in this environment.

## Frontend and backend tests

| Test ID | Module | Scenario | Expected result | Actual result | Status | Issue details |
|---|---|---|---|---|---|---|
| FE-01 | Dashboard | Load home dashboard and render its cards, questions, and recent activity | Dashboard loads with usable content | Dashboard heading, service cards, sample questions, and recent activity rendered | PASS | — |
| FE-02 | Navigation | Visit all ten main sections | Each route activates a populated section | All ten sections activated and rendered a heading and content | PASS | — |
| FE-03 | Search | Filter demonstration questions by text and category; then search for no match | Matching results and an empty state are shown | “soil” returned two sample questions; category selection worked; an unmatched query showed the empty state | PASS | Demo-mode sample content only |
| FE-04 | Dashboard search | Submit a dashboard query through the assistant | Query reaches the local API and a response is displayed | Query reached `/api/chat`; backend returned the explicit missing-dataset fallback | PASS | No real agricultural answer was possible |
| FE-05 | Chat and modes | Submit an offline query and an automatic-mode query | Results render; unavailable retrieval/AI are explained | Offline answer displayed `dataset_missing`; automatic mode showed the offline fallback and no online answer | PASS | Dataset and Granite were unavailable |
| FE-06 | Language selectors | Change response language and inspect voice locales | Available options work and language selection updates the UI | API response languages `en`, `hi`, `kn` loaded; Hindi/Kannada/English greetings changed; all six requested voice locale options were present | PASS | API response languages remain limited to three |
| FE-07 | History | Load history and open a conversation | A selected conversation and its messages load | History listed entries; opening the newest test conversation loaded its messages and answer | PASS | Existing browser history was not cleared |
| FE-08 | History | Use the “Clear history” action | History is cleared after confirmation | Not exercised because it would delete existing browser/backend history | NOT RUN | Destructive operation intentionally avoided |
| FE-09 | Feedback | Submit blank/invalid and valid feedback | Required fields and email validation work; valid feedback is saved | Blank fields displayed errors; malformed email was invalid; valid feedback returned success, reset the form, and persisted in the isolated test database | PASS | Test records were isolated from the existing database |
| FE-10 | Answer actions | Copy an answer and cancel “New conversation” | Copy works; cancel preserves the active conversation | Clipboard was stubbed and received the answer; dismissing confirmation retained the conversation | PASS | Clipboard control was tested with a browser stub |
| FE-11 | Responsive layout | Check desktop/tablet/mobile widths | Layout fits without horizontal overflow | No overflow at nominal widths 1280, 768, or 375 px | PASS | — |
| FE-12 | Responsive layout | Check a narrow 320 px viewport | No horizontal overflow | Document width was 320 px while available client width was 305 px; 15 px overflow was observed | FAIL | `html` and `body` have `min-width: 320px`; see `frontend/css/styles.css` |
| FE-13 | API unavailable UI | Stop API, reload frontend, and submit a question | Clear connection error; no false success | UI showed “API UNAVAILABLE” and a start-backend message; no new message was added | PASS | — |
| FE-14 | Browser runtime | Navigate all sections and run tested interactions | No uncaught JavaScript errors | No page errors observed during the navigation pass | PASS | Does not prove every browser/device combination is error-free |
| BE-01 | Startup and health | Start FastAPI and request `/api/health` | API starts and reports database status | Startup succeeded; health returned `status=ok`, `database=ok`, dataset/retrieval/Granite all unavailable | PASS | Readiness correctly reflects missing AI prerequisites |
| BE-02 | API documentation | Open Swagger and inspect route schema | Swagger and requested routes are available | `/docs` returned HTTP 200; automated OpenAPI test confirmed required routes | PASS | — |
| BE-03 | Validation | Submit blank query and unsupported language | Invalid requests return validation errors | Both requests returned HTTP 422; automated tests also covered invalid/missing session behavior | PASS | — |
| BE-04 | Chat/history | Create a chat, fetch detail, and delete the controlled test conversation | Chat persists, detail has messages, delete succeeds | Chat returned the explicit fallback; history contained user/assistant messages; delete returned 204 and subsequent lookup returned 404 | PASS | Test used the isolated SQLite database |
| BE-05 | Feedback storage | Submit valid feedback and inspect database | Feedback is validated and persisted | API returned 201; two controlled test rows were present in the isolated database | PASS | No records were written to the existing project database |
| BE-06 | FAQ search | Query FAQs without a source dataset | Empty result is returned without fabricated records | `/api/agriculture/faqs?q=aphid` returned HTTP 200, zero results, `dataset_available=false`; fixture test verified filtering with a supplied record | PASS | Live corpus filtering cannot be assessed without data |
| BE-07 | CORS | Send preflight from configured and unlisted origins | Configured origin is allowed; unlisted origin is rejected | Configured frontend origin received HTTP 200 and allow-origin header; unlisted origin received HTTP 400 | PASS | — |
| BE-08 | Error/timeout handling | Exercise an API request timeout or a slow backend response | Frontend reports timeout without hanging | No controlled timeout/slow-response test was run | NOT RUN | API-unavailable behavior was tested separately |
| BE-09 | Automated tests | Compile backend and run test suite | Compilation succeeds and existing tests pass | `compileall` succeeded; `pytest backend\tests -q`: **13 passed**, one Starlette/httpx deprecation warning | PASS | Warning: Starlette `TestClient` currently uses deprecated httpx integration |

## Dataset, AI/ML, and requested-query tests

| Test ID | Module | Scenario | Expected result | Actual result | Status | Issue details |
|---|---|---|---|---|---|---|
| AI-01 | CSV preprocessing | Clean fixture rows, handle missing values/duplicates, preserve metadata | Valid records are exported without invented data | Fixture tests verified whitespace cleaning, missing-row skip, duplicate removal, metadata preservation, missing-file/column rejection, and overwrite protection | PASS | Synthetic fixtures only |
| AI-02 | CSV preprocessing | Process the configured original `raw_kcc.csv` | Produce cleaned CSV and QA JSON | Processor exited 1 with “Dataset not found”; no dataset records or output were generated | BLOCKED | `backend/data/raw/raw_kcc.csv` is absent |
| AI-03 | Embeddings/FAISS | Generate embeddings and persist/load the FAISS index | Artifacts build from the source dataset | Index builder exited 1 reporting that FAISS/NumPy requirements were needed; `faiss-cpu`, `sentence-transformers`, and `ibm-watsonx-ai` are not installed (`numpy` 2.5.5 is installed) | BLOCKED | Dataset and AI packages are absent |
| AI-04 | Retrieval logic | Verify threshold, top-match filtering, metadata privacy, and scope guard | Low-confidence/out-of-scope/private data is rejected | Mock-based retrieval tests passed: threshold kept the relevant match, sensitive metadata was filtered, and non-agricultural queries avoided index access | PASS | Does not measure real embedding/index behavior |
| AI-05 | Retrieval quality | Compare real semantic results and offline answers against KCC records | Relevant results exceed threshold; unrelated results fall back | No real results could be assessed | BLOCKED | No processed records or index |
| AI-06 | Watsonx/Granite | Connect to IBM Granite using configured project and region | Online answer is generated from retrieved context | Not connected; API key, project ID, and URL are unset and Watsonx SDK is absent | BLOCKED | No credentials were exposed or created |
| AI-07 | Automatic fallback | Exercise automatic mode without configured Watsonx | Offline answer is used and failure status is explicit | Automated test passed with `auto_offline_no_watsonx`; live automatic chat without source data reported the dataset fallback | PASS | Does not verify provider outage handling against a real provider |
| AI-08 | Query evaluation | “How to control aphids in mustard?” | Check corpus relevance before evaluating answer | Evaluator reported `evaluated=false`; no KCC records available | BLOCKED | Dataset absent |
| AI-09 | Query evaluation | “What is the treatment for leaf spot in tomato?” | Check corpus relevance before evaluating answer | Evaluator reported `evaluated=false`; no KCC records available | BLOCKED | Dataset absent |
| AI-10 | Query evaluation | “Suggest pesticide for whitefly in cotton.” | Check corpus relevance before evaluating answer | Evaluator reported `evaluated=false`; no KCC records available | BLOCKED | Dataset absent |
| AI-11 | Query evaluation | “How to prevent fruit borer in brinjal?” | Check corpus relevance before evaluating answer | Evaluator reported `evaluated=false`; no KCC records available | BLOCKED | Dataset absent |
| AI-12 | Query evaluation | “What fertilizer is recommended during flowering in maize?” | Check corpus relevance before evaluating answer | Evaluator reported `evaluated=false`; no KCC records available | BLOCKED | Dataset absent |
| AI-13 | Query evaluation | “How to protect paddy from blast disease?” | Check corpus relevance before evaluating answer | Evaluator reported `evaluated=false`; no KCC records available | BLOCKED | Dataset absent |
| AI-14 | Query evaluation | “What is the solution for jassids in cotton?” | Check corpus relevance before evaluating answer | Evaluator reported `evaluated=false`; no KCC records available | BLOCKED | Dataset absent |
| AI-15 | Query evaluation | “How to apply for PM Kisan Samman Nidhi scheme?” | Check corpus relevance before evaluating answer | Evaluator reported `evaluated=false`; no KCC records available | BLOCKED | Dataset absent |
| AI-16 | Query evaluation | “What is the dosage of neem oil for aphids?” | Check corpus relevance before evaluating answer | Evaluator reported `evaluated=false`; no KCC records available | BLOCKED | Dataset absent |
| AI-17 | Query evaluation | “How to treat blight in potato crops?” | Check corpus relevance before evaluating answer | Evaluator reported `evaluated=false`; no KCC records available | BLOCKED | Dataset absent |

## Voice tests

| Test ID | Module | Scenario | Expected result | Actual result | Status | Issue details |
|---|---|---|---|---|---|---|
| VO-01 | Browser capabilities | Detect recognition and speech synthesis | Unsupported features are identified gracefully | This browser exposed SpeechRecognition and SpeechSynthesis; eight installed English voices were listed | PASS | Browser/device-specific observation |
| VO-02 | Speech input | Feed a transcript, review it, and edit before submission | Transcript appears in editable chat input | Mock recognition event populated the input and the text remained editable | PASS | Recognition event was simulated; no microphone audio was used |
| VO-03 | Speech locales | Set English, Hindi, Telugu, Tamil, Kannada, and Marathi locales | Selected locale is passed to recognition | All six locale codes were passed to the mock recognition instance | PASS | Does not establish server/device support for each locale |
| VO-04 | Speech errors | Handle denied permission, empty speech, network failure, and unsupported recognition | Clear message and typing fallback | Each simulated case displayed the expected message; text input remained available when recognition was unsupported | PASS | Permission denial was simulated |
| VO-05 | Microphone | Request actual device permission and capture speech | Real microphone can be used and permission behavior verified | Not attempted | NOT RUN | No physical microphone permission was requested |
| VO-06 | Speech output controls | Start, pause, resume, and stop an answer | Controls update playback state correctly | Speech API calls and UI status transitions were verified with a non-audio stub | PASS | Audible output was intentionally not triggered |
| VO-07 | Speech output voices | Check voices for all six locales | UI reports available voices and provides fallback | Eight English voices were listed; no installed Hindi, Telugu, Tamil, Kannada, or Marathi voice was listed; UI reported browser-default fallback | PASS | Non-English voice output is not available in this browser’s installed voice list |
| VO-08 | End-to-end voice | Submit a real recognized question to the backend and listen to its real answer | Full microphone → API → answer → audible playback flow works | Not run with real microphone audio or audible playback | NOT RUN | API chat was tested separately with typed input |

## Integration and performance

| Test ID | Module | Scenario | Expected result | Actual result | Status | Issue details |
|---|---|---|---|---|---|---|
| INT-01 | Frontend/API integration | Submit typed chat from the browser, persist it, open history, and load detail | Browser displays backend response and history | Browser submitted the question; backend fallback rendered; history and detail loaded from the isolated database | PASS | Validated fallback path, not a corpus-backed answer |
| INT-02 | Frontend/API integration | Submit valid feedback from browser | Feedback is stored and success is displayed | Browser showed success, reset fields, and feedback was verified in the isolated database | PASS | Controlled test feedback only |
| INT-03 | AI integration | Retrieve a real KCC source and generate Granite answer | Source-grounded answer and metadata are displayed | Not possible to exercise without source records, FAISS dependencies/artifacts, and Watsonx configuration | BLOCKED | No real AI answer was evaluated |
| PERF-01 | Frontend performance | Measure local page reload | Record actual browser load timing | Warm local reload: DOMContentLoaded **40.3 ms**, load event **40.5 ms** | PASS | Cached local reload; not a cold-start benchmark |
| PERF-02 | API performance | Measure local API requests | Record actual request times | Single local samples: health **54.0 ms**, languages **4.4 ms**, FAQ **3.3 ms**, history **3.2 ms**, Swagger **2.8 ms** | PASS | One sample each; not a statistical benchmark |
| PERF-03 | AI/data performance | Measure embedding generation, FAISS retrieval, large-dataset handling, and memory use | Record measurements from real artifacts/data | Not measured | BLOCKED | Dataset, model, index, and required AI packages are unavailable |

## Findings and follow-up

1. **Responsive defect (FE-12):** at a 320 px browser viewport, the document measured 320 px wide while the usable client area was 305 px. `html` and `body` both declare `min-width: 320px` in `frontend/css/styles.css`. Widths of 375 px and above did not overflow in this test.
2. **Stale API metadata:** the FastAPI description in `backend/main.py` says the service does not use an AI model, although optional Watsonx/Granite integration exists in the code. Current runtime configuration is not connected to Granite.
3. **README duplication:** `backend/README.md` repeats the pytest command at the end of the test section.
4. **AI acceptance testing is incomplete by prerequisite:** provide the authorized original KCC CSV, install the optional AI requirements, build the local model/index artifacts, and configure valid Watsonx settings before evaluating real retrieval relevance, answer quality, provider connectivity, or AI performance.
5. **Voice remains device-dependent:** the browser exposes six locale choices, but this test environment lists installed voices only for English. Real microphone permission and audible output were not tested; the text-entry fallback remained available.

## Reproduction commands

From the project root:

```powershell
.\.venv\Scripts\python.exe -m compileall -q backend
.\.venv\Scripts\python.exe -m pytest backend\tests -q
.\.venv\Scripts\python.exe -m backend.utils.process_dataset
.\.venv\Scripts\python.exe -m backend.utils.build_index
.\.venv\Scripts\python.exe -m backend.utils.evaluate_queries
```

The last three commands require the original dataset and optional AI dependencies; their blocked results above are intentional, not passing AI evaluation.

## Phase 7 clean-environment verification

- Created a temporary Python 3.12 virtual environment and installed from the root `requirements.txt`.
- The initial suite run found one failure: the retrieval test's vector-normalization path imports NumPy, but the base backend install did not include it. Added NumPy to `backend/requirements.txt` (included by the root requirements) while keeping FAISS, Sentence Transformers, and Watsonx in the optional AI requirements.
- Reinstalled the updated root requirements and reran `compileall` and the test suite: **13 passed**, with the same Starlette/httpx deprecation warning.
- Started the API and static frontend using that environment and a disposable SQLite database. Frontend `/`, `/api/health`, and `/docs` returned HTTP 200; health reported database `ok` and dataset unavailable; configured CORS returned the expected origin; automatic chat returned `fallback_status=dataset_missing`.
- Stopped both test servers and removed the disposable database. The existing `backend/data/kcc.db` was not used or modified.
- These checks validate the documented local fallback setup only. They do not validate corpus retrieval, Watsonx, physical microphone/audio, or deployment.
