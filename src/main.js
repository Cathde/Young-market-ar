import { FaceLandmarker, FilesetResolver } from "@mediapipe/tasks-vision";
import "./styles.css";

const FACE_LOST_DELAY = 1000;
const DETECTION_INTERVAL = 42;
const MAX_DPR = 2;

const produce = [
  {
    id: "strawberry",
    name: "草莓",
    price: "18.8 元 / 斤",
    tip: "颜色均匀，果蒂鲜绿，表面干爽",
    serving: "饭后水果｜约 8 颗 / 人",
    bargain: "老板，甜不甜？两盒一起能便宜点吗？",
    accent: "#d8382b",
    ink: "#142013",
  },
  {
    id: "tomato",
    name: "番茄",
    price: "6.6 元 / 斤",
    tip: "颜色自然，捏起来稍有弹性",
    serving: "番茄炒蛋｜约 2 个 / 人",
    bargain: "我多拿几个，帮我算个整价吧。",
    accent: "#c52d22",
    ink: "#1c2715",
  },
  {
    id: "orange",
    name: "橙子",
    price: "8.9 元 / 斤",
    tip: "同样大小选更沉的，表皮细腻",
    serving: "今日水果｜1 个 / 人",
    bargain: "这几个一起称，零头帮我抹掉吧。",
    accent: "#e07418",
    ink: "#202112",
  },
  {
    id: "cabbage",
    name: "白菜",
    price: "2.8 元 / 斤",
    tip: "菜帮紧实，叶片脆，切口新鲜",
    serving: "醋溜白菜｜约 300 克 / 人",
    bargain: "拿一整棵，按今天最便宜的算吧。",
    accent: "#607c2a",
    ink: "#172017",
  },
  {
    id: "eggplant",
    name: "茄子",
    price: "7.2 元 / 斤",
    tip: "表皮有光泽，茄蒂鲜绿，手感饱满",
    serving: "凉拌茄子｜约 250 克 / 人",
    bargain: "我再配点别的，茄子给我少一点吧。",
    accent: "#6f3a75",
    ink: "#171914",
  },
  {
    id: "corn",
    name: "玉米",
    price: "4.5 元 / 根",
    tip: "籽粒饱满排列整齐，苞叶鲜绿",
    serving: "水煮玉米｜1 根 / 人",
    bargain: "拿三根怎么卖？一起算便宜点吧。",
    accent: "#e6b41e",
    ink: "#1c2113",
  },
  {
    id: "pumpkin",
    name: "南瓜",
    price: "5.6 元 / 斤",
    tip: "瓜蒂干燥，表皮硬，拍起来声音沉",
    serving: "南瓜汤｜约 200 克 / 人",
    bargain: "这块有点大，零头帮我抹掉吧。",
    accent: "#d76619",
    ink: "#251a10",
  },
];

const video = document.querySelector("#camera");
const canvas = document.querySelector("#scene");
const ctx = canvas.getContext("2d", { alpha: false });
const stage = document.querySelector("#stage");
const startup = document.querySelector("#startup");
const startButton = document.querySelector("#startButton");
const startupStatus = document.querySelector("#startupStatus");
const loading = document.querySelector("#loading");
const waiting = document.querySelector("#waiting");

const maskCanvas = document.createElement("canvas");
const maskCtx = maskCanvas.getContext("2d");
const images = new Map();
const demoProduceId = new URLSearchParams(window.location.search).get("demo");
const demoMode = Boolean(demoProduceId);

let faceLandmarker = null;
let latestFace = null;
let activeProduce = null;
let previousProduceId = null;
let lastDetectedAt = 0;
let lastInferenceAt = 0;
let started = false;
let faceVisible = false;
let overlayAlpha = 0;
let smoothedFace = null;

const base = import.meta.env.BASE_URL;

