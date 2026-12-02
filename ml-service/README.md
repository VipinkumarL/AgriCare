# AgriCare Python service

This FastAPI service provides:

1. **Soil-report OCR** for PDF/JPG/JPEG/PNG using the existing OCR module and Tesseract.
2. **Groundnut leaf-condition image classification** using a MobileNetV2 model trained from the Mendeley Groundnut dataset.

The ML code and training workflow are included, but this source ZIP intentionally does not contain a trained model binary or the downloaded dataset. The `/predict` endpoint remains unavailable (`503`) until the model is trained, evaluated and saved in `models/`.

## Groundnut model scope

The current image model is Groundnut-only and predicts one of these six dataset labels:

- `healthy`
- `early_leaf_spot`
- `late_leaf_spot`
- `nutrition_deficiency`
- `rust`
- `early_rust`

`nutrition_deficiency` is not a pest or disease diagnosis and must never trigger pesticide use. A model result is an image-classification suggestion, not a confirmed diagnosis. The endpoint never returns a pesticide recommendation or application rate.

Dataset: [Mendeley Data — Dataset of groundnut plant leaf images for classification and detection, Version 3](https://data.mendeley.com/datasets/22p2vcbxfk/3), CC BY 4.0. Use the local audit report for actual image counts; counts must not be inferred from this documentation. The published workbook has Train and Test sheets, but no original-photo/group ID. The training scripts preserve the published Test partition, remove exact byte duplicates (including cross-class conflicts), and report counts. They cannot detect all augmented sibling images; therefore reported metrics must not be presented as independent field accuracy.

## 1. Create a Python 3.13 environment on Windows

TensorFlow 2.21 provides a Windows CPU wheel for Python 3.13. Use Python 3.13 for the ML environment; the existing Python 3.14 OCR environment should not be reused for this TensorFlow setup.

From PowerShell, inside `ml-service`:

```powershell
py -3.13 -m venv .venv-ml
.\.venv-ml\Scripts\python.exe -m pip install --upgrade pip
.\.venv-ml\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv-ml\Scripts\python.exe -m pip install -r requirements-ocr.txt
.\.venv-ml\Scripts\python.exe -m pip install -r requirements-ml.txt
```

Verify TensorFlow:

```powershell
.\.venv-ml\Scripts\python.exe -c "import tensorflow as tf; print(tf.__version__); print(tf.config.list_physical_devices())"
```

The model can train on CPU; native Windows TensorFlow GPU support is not required. First-time MobileNetV2 setup downloads ImageNet pretrained weights, so training needs an internet connection for that initial download.

## 2. Download and arrange the dataset

From the Mendeley Data Version 3 page above, use **Download All** to obtain the published ZIP and download `Metadata.xlsx` from the Files panel if it is not included in the ZIP. Keep both files from Version 3; do not mix versions. Place the workbook and extract the original image archive as follows (image subfolders may be nested; the loader searches recursively):

```text
ml-service/
└── datasets/
    └── groundnut/
        ├── images/                 # extracted image archive contents
        │   └── ... JPG/PNG files ...
        └── Metadata.xlsx
```

The dataset and extracted files are intentionally excluded from source control and are not included in this ZIP. Check that the download completed and the workbook opens before running the audit:

```powershell
Expand-Archive -LiteralPath 'C:\path\to\downloaded-dataset.zip' -DestinationPath datasets\groundnut\images
Get-Item datasets\groundnut\Metadata.xlsx
Get-ChildItem datasets\groundnut\images -Recurse -File | Measure-Object
.\.venv-ml\Scripts\python.exe -c "from openpyxl import load_workbook; p=r'datasets\groundnut\Metadata.xlsx'; w=load_workbook(p, read_only=True, data_only=True); print(w.sheetnames); w.close()"
```

## 3. Audit the dataset

Run from the `ml-service` directory:

```powershell
.\.venv-ml\Scripts\python.exe training\inspect_dataset.py `
  --dataset-root datasets\groundnut\images `
  --metadata datasets\groundnut\Metadata.xlsx `
  --output reports\groundnut_dataset_summary.json
```

The audit checks filename matches against the extracted folder's class and Train/Test directories, verifies images, and detects exact duplicates with SHA256. The full JSON report records unresolved/missing IDs, ambiguous paths, corrupt images, class counts, and each duplicate exclusion with its hash. If duplicate filenames still cannot be resolved from both published class and split information, the audit reports every candidate and fails rather than choosing one. The published `.jpg` metadata ID is matched as a literal filename and verified as an image, despite its leading dot. Resolve any mapping error before training; do not change the workbook's published Train/Test assignment to make the numbers look better.

## 4. Train MobileNetV2

```powershell
.\.venv-ml\Scripts\python.exe training\train_groundnut.py `
  --dataset-root datasets\groundnut\images `
  --metadata datasets\groundnut\Metadata.xlsx `
  --models-dir models `
  --epochs 12 `
  --batch-size 8
```

The script uses the published Train partition for fitting and a reproducible stratified validation subset. It uses the published Test partition only for the evaluation step. Training creates:

- `models/groundnut_mobilenetv2.keras`
- `models/class_names.json`
- `models/training_config.json`

The `.keras` file is a generated binary and is git-ignored. Keep the training configuration and evaluation report with the project results.

## 5. Evaluate on the published Test partition

```powershell
.\.venv-ml\Scripts\python.exe training\evaluate_groundnut.py `
  --dataset-root datasets\groundnut\images `
  --metadata datasets\groundnut\Metadata.xlsx `
  --models-dir models `
  --output reports\groundnut_evaluation.json
```

Use the actual output metrics in your review. State the limitation about missing original-photo/group IDs; do not call the held-out metrics independent field accuracy.

## 6. Run the FastAPI service

Tesseract is already installed on this machine at `C:\Program Files\Tesseract-OCR\tesseract.exe`. To make it visible only to this PowerShell session (without changing the existing installation or machine PATH), prepend its folder before starting FastAPI:

```powershell
$env:PATH = 'C:\Program Files\Tesseract-OCR;' + $env:PATH
.\.venv-ml\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

`/health` and `/model-info` report whether the artifacts exist and whether the model has actually loaded. A valid model is cached after its first successful load.

Useful endpoints:

- `GET http://127.0.0.1:8000/health`
- `GET http://127.0.0.1:8000/model-info`
- `GET http://127.0.0.1:8000/ocr/status`
- `POST http://127.0.0.1:8000/ocr/extract`
- `POST http://127.0.0.1:8000/predict`

`POST /predict` accepts `multipart/form-data` with `crop=groundnut` and an `image` file (JPG/JPEG/PNG, up to 10 MiB). Example:

```powershell
curl.exe -X POST http://127.0.0.1:8000/predict `
  -F "crop=groundnut" `
  -F "image=@C:\path\to\groundnut_leaf.jpg"
```

Set `DISEASE_MODEL_CONFIDENCE_THRESHOLD` (default `0.60`) to adjust the threshold below which the result is returned with `prediction_status: uncertain`. This is an uncertainty flag, not a diagnostic certainty guarantee.

## Farmer image review

The React farmer form sends an explicit Analyze Image request through Express to the Groundnut-only FastAPI endpoint. It displays the model suggestion, confidence, and uncertainty. The result remains separate from the advisory until the farmer chooses **Use as suspected condition**; this only updates the identification field and suspected status, not symptom notes. No pesticide recommendation is generated from an image prediction. The existing farmer report upload remains unchanged.

## Tests

Install test, OCR and ML requirements as shown above, then run:

```powershell
.\.venv-ml\Scripts\python.exe -m pytest -q
.\.venv-ml\Scripts\python.exe -m py_compile app\main.py app\ocr.py app\disease_model.py training\dataset_utils.py training\inspect_dataset.py training\train_groundnut.py training\evaluate_groundnut.py
```

The test suite checks API safety behavior, dataset mapping and duplicate filtering. Passing software tests does not establish model accuracy; accuracy can only be reported after training and evaluation.
