const imgInput = document.getElementById("imgInput");
const analyzeBtn = document.getElementById("analyzeBtn");
const playBtn = document.getElementById("playBtn");
const info = document.getElementById("info");
const speedRange = document.getElementById("speedRange");
const speedValue = document.getElementById("speedValue");

const canvas = document.getElementById("kolamCanvas");
const ctx = canvas.getContext("2d");
const overlay = document.getElementById("stepOverlay");

let originalImage = null;
let detectedDots = [];
let strokes = [];

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getDelay(base) {
  const speed = parseFloat(speedRange.value);
  return base / speed; // lower speed → slower animation
}

// Update speed display
speedRange.addEventListener("input", () => {
  speedValue.textContent = speedRange.value + "x";
});

// Upload image
imgInput.addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    originalImage = img;
    canvas.width = img.width;
    canvas.height = img.height;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    analyzeBtn.disabled = false;
    info.textContent = "Image loaded. Click Analyze.";
  };
  img.src = url;
});

// Analyze Kolam
analyzeBtn.addEventListener("click", async () => {
  if (!originalImage) return;
  await waitForOpenCV();

  let src = cv.imread(originalImage);
  let gray = new cv.Mat();
  cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);

  let bin = new cv.Mat();
  cv.threshold(gray, bin, 0, 255, cv.THRESH_BINARY_INV + cv.THRESH_OTSU);
  let kernel = cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(5, 5));
  cv.morphologyEx(bin, bin, cv.MORPH_CLOSE, kernel);

  // Detect dots
  detectedDots = [];
  let circles = new cv.Mat();
  cv.HoughCircles(gray, circles, cv.HOUGH_GRADIENT, 1, 20, 100, 30, 5, 50);
  for (let i = 0; i < circles.cols; i++) {
    let x = circles.data32F[i * 3];
    let y = circles.data32F[i * 3 + 1];
    detectedDots.push({ x, y });
  }

  // Detect strokes (contours)
  let contours = new cv.MatVector();
  let hierarchy = new cv.Mat();
  cv.findContours(bin, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

  strokes = [];
  for (let i = 0; i < contours.size(); i++) {
    let cnt = contours.get(i);
    let approx = new cv.Mat();
    cv.approxPolyDP(cnt, approx, 2, true);
    let stroke = [];
    for (let j = 0; j < approx.rows; j++) {
      let x = approx.intAt(j, 0);
      let y = approx.intAt(j, 1);
      stroke.push({ x, y });
    }
    if (stroke.length > 2) strokes.push(stroke);
    cnt.delete(); approx.delete();
  }

  src.delete(); gray.delete(); bin.delete();
  contours.delete(); hierarchy.delete(); circles.delete();

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  info.textContent = `Analysis complete — Dots: ${detectedDots.length}, Strokes: ${strokes.length}`;
  playBtn.disabled = false;
});

// Play tutorial
playBtn.addEventListener("click", async () => {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // STEP 1: Place dots
  overlay.textContent = "Step 1: Place dots";
  ctx.fillStyle = "black";
  for (let i = 0; i < detectedDots.length; i++) {
    let d = detectedDots[i];
    ctx.beginPath();
    ctx.arc(d.x, d.y, 6, 0, Math.PI * 2);
    ctx.fill();
    await sleep(getDelay(600));
  }

  // STEP 2: Connect strokes
  for (let i = 0; i < strokes.length; i++) {
    overlay.textContent = `Step ${i + 2}: Draw stroke ${i + 1}`;
    let s = strokes[i];
    ctx.strokeStyle = "blue";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s[0].x, s[0].y);
    for (let j = 1; j < s.length; j++) {
      ctx.lineTo(s[j].x, s[j].y);
      ctx.stroke();
      await sleep(getDelay(120));
    }
  }

  // FINAL RESULT
  overlay.textContent = "✅ Final Kolam";
});

// Wait for OpenCV
function waitForOpenCV() {
  return new Promise(resolve => {
    if (cv && cv.Mat) return resolve();
    let check = setInterval(() => {
      if (cv && cv.Mat) {
        clearInterval(check);
        resolve();
      }
    }, 100);
  });
}