function preloadImages() {
  return Promise.all(
    produce.map(
      (item) =>
        new Promise((resolve, reject) => {
          const image = new Image();
          image.onload = () => {
            images.set(item.id, image);
            resolve();
          };
          image.onerror = reject;
          image.src = `${base}masks/${item.id}.png`;
        }),
    ),
  );
}

async function createDetector() {
  const vision = await FilesetResolver.forVisionTasks(`${base}wasm`);
  return FaceLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: `${base}models/face_landmarker.task`,
      delegate: "GPU",
    },
    runningMode: "VIDEO",
    numFaces: 3,
    minFaceDetectionConfidence: 0.55,
    minFacePresenceConfidence: 0.55,
    minTrackingConfidence: 0.5,
    outputFaceBlendshapes: false,
    outputFacialTransformationMatrixes: false,
  });
}

async function startExperience() {
  if (started) return;
  startButton.disabled = true;
  startupStatus.textContent = "正在请求摄像头权限";
  loading.hidden = false;

  try {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("INSECURE_CAMERA_CONTEXT");
    }

    const [stream, detector] = await Promise.all([
      navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: false,
      }),
      createDetector(),
      preloadImages(),
    ]);

    faceLandmarker = detector;
    video.srcObject = stream;
    await video.play();
    started = true;
    startup.classList.add("is-hidden");
    loading.hidden = true;
    resizeCanvas();
    requestAnimationFrame(render);
  } catch (error) {
    console.error(error);
    loading.hidden = true;
    startButton.disabled = false;
    if (error.message === "INSECURE_CAMERA_CONTEXT") {
      startupStatus.textContent = "当前地址无法使用摄像头，请改用 127.0.0.1 或 localhost";
    } else if (error.name === "NotAllowedError") {
      startupStatus.textContent = "摄像头权限被拒绝，请在 Edge 地址栏中重新允许";
    } else if (error.name === "NotFoundError") {
      startupStatus.textContent = "没有找到可用摄像头，请检查设备连接";
    } else {
      startupStatus.textContent = "无法打开摄像头，请检查 Edge 权限后重试";
    }
  }
}

function resizeCanvas() {
  const rect = stage.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  const width = Math.max(1, Math.round(rect.width * dpr));
  const height = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    maskCanvas.width = width;
    maskCanvas.height = height;
  }
}

function coverRect(sourceWidth, sourceHeight, targetWidth, targetHeight) {
  const sourceRatio = sourceWidth / sourceHeight;
  const targetRatio = targetWidth / targetHeight;
  if (sourceRatio > targetRatio) {
    const drawHeight = targetHeight;
    const drawWidth = drawHeight * sourceRatio;
    return { x: (targetWidth - drawWidth) / 2, y: 0, width: drawWidth, height: drawHeight };
  }
  const drawWidth = targetWidth;
  const drawHeight = drawWidth / sourceRatio;
  return { x: 0, y: (targetHeight - drawHeight) / 2, width: drawWidth, height: drawHeight };
}

