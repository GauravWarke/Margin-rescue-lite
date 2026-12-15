# Margin Rescue Lite™ v2.2

[Try the public demo](https://margin-rescue-lite.gauravwarke8.chatgpt.site)

Compare supplier invoices, check price changes per unit and estimate how they affect a café, bakery or grocery business. Confirm CSV mappings before comparing. Menu margins show the minimum price per serving beside the gap to target.

## Run locally

Use Python 3, Node.js 22 or later and Bash. No API key is needed for the core workflows.

```sh
cd src
bash verify.sh
python -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000/Margin-Rescue-Review.html and choose **Try an example**. Serve only on localhost. The static preview has no hosted database or provider connection. Keep invoice files outside the repository.

## Optional hosted build

From the repository root after verification, create the generated worker directory and configure a separate hosting project. Replace the placeholder in the local manifest before deploying.

```sh
mkdir -p worker .openai
cp src/worker/index.js worker/index.js
cp hosting.example.json .openai/hosting.json
bash scripts/build.sh
node scripts/validate-artifact.mjs
```

Bind the database as DB. The optional Nebius synthetic demo requires NEBIUS_API_KEY in server secrets only. Never commit credentials. The generated worker and deployment output are excluded.

## Supplier actions
Actions now ranks confirmed increases by weekly cost or percentage. Select a product to check evidence or enter usage. Open the message to draft a request for a single pack. Drafts remain in memory until a new comparison or refresh.
From src run node tests/v2.mjs and python build_worker.py. Copy worker/index.js to the parent worker directory and run bash scripts/build.sh from the project root.
QA passed on 15 December 2026 at 320, 375, 430, 768, 1024, 1280, 1440 and 1920 pixels. Screenshots of the crowded Actions page informed the compact three-row layout.

### Photo and offer update
From src run bash verify.sh. Serve Margin-Rescue-Review.html as index.html with /ocr/ on the same host. Place tests/scan.html and tests/viewport.html beside index.html for browser checks. Opening a local file alone does not supply OCR. The Worker embeds the dependencies and serves them only when requested.
The bundled OCR components are Tesseract.js 5.1.1, tesseract.js-core 5.1.1 LSTM and @tesseract.js-data/eng 1.0.0 (4.0.0_best_int). Apache 2.0 licence in src/ocr/LICENSE.
Example in Actions: choose coffee, enter 32 for the 900 g pack at 10 kg/week and check the terms. Estimated annual costs decrease by AUD 1155.56 against today but remain AUD 808.89 above the previous rate.

## 2.2 daily tracker
Open Ask Rescue and request a café example, then confirm. Sell 100 espressos at $4 using 18 g each from 10 kg costing $300. Expect 8200 g and $346 after stock. Waste 200 g to reach 8000 g and $340. Ask for My shift summary. Download before refreshing. Shift exports use cents. No reload/import, automatic POS feed, shared accounts or stock sync. Views share a session. Use whole g, mL or each and GST-exclusive AUD. Only recorded costs count. Chat uses local actions and topic matching, with optional browser LanguageModel generation for questions. Optional Nebius help sends fixed topics only. See [Nebius setup](src/NEBIUS.md).
Run bash verify.sh from src, then copy src/worker/index.js to worker/index.js before building. Serve the bundled review HTML as index.html beside tests/viewport.html (same directory) for browser checks without an installed language model.

## Licence

[Terms of use](LICENSE) apply to this release. The source is publicly visible. The original application is proprietary. Third-party components retain their own licences.
