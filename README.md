# AgriCare — Pesticide Usage Advisory and Organic Farming Awareness System

AgriCare is a community-oriented agricultural decision-support platform. It records farmer soil observations, provides transparent preliminary pH context, preserves laboratory NPK values without inventing nutrient ratings, and teaches pesticide safety and organic farming practices.

## Architecture

`React/Vite UI → Express REST API → MongoDB Atlas (or labelled in-memory development fallback)`

`Python/FastAPI service` provides soil-report OCR and a Groundnut-only MobileNetV2 image-classification endpoint. The ML training code is included, but a trained model artifact must be generated locally. The farmer UI/Express API is not yet connected to the image endpoint.

See [the architecture diagram](docs/architecture.md) and [API documentation](docs/API.md).

## Run locally

1. Copy `backend/.env.example` to `backend/.env` and set a secure Atlas URI, or omit `MONGODB_URI` to use temporary development storage.
2. `cd backend && npm install && npm start`
3. `cd frontend && npm install && npm run dev`
4. Python service dependencies: `cd ml-service && python -m venv .venv && .venv\\Scripts\\pip install -r requirements.txt`
5. Start FastAPI from `ml-service`: `.venv\\Scripts\\uvicorn app.main:app --port 8000`.
6. To enable OCR, install the Tesseract OCR executable and add it to `PATH`, then run `.venv\\Scripts\\pip install -r requirements-ocr.txt` from `ml-service`. Restart the Python service; `GET /ocr/status` will list any dependency still missing.

For Atlas TLS errors, ensure the URI is a current `mongodb+srv` URI, credentials are URL-encoded, the Atlas Network Access IP allowlist includes the client, and the cluster is running. Do not disable TLS certificate validation.

## Features

- Responsive multi-crop farmer form for crop, growth stage, state/district/village, soil type and lab values
- Optional crop symptom/pest notes and a JPG/PNG crop image retained with the farmer report
- NPK units are explicitly selected or stored as unknown; values are not interpreted without local calibration
- Explainable pH classification; NPK limitations shown clearly
- Evidence-linked soil assessment with explicit crop/region/stage guidance limits; nutrient form and test method are recorded, and NPK is not rated without a verified local calibration
- Personalized organic advisory generated from each saved farmer report, with input-specific reasoning, source claims, weather context and explicit unavailable localized guidance
- Structured organic source coverage for 24 crops; source-quoted Level B practices are limited to niger, groundnut, sunflower, onion and chilli, with regional/soil limitations displayed
- Crop-specific manure/input quantities are never inferred; the few quantities shown are transcribed from their cited crop-specific source and are not represented as locally validated prescriptions
- Conditional, rate-free compost information with ICAR/FAO source details; weather is displayed as context only
- Secure environment configuration and MongoDB/Mongoose schema
- Explicit in-memory fallback, visible in the API and UI
- Organic farming and pesticide-safety learning modules
- Soil report upload and farmer-reviewed OCR values for PDF/JPG/JPEG/PNG (10 MB limit), including pH, elemental N/P/K, organic carbon and EC when labels and values are unambiguous
- Groundnut-only MobileNetV2 training/inference code for six labels (`healthy`, `early_leaf_spot`, `late_leaf_spot`, `nutrition_deficiency`, `rust`, `early_rust`); this is a separate FastAPI endpoint, not yet connected to the farmer UI or Express advisory workflow
- Multi-crop advisory context for cereals, millets, pulses, oilseeds, vegetables, commercial crops and fruits, with pesticide-safety education and evidence-levelled organic-practice guidance
- Pest observation, severity and duration capture with cautious IPM triage; photos remain undiagnosed
- Pesticide coverage is reported per crop and exact target: 48 PPQS/CIB&RC approved-use index rows cover 10 crops, but remain evidence-only; there are currently zero complete label-verified products and zero verified crop-specific non-chemical controls. Chemical matching also requires the exact reported crop stage and available weather resolved to the same state and district
- Automatic Open-Meteo weather lookup for the entered Indian village or district, with location confirmation, forecasts, and explicit source attribution

## Testing

Run `npm run build` and `npm run lint` in `frontend`; run `npm test` in `backend`; run `python -m pytest` in `ml-service`. API routes are listed in [docs/API.md](docs/API.md).

## Soil report OCR

The upload endpoint accepts PDF, JPG/JPEG and PNG reports up to 10 MiB. For each PDF page it first reads the embedded text layer; pages without usable text are rendered and processed by Tesseract. Images are EXIF-rotated, grayscale/autocontrast processed and enlarged before OCR. The first ten PDF pages are processed.

Install the packages in `ml-service/requirements-ocr.txt`, install Tesseract 5+ and put its executable on `PATH`. The response retains `rawText`, per-page method (`pdf_text` or `ocr`), warnings, original matched label, original unit, confidence and ambiguity flags. It recognizes farmer/grower, crop, region, growth stage, sample ID, test date, laboratory and pH/N/P/K/EC/OC. Each measurement keeps its own printed unit and source text. Units are displayed/preserved rather than converted. Elemental P/K fields intentionally do not accept `P2O5` or `K2O` results. Confirmed metadata, units and evidence are persisted with the soil report.

OCR is conservative: uncommon layouts, blurred/rotated scans, table headers separated from results, handwritten reports and values with conflicting repeats may remain blank. Nothing is saved during extraction; the farmer must review/edit and explicitly confirm the report.

## ML limitations and remaining implementation work

- The Groundnut model must be trained locally using the Mendeley Version 3 dataset before `/predict` can return a result. No accuracy number is available until the evaluation command is run. The workbook has no original-photo/group IDs, so possible augmented-sibling overlap across the published Train/Test splits cannot be ruled out; held-out metrics are not independent field-accuracy estimates.
- Connect the Groundnut FastAPI prediction endpoint to Express and the React farmer UI, with explicit user consent and expert-confirmation wording, before describing image analysis as an end-to-end application feature.

- Connect a permitted Atlas cluster using the configuration guidance above.
- The current OCR environment has not had its optional image/PDF packages or Tesseract executable installed yet. Install them as shown above to enable extraction; manual soil entry remains available meanwhile.
- Advisory guidance is educational and rule-based; the application does not make yield or crop-suitability predictions.
- Add authentication and an admin workflow before exposing knowledge editing publicly.

## Farmer interaction improvements

- Home dashboard offers four task-based entry points for soil reports, crop observations, pesticide-safety learning and organic-farming information.
- The soil form shows a live completion indicator and section shortcuts so farmers can move between crop, location, soil and crop-health details.
- Form fields are saved as a draft in the current browser. Uploaded PDFs and crop photos are not stored in that draft. Use **Clear draft** on shared devices.
- Common crop symptoms can be added with one tap. English voice dictation is available in browsers that support the Web Speech API and grant microphone access; always review the transcript before saving.
- Report history can be searched by farmer, crop or location and filtered by crop.
- A mobile bottom navigation bar keeps all six main sections reachable on smaller screens.

These interface improvements do not change advisory rules or diagnose crop diseases. Crop photos are still stored with a report for reference and are not analyzed by the current farmer website. The Groundnut ML endpoint remains separate until it is trained and integrated.