function drawCamera() {
  const { width, height } = canvas;
  if (demoMode) {
    drawDemoBackground(width, height);
    return;
  }
  ctx.save();
  ctx.translate(width, 0);
  ctx.scale(-1, 1);
  const rect = coverRect(video.videoWidth || 16, video.videoHeight || 9, width, height);
  ctx.drawImage(video, rect.x, rect.y, rect.width, rect.height);
  ctx.restore();

  const wash = ctx.createLinearGradient(0, 0, 0, height);
  wash.addColorStop(0, "rgba(24, 18, 13, 0.16)");
  wash.addColorStop(0.58, "rgba(124, 91, 43, 0.03)");
  wash.addColorStop(1, "rgba(16, 12, 9, 0.28)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);
}

function drawDemoBackground(width, height) {
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#6b5543");
  gradient.addColorStop(0.52, "#2f2923");
  gradient.addColorStop(1, "#17130f");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.strokeStyle = "#efe0b7";
  ctx.lineWidth = Math.max(1, width / 700);
  for (let y = 0; y < height; y += Math.max(18, height / 36)) {
    ctx.beginPath();
    ctx.moveTo(0, y + Math.sin(y) * 3);
    ctx.lineTo(width, y + Math.cos(y) * 5);
    ctx.stroke();
  }
  ctx.restore();
}

function getDemoGeometry(now) {
  const breath = 1 + Math.sin(now / 1050) * 0.012;
  const width = canvas.width * 0.5 * breath;
  const height = width * 1.26;
  const centerX = canvas.width * 0.5;
  const centerY = canvas.height * 0.4;
  const eyeY = centerY - height * 0.12;
  return {
    centerX,
    centerY,
    width,
    height,
    angle: Math.sin(now / 1600) * 0.035,
    leftEye: { x: centerX - width * 0.17, y: eyeY },
    rightEye: { x: centerX + width * 0.17, y: eyeY },
  };
}

function chooseLargestFace(faces) {
  let chosen = null;
  let maxArea = 0;
  for (const landmarks of faces) {
    const bounds = getNormalizedBounds(landmarks);
    const area = bounds.width * bounds.height;
    if (area > maxArea) {
      maxArea = area;
      chosen = landmarks;
    }
  }
  return chosen;
}

function getNormalizedBounds(landmarks) {
  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;
  for (const point of landmarks) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

function videoPointToCanvas(point) {
  const rect = coverRect(video.videoWidth, video.videoHeight, canvas.width, canvas.height);
  return {
    x: canvas.width - (rect.x + point.x * rect.width),
    y: rect.y + point.y * rect.height,
  };
}

function getFaceGeometry(landmarks) {
  const mapped = landmarks.map(videoPointToCanvas);
  let minX = canvas.width;
  let minY = canvas.height;
  let maxX = 0;
  let maxY = 0;
  for (const point of mapped) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }

  const leftEye = mapped[263];
  const rightEye = mapped[33];
  const angle = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x);
  const faceWidth = maxX - minX;
  const faceHeight = maxY - minY;

  return {
    centerX: (minX + maxX) / 2,
    centerY: minY + faceHeight * 0.32,
    width: faceWidth * 1.45,
    height: faceHeight * 1.55,
    angle,
    leftEye,
    rightEye,
  };
}

function smoothGeometry(next) {
  if (!smoothedFace) {
    smoothedFace = { ...next };
    return smoothedFace;
  }
  const amount = 0.28;
  for (const key of ["centerX", "centerY", "width", "height", "angle"]) {
    smoothedFace[key] += (next[key] - smoothedFace[key]) * amount;
  }
  smoothedFace.leftEye = {
    x: smoothedFace.leftEye.x + (next.leftEye.x - smoothedFace.leftEye.x) * amount,
    y: smoothedFace.leftEye.y + (next.leftEye.y - smoothedFace.leftEye.y) * amount,
  };
  smoothedFace.rightEye = {
    x: smoothedFace.rightEye.x + (next.rightEye.x - smoothedFace.rightEye.x) * amount,
    y: smoothedFace.rightEye.y + (next.rightEye.y - smoothedFace.rightEye.y) * amount,
  };
  return smoothedFace;
}

function chooseProduce() {
  const candidates = produce.filter((item) => item.id !== previousProduceId);
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  previousProduceId = chosen.id;
  return chosen;
}

function updatePresence(now, detectedFace) {
  if (detectedFace) {
    lastDetectedAt = now;
    if (!faceVisible) {
      faceVisible = true;
      activeProduce = chooseProduce();
      smoothedFace = null;
    }
    waiting.setAttribute("aria-hidden", "true");
    return;
  }

  if (faceVisible && now - lastDetectedAt > FACE_LOST_DELAY) {
    faceVisible = false;
    latestFace = null;
    activeProduce = null;
    smoothedFace = null;
    waiting.setAttribute("aria-hidden", "false");
  }
}

