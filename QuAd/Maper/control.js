const INI_SIZE = 2000;//Initial size of the map
const minX = -10000, minY = -10000, maxX = 10000, maxY = 10000;//Boundary of the map
const RAF_STEP = 0.1;//The minimum interval used for keyframe animation
const RAF_THRESHOLD = 0.01;//Threshold for determining whether keyframe animation continues
const ADJACENT_JITTER_THRESHOLD = -2;
const BOUNDARY_JITTER_THRESHOLD = 4;
const MAX_RESAMPLING_COUNT = 5;
const RESAMPLING_MEAN_THRESHOLD = 6;
const PHASE1_INTERVAL = 4; // Phase 1 sampling interval
const PHASE2_INTERVAL = 200; // Phase 2 sampling interval
let viewBox = { x: 0, y: 0, width: INI_SIZE, height: INI_SIZE };
let phase1events = []; // Phase 1 sampling objects
let phase2events = []; // Phase 2 sampling objects
let lastSampleTime1 = Date.now(); // Last phase 1 sampling time
let lastSampleTime2 = Date.now(); // Last phase 2 sampling time
let isSmooth = false;
//Drag parameters
let isDragging = false;
let dragAnimationFrameId = null;
let velocity = { x: 0, y: 0 };
let lastMousePos = { x: 0, y: 0 };
let lastTime = Date.now();
let rebounceTouchpad;
//Camera parameters(Zoom, Rotate, Perspective)
let cameraProgress = 0.25;
let rotateX = 0.5;
let perspective = 120;
let targetViewBox = { x: viewBox.x, y: viewBox.y, width: viewBox.width, height: viewBox.height };
let targetRotateX = rotateX;
let targetPerspective = perspective;
let zoomAnimationFrameId = null;
let rotateAnimationFrameId = null;
const MIN_SCALE = 0.5;
const MAX_SCALE = 2.5;
const MAX_ROTATE = 2;
const MIN_ROTATE = 0;
const MAX_PERSPECTIVE = 120;
const MIN_PERSPECTIVE = 100;
const ZOOM_STEP = 1.1;
const borderWidth = maxX - minX;
const borderHeight = maxY - minY;

