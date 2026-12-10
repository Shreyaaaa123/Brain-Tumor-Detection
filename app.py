import os
from pathlib import Path

import cv2
import numpy as np
from flask import Flask, jsonify, render_template, request
from tensorflow.keras.models import load_model


app = Flask(__name__)
app.config["TEMPLATES_AUTO_RELOAD"] = True
MODEL_PATH = Path(__file__).parent / "brain_tumor_model.keras"
print("APP FOLDER:", Path(__file__).parent)
print("MODEL PATH:", MODEL_PATH)
print("MODEL EXISTS:", MODEL_PATH.is_file())

IMAGE_SIZE = (150, 150)
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp"}
labels = [
    "glioma_tumor",
    "meningioma_tumor",
    "no_tumor",
    "pituitary_tumor",
]

# Load the trained model once when this module starts. The app can still serve
# the frontend when the model file has not been added yet.
model = None
model_load_error = None
if MODEL_PATH.is_file():
    try:
        model = load_model(str(MODEL_PATH))
    except Exception as error:
        model_load_error = str(error)
else:
    model_load_error = "The model file brain_tumor_model.keras was not found."

print("MODEL LOADED:", model is not None, flush=True)
if model_load_error:
    print("MODEL LOAD ERROR:", model_load_error, flush=True)


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/health")
def health():
    status_code = 200 if model is not None else 503
    return jsonify(
        {
            "model_loaded": model is not None,
            "model_exists": MODEL_PATH.is_file(),
            "model_path": str(MODEL_PATH),
            "process_id": os.getpid(),
            "model_load_error": model_load_error,
        }
    ), status_code


@app.route("/predict", methods=["POST"])
def predict():
    if "image" not in request.files or not request.files["image"].filename:
        return jsonify({"error": "Choose an MRI image before analyzing."}), 400

    image_file = request.files["image"]
    extension = Path(image_file.filename).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        return jsonify({"error": "Unsupported image format. Use JPG, PNG, or BMP."}), 400

    image_bytes = image_file.read()
    if not image_bytes:
        return jsonify({"error": "The selected image is empty or invalid."}), 400

    image = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        return jsonify({"error": "The uploaded file is not a valid image."}), 400

    if model is None:
        if not MODEL_PATH.is_file():
            message = f"The trained model file was not found at {MODEL_PATH}."
        else:
            message = f"The model file exists but failed to load: {model_load_error or 'Unknown model loading error.'}"
        return jsonify({"error": message}), 503

    try:
        image = cv2.resize(image, IMAGE_SIZE)
        img_array = np.array(image)
        img_array = img_array.reshape(1, 150, 150, 3)

        # Keep pixel values unchanged to match the original training pipeline.
        prediction = model.predict(img_array, verbose=0)
        predicted_label = labels[np.argmax(prediction)]
        confidence = float(np.max(prediction) * 100)
        return jsonify({"prediction": predicted_label, "confidence": confidence})
    except Exception:
        app.logger.exception("MRI prediction failed")
        return jsonify({"error": "The MRI could not be analyzed. Please try another image."}), 500


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False, use_reloader=False)