function roundedRectPath(target, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  target.beginPath();
  target.moveTo(x + r, y);
  target.arcTo(x + width, y, x + width, y + height, r);
  target.arcTo(x + width, y + height, x, y + height, r);
  target.arcTo(x, y + height, x, y, r);
  target.arcTo(x, y, x + width, y, r);
  target.closePath();
}

function drawMask(geometry, item) {
  const image = images.get(item.id);
  if (!image) return;

  maskCtx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
  maskCtx.save();
  maskCtx.translate(geometry.centerX, geometry.centerY);
  maskCtx.rotate(geometry.angle);
  maskCtx.globalAlpha = overlayAlpha * 0.96;
  maskCtx.drawImage(image, -geometry.width / 2, -geometry.height / 2, geometry.width, geometry.height);
  maskCtx.restore();

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(maskCanvas, 0, 0);
  ctx.restore();
}

function drawWrinkledLabel({ x, y, width, height, title, text, accent, align = "left", rotation = 0 }) {
  const paddingX = Math.max(14, width * 0.085);
  const paddingTop = Math.max(14, height * 0.12);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.globalAlpha = overlayAlpha;

  ctx.beginPath();
  ctx.moveTo(3, 8);
  ctx.lineTo(width - 5, 0);
  ctx.lineTo(width, height - 8);
  ctx.lineTo(width - 12, height);
  ctx.lineTo(0, height - 5);
  ctx.closePath();
  ctx.fillStyle = "rgba(244, 231, 193, 0.94)";
  ctx.fill();

  ctx.strokeStyle = "rgba(50, 35, 21, 0.22)";
  ctx.lineWidth = Math.max(1, canvas.width / 900);
  ctx.beginPath();
  ctx.moveTo(width * 0.15, 0);
  ctx.lineTo(width * 0.42, height);
  ctx.moveTo(width * 0.68, 0);
  ctx.lineTo(width * 0.55, height);
  ctx.stroke();

  ctx.textAlign = align;
  ctx.textBaseline = "top";
  const textX = align === "right" ? width - paddingX : paddingX;
  const titleSize = Math.max(11, width * 0.075);
  const bodySize = Math.max(12, width * 0.085);
  ctx.font = `900 ${titleSize}px "Helvetica Neue", sans-serif`;
  ctx.fillStyle = accent;
  ctx.fillText(title, textX, paddingTop);

  ctx.font = `700 ${bodySize}px "PingFang SC", sans-serif`;
  ctx.fillStyle = "#1b1712";
  wrapText(
    ctx,
    text,
    textX,
    paddingTop + titleSize * 1.35,
    width - paddingX * 2,
    bodySize * 1.35,
    align,
  );
  ctx.restore();
}

