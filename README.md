# Math Test for Kids

A bilingual German/English school practice app. Choose mathematics, German, English, biology, physics, chemistry or French, then select a grade and topic. Practise with a worksheet or take a timed challenge using exercises retrieved from [Serlo](https://de.serlo.org/). The interface is bilingual; exercises remain in their original language.

## Important limitations

- Serlo's Berlin curriculum is incomplete. Grades 5–12 use its **Bavarian Gymnasium** topic structure as an approximation, not a verified Berlin curriculum. Grades 1–4 use broad arithmetic categories that are **not filtered by grade**. Parents should check suitability.
- For subjects other than mathematics, topics are **not filtered by grade**. Selecting a grade does not imply the materials match that grade. Some subjects and topics have few supported exercises.
- Only supported text and math exercises under Serlo's CC BY-SA 4.0 license are included. Exercises with unsupported content or interactive formats are skipped. Some topics may have few or no usable exercises.
- Serlo is community-maintained. Review exercises before giving them to children; the source can include material that is inappropriate for the selected grade or intended for testing.
- Supported exact numeric, normalized-text and single-choice exercises are checked automatically. Text checks ignore case and repeated or surrounding whitespace, but otherwise require a source-provided answer (including accents and punctuation). Other included exercises have a model solution for manual checking.
- Each worksheet page contains up to 10 exercises. The app searches up to 20 source pages per request; if no suitable exercises are found within that limit, you can continue searching.
- AI-generated questions and answer keys may be incorrect or inappropriate. An adult must review and correct each one before use. They are not verified exams or curriculum-aligned material.

## Run locally

Requires Node.js 18 or later, npm and an internet connection.

```sh
git clone https://github.com/caxkal/math_test_for_kids.git
cd math_test_for_kids
npm install --legacy-peer-deps=false
```

Start the local exercise API:

```sh
npm run start:api
```

In another terminal, start the React app:

```sh
npm start
```

Open [http://localhost:3000](http://localhost:3000). Both processes must remain running. The API listens only on `127.0.0.1:3001` and retrieves public exercise data from Serlo; no API key or child account is needed. Stop each process with Ctrl+C.

## Use

1. Select the interface language, subject, grade and topic. Choose **Practice**, then create a worksheet.
2. Enter answers or select a choice, then select **Check answers**. For other exercises, compare your work with the displayed model solution.
3. Use **Next** and **Previous** to navigate between pages. Answers are preserved, and exercises are not repeated within the current worksheet. Creating a new worksheet starts a new search and can repeat earlier exercises.
4. Use **Print worksheet** or **Print answer key** for separate printable views of the current page. Each exercise links to its source.

### Challenge

Select **Challenge** and start it. The app selects 7–10 supported Serlo exercises, worth one point each. At least seven are required; if a search reaches its limit, select **Continue searching** to search further. The 40-minute timer begins only after the exercises have loaded. Submit early or wait for automatic submission at the deadline.

After submission, automatically checkable answers are scored and you can compare other answers with their model solutions and mark them correct or incorrect. The displayed score is provisional while manual reviews are pending. Cancelling or reloading loses progress; this is a self-directed activity, not a secure exam, and source links remain accessible.

### AI-generated worksheets and tests

Configure one provider below and restart the API server. Select a subject, grade and topic, then **AI worksheet**. Generate 7–10 multiple-choice questions to practise immediately; select **Check answers** to see results and solutions for answered questions. An adult can use **Review and edit questions (adult)** to check and correct every question, choice, answer and explanation before a child uses them. Review is optional in the app but strongly recommended. Select **Start test** for a timed test using the same 40-minute timer as the existing challenge. Worksheets and answer keys can be printed separately.

The app sends only the selected subject, grade, topic, interface language and question count to the configured AI provider. Student responses are not sent. Remote services may charge for generation and have their own data policies. Review their terms before enabling them.

Set `AI_PROVIDER` and the required environment variables **for the API server process**:

| Provider | Required settings | Notes |
| --- | --- | --- |
| Ollama | `AI_PROVIDER=ollama`, `OLLAMA_MODEL` | Run Ollama locally on `127.0.0.1:11434` and install a model that supports JSON output. |
| OpenAI | `AI_PROVIDER=openai`, `OPENAI_MODEL`, `OPENAI_API_KEY` | Uses OpenAI chat completions with JSON mode. |
| Azure OpenAI | `AI_PROVIDER=azure`, `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_DEPLOYMENT`, `AZURE_OPENAI_API_KEY` | Uses an Azure OpenAI deployment supporting JSON mode and the `2024-10-21` API. The endpoint must be an HTTPS Azure resource origin. |

Supply keys securely through your environment or secret manager; do not put them in the repository. For Ollama, first run `ollama list` and choose an installed text model that supports JSON output. With Ollama already running, replace `replace-with-installed-model` below with the exact model name:

```sh
AI_PROVIDER=ollama OLLAMA_MODEL=replace-with-installed-model npm run start:api
```

The placeholder is not a real model. If the list is empty, install a suitable model with `ollama pull <model-name>` first. An Ollama HTTP 404 can mean the configured model is not installed or the Ollama version does not support `/api/chat`.

Only one provider is active per API server; stop the old API process and restart it with the updated environment to switch providers or models. Missing configuration, provider failures and malformed output are reported instead of creating a sheet.

Local models can take several minutes to load and generate a sheet. Generation times out after 10 minutes; use **Cancel** to stop waiting sooner, or try a faster model or fewer questions. For Ollama, the app requests schema-constrained output and disables optional thinking by default for speed, which may affect answer quality. Set `OLLAMA_THINK=true` on the API server to request thinking when supported; it can take longer. In either mode, an adult must review every question and answer.

### Topic videos

Selected YouTube videos are available for addition, subtraction and physics fundamentals; other topics explicitly show when no video has been selected. Videos were selected using source metadata, not fully reviewed for content or grade suitability. Nothing is loaded from YouTube until **Load video** is clicked; doing so connects to YouTube/Google. If embedding fails, use the YouTube link. Video availability and rights are controlled by their publishers.

To add a reviewed video, add its YouTube ID, title and author to the matching topic in [TopicVideos.jsx](src/components/TopicVideos.jsx). Do not add a video to an unrelated topic.

### Other resources

The app links to subject searches on [ZUM-Apps](https://apps.zum.de/apps), [ZUM-Unterrichten](https://unterrichten.zum.de/) and [Wikiversity](https://de.wikiversity.org/). These external materials are not embedded and do not contribute to challenge scores. Check each resource's suitability and license. A link to [WirLernenOnline](https://wirlernenonline.de/faq/) is provided, but its advertised search endpoint was unavailable during research.

## Development

```sh
npm test       # Interactive test runner
npm run build  # Production frontend in build/
```

The production frontend also needs the local API (or an equivalent server routing `/api/topics/` and `/api/generate` to it); a static host alone cannot fetch exercises or generate AI worksheets.

Avoid `npm audit fix --force` without reviewing its proposed changes: it can replace `react-scripts` with an incompatible version. If dependencies are broken, run `npm install --legacy-peer-deps=false`.

## Attribution

Exercises are selected and displayed from Serlo under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); each exercise includes a source link. Selection and presentation are adapted. Serlo may attach other licenses to specific content; those exercises are excluded.

The reading illustration is from [Open Doodles](https://www.opendoodles.com/) (CC0). Icons are from [Lucide](https://lucide.dev/license) (ISC; some icons also carry the Feather MIT notice). The [full icon license notices](public/lucide-license.txt) are included with the app.