function initialControl() {
    svg.addEventListener('wheel', function (event) {
        event.preventDefault();
        handleInputDevice(event);
    }, { passive: false });
    svg.addEventListener('mousedown', handleDrag);
}
//Preset functions
function calcSum(array) {
    return array.reduce((sum, value) => sum + value, 0);
}
function calcAbsSum(array) {
    return array.reduce((sum, value) => sum + Math.abs(value), 0);
}
function calcAbsMean(array) {
    if (array.length === 0) return 0;
    return calcAbsSum(array) / array.length;
}
function calcVariance(array) {
    if (array.length === 0) return 0;
    const mean = calcAbsMean(array);
    return array.reduce((variance, value) => variance + Math.pow(value - mean, 2), 0) / array.length;
}
function calcArgz(x, y) {
    const vectorLength = Math.sqrt(x ** 2 + y ** 2);
    const vectorAngle = Math.atan2(-y, -x);
    return { magnitude: vectorLength, argument: vectorAngle, };
}
function extractITR(events) {
    return events.map((e, i, arr) => i > 0 ? e.time - arr[i - 1].time : 0).filter(t => t > 0);
}
//Decision functions
function handleInputDevice(e) {
    //console.dir(e);
    const pt = { x: e.clientX, y: e.clientY };
    const currentTime = Date.now();
    phase1events.push({ time: currentTime, deltaX: e.deltaX, deltaY: e.deltaY, ctrlKey: e.ctrlKey });
    phase2events.push({ time: currentTime });
    // Phase 2 sampling
    if (currentTime - lastSampleTime2 >= PHASE2_INTERVAL) {
        isSmooth = analyzeSituation();
        phase2events = [];
        lastSampleTime2 = currentTime;
    }
    // Phase 1 sampling
    if (currentTime - lastSampleTime1 >= PHASE1_INTERVAL) {
        //console.log(isSmooth);
        analyzeEvents(isSmooth, pt);
        phase1events = [];
        lastSampleTime1 = currentTime;
    }
}
function analyzeSituation() {
    let isSmooth = false;
    let resamplingSum = 0;
    let resamplingMean;
    const timeITR = extractITR(phase2events);
    const maxTimeDifference = Math.max(...timeITR);
    const minTimeDifference = Math.min(...timeITR);
    const lastIndexMax = timeITR.lastIndexOf(maxTimeDifference);
    const lastIndexMin = timeITR.lastIndexOf(minTimeDifference);
    const trimmedTimeITR = timeITR.filter((t, index) => index !== lastIndexMax && index !== lastIndexMin);
    let decreasingStreak = 0;

    //console.log(`timeITR: ${timeITR}`);
    //console.log(`trimmedTimeITR: ${trimmedTimeITR}`);

    for (let i = trimmedTimeITR.length - 1; i > Math.max(trimmedTimeITR.length - (MAX_RESAMPLING_COUNT + 1), 0); i--) {
        resamplingSum += trimmedTimeITR[i];
    }
    resamplingMean = resamplingSum / Math.min(trimmedTimeITR.length, MAX_RESAMPLING_COUNT);
    for (let i = trimmedTimeITR.length - 1; i > Math.max(trimmedTimeITR.length - (MAX_RESAMPLING_COUNT + 1), 0); i--) {
        if (trimmedTimeITR[i] - trimmedTimeITR[i - 1] >= ADJACENT_JITTER_THRESHOLD && resamplingMean >= RESAMPLING_MEAN_THRESHOLD) {
            decreasingStreak++;
            if (decreasingStreak === Math.min(MAX_RESAMPLING_COUNT, trimmedTimeITR.length - 1)) {
                isSmooth = true;
                break;
            }
        } else {
            decreasingStreak = 0;
            isSmooth = false;
        }
    }
    //console.log(`isSmooth: ${isSmooth}`);
    return isSmooth;
}
function analyzeEvents(isSmooth, pt) {
    const timeITR = extractITR(phase1events)
    const sortedTimeITR = [...timeITR].sort((a, b) => a - b);
    const trimmedTimeITR = sortedTimeITR.slice(1, -1);
    const deltaXs = phase1events.map(e => e.deltaX);
    const deltaYs = phase1events.map(e => e.deltaY);
    const ctrlKeys = phase1events.map(e => e.ctrlKey);
    const deltaXsSum = calcSum(deltaXs);
    const deltaYsSum = calcSum(deltaYs);

    const deltaXsAbsSum = calcAbsSum(deltaXs);
    const timeITR_Mean = calcAbsMean(trimmedTimeITR);
    const timeITR_Max = Math.max(...timeITR);
    const timeITR_DEV = calcVariance(trimmedTimeITR);
    const timeITR_StdDev = Math.sqrt(timeITR_DEV);

    //console.log(`timeITR_Mean: ${timeITR_Mean}, timeITR_Max: ${timeITR_Max}, timeITR_StdDev: ${timeITR_StdDev}`);
    //console.log(`sortedTimeITR: ${sortedTimeITR}`);
    //console.log(`trimmedTimeITR: ${trimmedTimeITR}`);

    if ((isSmooth || Math.abs(timeITR_Mean - 8) <= timeITR_StdDev + BOUNDARY_JITTER_THRESHOLD / 4 || Math.abs(timeITR_Mean - 16) <= timeITR_StdDev + BOUNDARY_JITTER_THRESHOLD / 4 || Math.abs(timeITR_Mean - 33) <= BOUNDARY_JITTER_THRESHOLD || Math.abs(timeITR_Max - 67) <= BOUNDARY_JITTER_THRESHOLD) && deltaYs.every(value => Number.isInteger(value))) { // MacOS' auto-smooth scroll interval series is around 8, 16, 33, 67
        //console.log('TouchPad(Auto-Smoothing)');
        touchpadDrag({ magnitude: calcArgz(deltaXsSum, deltaYsSum).magnitude, argument: calcArgz(deltaXsSum, deltaYsSum).argument });
    } else if (deltaXsAbsSum !== 0 || ctrlKeys.some(key => key === true) || deltaYs.every(value => Number.isInteger(value))) {
        if (ctrlKeys.some(key => key === true)) {
            //console.log('TouchPad(Zooming)');
            handleZoom(pt, deltaYsSum);
            handleRotate();
        } else {
            //console.log('TouchPad(Mannual-Dragging)');
            touchpadDrag({ magnitude: calcArgz(deltaXsSum, deltaYsSum).magnitude, argument: calcArgz(deltaXsSum, deltaYsSum).argument });
        }
    } else {
        //console.log('MouseWheel');
        handleZoom(pt, deltaYsSum);
        handleRotate();
    }
}
//Drag functions
function touchpadDrag(dragVector) {
    clearTimeout(rebounceTouchpad);
    rebounceTouchpad = setTimeout(() => {
        reBounceDrag();
    }, 100);
    isDragging = true;
    if (zoomAnimationFrameId !== null) {
        cancelAnimationFrame(zoomAnimationFrameId);
        zoomAnimationFrameId = null;
    }
    let currentScale = viewBox.width / INI_SIZE;
    let boundryFactor = 1;
    if (viewBox.x < minX || viewBox.x > maxX - viewBox.width || viewBox.y < minY || viewBox.y > maxY - viewBox.height) {
        boundryFactor = 0.1;
    }
    let dx = dragVector.magnitude * Math.cos(dragVector.argument);
    let dy = dragVector.magnitude * Math.sin(dragVector.argument);

    viewBox.x -= dx * currentScale * boundryFactor;
    viewBox.y -= dy * currentScale * boundryFactor;

    svg.setAttribute('viewBox', viewBox.x + ' ' + viewBox.y + ' ' + viewBox.width + ' ' + viewBox.height);
    isDragging = false;
}
function handleDrag(e) {
    isDragging = true;
    if (zoomAnimationFrameId !== null) {
        cancelAnimationFrame(zoomAnimationFrameId);
        zoomAnimationFrameId = null;
    }
    lastMousePos = { x: e.clientX, y: e.clientY };
    lastTime = Date.now();
    function onMouseMove(e) {
        let dx = e.clientX - lastMousePos.x;
        let dy = e.clientY - lastMousePos.y;
        let dt = Date.now() - lastTime;
        let scale = viewBox.width / INI_SIZE;
        viewBox.x -= dx * scale;
        viewBox.y -= dy * scale;
        svg.setAttribute('viewBox', viewBox.x + ' ' + viewBox.y + ' ' + viewBox.width + ' ' + viewBox.height);
        if (dt !== 0) {
            velocity.x = dx / dt * scale;
            velocity.y = dy / dt * scale;
        } else {
            velocity.x = 0;
            velocity.y = 0;
        }
        lastMousePos = { x: e.clientX, y: e.clientY };
        lastTime = Date.now();
    }
    function onMouseUp() {
        if (viewBox.x < minX || viewBox.x > maxX - viewBox.width || viewBox.y < minY || viewBox.y > maxY - viewBox.height) {
            reBounceDrag();
        } else {
            inertiaDrag();
        }
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
    }
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
}
function reBounceDrag() {
    let targetX = Math.max(minX, Math.min(maxX - viewBox.width, viewBox.x));
    let targetY = Math.max(minY, Math.min(maxY - viewBox.height, viewBox.y));
    if (viewBox.x !== targetX || viewBox.y !== targetY) {
        let startTime = Date.now();
        let startX = viewBox.x;
        let startY = viewBox.y;
        let distance = Math.sqrt(Math.pow(targetX - startX, 2) + Math.pow(targetY - startY, 2));
        let duration = distance / 1.5;
        function easeOutCubic(t) {
            return (--t) * t * t + 1;
        }
        function animate() {
            let time = (Date.now() - startTime) / duration;
            let progress = easeOutCubic(time);
            viewBox.x = startX + (targetX - startX) * progress;
            viewBox.y = startY + (targetY - startY) * progress;
            svg.setAttribute('viewBox', viewBox.x + ' ' + viewBox.y + ' ' + viewBox.width + ' ' + viewBox.height);
            if (time < 1.2) {
                requestAnimationFrame(animate);
            }
        }
        requestAnimationFrame(animate);
    }
    isDragging = false;
}
function inertiaDrag() {
    let friction = 0.98;
    dragAnimationFrameId = null;
    function animate() {
        viewBox.x -= velocity.x;
        viewBox.y -= velocity.y;
        svg.setAttribute('viewBox', viewBox.x + ' ' + viewBox.y + ' ' + viewBox.width + ' ' + viewBox.height);
        velocity.x *= friction;
        velocity.y *= friction;
        if (Math.abs(velocity.x) < 0.1 && Math.abs(velocity.y) < 0.1) {
            cancelAnimationFrame(dragAnimationFrameId);
            isDragging = false;
        } else {
            dragAnimationFrameId = requestAnimationFrame(animate);
        }
    }
    dragAnimationFrameId = requestAnimationFrame(animate);
}
//Zoom functions
function handleZoom(pt, deltaYsSum) {
    let dir = deltaYsSum > 0 ? 1 : -1;
    scale = Math.pow(ZOOM_STEP, dir);
    let currentScale = INI_SIZE / viewBox.width;
    let supScale = currentScale / scale;
    if (MAX_SCALE >= supScale && supScale >= MIN_SCALE) {
        zoomTo(pt, scale);
    } else if ((supScale >= MAX_SCALE || supScale <= MIN_SCALE) && (currentScale >= MIN_SCALE && currentScale <= MAX_SCALE)) {
        if (supScale >= MAX_SCALE) {
            scale = currentScale / MAX_SCALE;
        } else {
            scale = currentScale / MIN_SCALE;
        }
        zoomTo(pt, scale);
    }
}
function zoomTo(pt, scale) {
    if (!pt) {
        pt = { x: viewBox.x + 0.5 * viewBox.width, y: viewBox.y + 0.5 * viewBox.height };
    }
    const w = scale * viewBox.width;
    const h = scale * viewBox.height;
    const x = viewBox.x + ((pt.x - viewBox.x) - scale * (pt.x - viewBox.x));
    const y = viewBox.y + ((pt.y - viewBox.y) - scale * (pt.y - viewBox.y));

    targetViewBox = { x: x, y: y, width: w, height: h };

    if (zoomAnimationFrameId === null) {
        zoomAnimationFrameId = requestAnimationFrame(animateZoom);
    }
}
function animateZoom() {
    viewBox.x += (targetViewBox.x - viewBox.x) * 0.1;
    viewBox.y += (targetViewBox.y - viewBox.y) * 0.1;
    viewBox.width += (targetViewBox.width - viewBox.width) * 0.1;
    viewBox.height += (targetViewBox.height - viewBox.height) * 0.1;
    cameraProgress = (INI_SIZE / viewBox.width - MIN_SCALE) / (MAX_SCALE - MIN_SCALE);

    svg.setAttribute('viewBox', `${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`);

    if (Math.abs(viewBox.x - targetViewBox.x) > 0.01 ||
        Math.abs(viewBox.y - targetViewBox.y) > 0.01 ||
        Math.abs(viewBox.width - targetViewBox.width) > 0.01 ||
        Math.abs(viewBox.height - targetViewBox.height) > 0.01) {
        zoomAnimationFrameId = requestAnimationFrame(animateZoom);
    } else {
        zoomAnimationFrameId = null;
        if (viewBox.x < minX || viewBox.x > maxX - viewBox.width || viewBox.y < minY || viewBox.y > maxY - viewBox.height) {
            reBounceDrag();
        }
    }
}
//Rotate & Perspective functions
function handleRotate() {
    targetRotateX = (MAX_ROTATE - MIN_ROTATE) * cameraProgress;
    targetPerspective = (MAX_PERSPECTIVE - MIN_PERSPECTIVE) * cameraProgress + MIN_PERSPECTIVE;

    if (rotateAnimationFrameId === null) {
        rotateAnimationFrameId = requestAnimationFrame(animateRotate);
    }
}
function animateRotate() {
    rotateX += (targetRotateX - rotateX) * RAF_STEP;
    perspective += (targetPerspective - perspective) * RAF_STEP;

    svg.style.setProperty('--rotateX', `${rotateX}deg`);
    svg.style.setProperty('--perspective', `${perspective}px`);

    if (Math.abs(rotateX - targetRotateX) > RAF_THRESHOLD || Math.abs(perspective - targetPerspective) > RAF_THRESHOLD) {
        rotateAnimationFrameId = requestAnimationFrame(animateRotate);
    } else {
        rotateAnimationFrameId = null;
    }
}