function wrapText(target, text, x, y, maxWidth, lineHeight, align) {
  const chars = [...text];
  let line = "";
  let offsetY = 0;
  for (const char of chars) {
    const test = line + char;
    if (target.measureText(test).width > maxWidth && line) {
      target.fillText(line, x, y + offsetY);
      line = char;
      offsetY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) target.fillText(line, x, y + offsetY);
}

function drawProduceText(geometry, item, now) {
  const scale = Math.max(0.72, Math.min(1.2, geometry.width / (canvas.width * 0.5)));
  const labelWidth = Math.min(canvas.width * 0.38, geometry.width * 0.75);
  const labelHeight = Math.max(canvas.height * 0.087, 92 * scale);
  const gap = canvas.width * 0.035;
  const leftX = Math.max(gap, geometry.centerX - geometry.width * 0.74 - labelWidth);
  const rightX = Math.min(canvas.width - labelWidth - gap, geometry.centerX + geometry.width * 0.74);
  const floatA = Math.sin(now / 620) * canvas.height * 0.005;
  const floatB = Math.sin(now / 760 + 1.8) * canvas.height * 0.006;
  const floatC = Math.sin(now / 690 + 3.1) * canvas.height * 0.005;
  const floatD = Math.sin(now / 720 + 4.4) * canvas.height * 0.005;
  const tilt = Math.max(-0.16, Math.min(0.16, geometry.angle * 0.72));

  drawWrinkledLabel({
    x: rightX,
    y: geometry.centerY - geometry.height * 0.43 + floatA,
    width: labelWidth,
    height: labelHeight * 0.88,
    title: `${item.name} / 示意价格`,
    text: item.price,
    accent: item.accent,
    rotation: tilt + 0.025,
  });

  drawWrinkledLabel({
    x: leftX,
    y: geometry.centerY - labelHeight * 0.1 + floatB,
    width: labelWidth,
    height: labelHeight * 1.22,
    title: "怎么挑",
    text: item.tip,
    accent: item.accent,
    align: "right",
    rotation: tilt - 0.035,
  });

  drawWrinkledLabel({
    x: rightX,
    y: geometry.centerY + geometry.height * 0.34 + floatC,
    width: labelWidth,
    height: labelHeight * 1.18,
    title: "买多少",
    text: item.serving,
    accent: item.accent,
    rotation: tilt + 0.015,
  });

  drawWrinkledLabel({
    x: leftX,
    y: geometry.centerY + geometry.height * 0.39 + floatD,
    width: labelWidth,
    height: labelHeight * 1.22,
    title: "砍价话术",
    text: item.bargain,
    accent: item.accent,
    align: "right",
    rotation: tilt - 0.02,
  });
}

function drawFrameMarks() {
  const w = canvas.width;
  const h = canvas.height;
  ctx.save();
  ctx.globalAlpha = 0.66;
  ctx.strokeStyle = "rgba(242, 228, 189, 0.58)";
  ctx.lineWidth = Math.max(1, w / 700);
  const inset = w * 0.045;
  const length = w * 0.09;
  for (const [x, y, sx, sy] of [
    [inset, inset, 1, 1],
    [w - inset, inset, -1, 1],
    [inset, h - inset, 1, -1],
    [w - inset, h - inset, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x + sx * length, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * length);
    ctx.stroke();
  }
  ctx.restore();
}

function runDetection(now) {
  if (!faceLandmarker || video.readyState < 2 || now - lastInferenceAt < DETECTION_INTERVAL) return;
  lastInferenceAt = now;
  const result = faceLandmarker.detectForVideo(video, now);
  latestFace = chooseLargestFace(result.faceLandmarks || []);
  updatePresence(now, latestFace);
}

function render(now) {
  if (!started) return;
  resizeCanvas();
  if (!demoMode) runDetection(now);
  drawCamera();

  if (demoMode) {
    overlayAlpha = 1;
    const geometry = getDemoGeometry(now);
    drawMask(geometry, activeProduce);
    drawProduceText(geometry, activeProduce, now);
    drawFrameMarks();
    requestAnimationFrame(render);
    return;
  }

  const targetAlpha = faceVisible && latestFace ? 1 : 0;
  overlayAlpha += (targetAlpha - overlayAlpha) * 0.16;

  if (latestFace && activeProduce && overlayAlpha > 0.01) {
    const geometry = smoothGeometry(getFaceGeometry(latestFace));
    drawMask(geometry, activeProduce);
    drawProduceText(geometry, activeProduce, now);
  }

  drawFrameMarks();
  requestAnimationFrame(render);
}

startButton.addEventListener("click", startExperience);
window.addEventListener("resize", resizeCanvas);

if (demoMode) {
  Promise.all([preloadImages()]).then(() => {
    activeProduce = produce.find((item) => item.id === demoProduceId) || produce[0];
    started = true;
    startup.classList.add("is-hidden");
    waiting.setAttribute("aria-hidden", "true");
    resizeCanvas();
    requestAnimationFrame(render);
  });
}
