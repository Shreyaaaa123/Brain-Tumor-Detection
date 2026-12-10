const imageInput = document.getElementById('imageInput');
const imagePreview = document.getElementById('imagePreview');
const emptyPreview = document.getElementById('emptyPreview');
const analyzeButton = document.getElementById('analyzeButton');
const selectedFile = document.getElementById('selectedFile');
const errorMessage = document.getElementById('errorMessage');
const resultIndicator = document.getElementById('resultIndicator');
const resultPlaceholder = document.getElementById('resultPlaceholder');
const loadingState = document.getElementById('loadingState');
const predictionResult = document.getElementById('predictionResult');
const predictionName = document.getElementById('predictionName');
const confidenceValue = document.getElementById('confidenceValue');
const confidenceBar = document.getElementById('confidenceBar');
const resetButton = document.getElementById('resetButton');

const allowedTypes = ['image/jpeg', 'image/png', 'image/bmp'];
let previewUrl = null;

function clearError() {
    errorMessage.textContent = '';
    errorMessage.hidden = true;
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
    resultIndicator.textContent = 'ERROR';
    resultIndicator.classList.add('is-error');
}

function resetResult() {
    resultPlaceholder.hidden = false;
    loadingState.hidden = true;
    predictionResult.hidden = true;
    resetButton.hidden = true;
    confidenceBar.style.width = '0%';
    resultIndicator.textContent = 'READY';
    resultIndicator.classList.remove('is-error');
}

imageInput.addEventListener('change', () => {
    clearError();
    resetResult();

    const file = imageInput.files[0];
    if (!file) {
        return;
    }

    if (!allowedTypes.includes(file.type)) {
        imageInput.value = '';
        imagePreview.hidden = true;
        emptyPreview.hidden = false;
        analyzeButton.disabled = true;
        selectedFile.textContent = 'No image selected';
        showError('Unsupported image format. Choose a JPG, PNG, or BMP image.');
        return;
    }

    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
    }
    previewUrl = URL.createObjectURL(file);
    imagePreview.src = previewUrl;
    imagePreview.hidden = false;
    emptyPreview.hidden = true;
    selectedFile.textContent = file.name;
    analyzeButton.disabled = false;
});

analyzeButton.addEventListener('click', async () => {
    const file = imageInput.files[0];
    if (!file) {
        showError('Choose an MRI image before analyzing.');
        return;
    }

    clearError();
    resultPlaceholder.hidden = true;
    predictionResult.hidden = true;
    loadingState.hidden = false;
    analyzeButton.disabled = true;
    resultIndicator.textContent = 'ANALYZING';
    resultIndicator.classList.remove('is-error');

    const formData = new FormData();
    formData.append('image', file);

    try {
        const response = await fetch("/predict", {
            method: "POST",
            body: formData
        });
       const responseText = await response.text();

let data;

try {
    data = JSON.parse(responseText);
} catch {
    throw new Error(
        `Server returned an invalid response (HTTP ${response.status}). Please try again.`
    );
}

if (!response.ok) {
    throw new Error(data.error || 'MRI analysis failed.');
}

        predictionName.textContent = data.prediction;
        const confidence = Number(data.confidence);
        confidenceValue.textContent = `${confidence.toFixed(2)}%`;
        confidenceBar.style.width = `${Math.max(0, Math.min(confidence, 100))}%`;
        loadingState.hidden = true;
        predictionResult.hidden = false;
        resetButton.hidden = false;
        resultIndicator.textContent = 'COMPLETE';
    } catch (error) {
        loadingState.hidden = true;
        resultPlaceholder.hidden = false;
        showError(error.message || 'A connection error occurred. Please try again.');
    } finally {
        analyzeButton.disabled = false;
    }
});

resetButton.addEventListener('click', () => {
    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
    }
    imageInput.value = '';
    imagePreview.removeAttribute('src');
    imagePreview.hidden = true;
    emptyPreview.hidden = false;
    analyzeButton.disabled = true;
    selectedFile.textContent = 'No image selected';
    clearError();
    resetResult();
});