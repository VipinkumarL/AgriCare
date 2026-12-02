# Model artifacts

This folder intentionally does not contain a trained model yet.

After downloading the Mendeley Groundnut dataset and running the training script,
the following files are generated here:

- `groundnut_mobilenetv2.keras` — trained Keras model
- `class_names.json` — class order used by the model
- `training_config.json` — model version, data counts and training provenance

The model file is excluded from Git by `ml-service/.gitignore` because it is a
generated binary artifact. Do not report accuracy until the evaluation script has
run successfully and produced `reports/groundnut_evaluation.json`.
