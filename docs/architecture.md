# Architecture

```mermaid
flowchart LR
  F[Farmer] --> UI[React + Vite dashboard]
  UI -->|REST JSON| API[Express API]
  API --> ADV[Explainable advisory service]
  API --> K[Curated educational knowledge]
  API --> DB[(MongoDB Atlas)]
  API -. connection unavailable .-> MEM[Clearly labelled memory fallback]
  API -->|Soil report bytes| OCR[FastAPI + Tesseract OCR]
```

The browser never receives MongoDB credentials. The Express process reads them only from environment variables. When Atlas is unavailable, reports are kept in process memory and the API/UI display that this is temporary storage.
