let svgLayers = Array.from(document.querySelectorAll('body > svg'));
////
const INI_SIZE = 1200;//Initial size of the map
const minX = -600, minY = -700, maxX = 2200, maxY = 1700;//Boundary of the map
const RAF_STEP = 0.1;//The minimum interval used for keyframe animation
const RAF_THRESHOLD = 0.01;//Threshold for determining whether keyframe animation continues
const ADJACENT_JITTER_THRESHOLD = -2;
const BOUNDARY_JITTER_THRESHOLD = 4;
const MAX_RESAMPLING_COUNT = 5;
const RESAMPLING_MEAN_THRESHOLD = 6;
const PHASE1_INTERVAL = 4; // Phase 1 sampling interval
const PHASE2_INTERVAL = 200; // Phase 2 sampling interval
let svg = document.getElementById('mapSvg');
let scaleBar = document.getElementById('scaleRate');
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
/*
svg.addEventListener('wheel', function (event) {
    event.preventDefault();
    handleInputDevice(event);
}, { passive: false });
svg.addEventListener('mousedown', handleDrag);
*/
svgLayers.forEach(svg => {
    svg.addEventListener('wheel', function (event) {
        event.preventDefault();
        handleInputDevice(event);
    }, { passive: false });

    svg.addEventListener('mousedown', function(event) {
        handleDrag(event, svgLayers);
    });

    svg.addEventListener('click', function(e) {
        testPOS(e);
    });
});
function testPOS(e) {
    const svg = svgLayers[0];
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');

    // 获取 SVG 的边界矩形
    const svgRect = svg.getBoundingClientRect();

    // 创建一个 SVGPoint 对象
    const point = svg.createSVGPoint();
    point.x = e.clientX - svgRect.left;
    point.y = e.clientY - svgRect.top;

    // 转换为 SVG 坐标系
    const svgPoint = point.matrixTransform(svg.getScreenCTM().inverse());

    // 设置矩形的属性，使其中心位于鼠标点击位置
    const rectSize = 50; // 矩形的边长
    rect.setAttribute('x', Math.ceil(svgPoint.x - rectSize / 2));
    rect.setAttribute('y', Math.ceil(svgPoint.y - rectSize / 2));
    rect.setAttribute('width', rectSize); // 矩形宽度
    rect.setAttribute('height', rectSize); // 矩形高度
    rect.setAttribute('fill', 'wheat'); // 矩形填充颜色

    // 将矩形添加到 SVG 中
    svg.appendChild(rect);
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
        console.log(isSmooth);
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
        console.log('TouchPad(Auto-Smoothing)');
        touchpadDrag({ magnitude: calcArgz(deltaXsSum, deltaYsSum).magnitude, argument: calcArgz(deltaXsSum, deltaYsSum).argument });
    } else if (deltaXsAbsSum !== 0 || ctrlKeys.some(key => key === true) || deltaYs.every(value => Number.isInteger(value))) {
        if (ctrlKeys.some(key => key === true)) {
            console.log('TouchPad(Zooming)');
            handleZoom(pt, deltaYsSum);
            handleRotate();
            decideLevel();
        } else {
            console.log('TouchPad(Mannual-Dragging)');
            touchpadDrag({ magnitude: calcArgz(deltaXsSum, deltaYsSum).magnitude, argument: calcArgz(deltaXsSum, deltaYsSum).argument });
        }
    } else {
        //console.log('MouseWheel');
        handleZoom(pt, deltaYsSum);
        handleRotate();
        decideLevel();
    }
}
//Drag functions
function touchpadDrag(dragVector) {
    updateThumbNail();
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
    svgLayers.forEach(svg => {
        svg.setAttribute('viewBox', viewBox.x + ' ' + viewBox.y + ' ' + viewBox.width + ' ' + viewBox.height);
    });
    isDragging = false;
}
function handleDrag(e, svgLayers) {
    isDragging = true;
    if (zoomAnimationFrameId !== null) {
        cancelAnimationFrame(zoomAnimationFrameId);
        zoomAnimationFrameId = null;
    }
    lastMousePos = { x: e.clientX, y: e.clientY };
    lastTime = Date.now();

    function onMouseMove(e) {
        updateThumbNail();
        let dx = e.clientX - lastMousePos.x;
        let dy = e.clientY - lastMousePos.y;
        let dt = Date.now() - lastTime;
        let scale = viewBox.width / INI_SIZE;

        svgLayers.forEach(svg => {
            viewBox.x -= dx * scale;
            viewBox.y -= dy * scale;
            svg.setAttribute('viewBox', viewBox.x + ' ' + viewBox.y + ' ' + viewBox.width + ' ' + viewBox.height);
        });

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
            svgLayers.forEach(svg => {
                svg.setAttribute('viewBox', viewBox.x + ' ' + viewBox.y + ' ' + viewBox.width + ' ' + viewBox.height);
            });
            updateThumbNail();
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
        updateThumbNail();
        viewBox.x -= velocity.x;
        viewBox.y -= velocity.y;
        svgLayers.forEach(svg => {
            svg.setAttribute('viewBox', viewBox.x + ' ' + viewBox.y + ' ' + viewBox.width + ' ' + viewBox.height);
        });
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

    svgLayers.forEach(svg => {
        svg.setAttribute('viewBox', `${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`);
    });
    scaleBar.style.setProperty('--progress', cameraProgress.toString());
    updateThumbNail();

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
function decideLevel() {
    let gElements = svg.querySelectorAll('g');
    gElements.forEach(g => {
        if (cameraProgress >= 0 && cameraProgress < 0.33) {
            g.setAttribute('class', 'level1');
        } else if (cameraProgress >= 0.33 && cameraProgress < 0.67) {
            g.setAttribute('class', 'level2');
        } else {
            g.setAttribute('class', 'level3');
        }
    });
}
//Thumbnail functions
const thumbRatio = 0.1;
const thumbNail = document.getElementById('thumbNail');
const visibleRect = document.createElement('div');
thumbNail.appendChild(visibleRect);
const borderWidth = maxX - minX;
const borderHeight = maxY - minY;
thumbNail.style.width = borderWidth * thumbRatio + 'px';
thumbNail.style.height = borderHeight * thumbRatio + 'px';

function updateThumbNail() {
    const borderRect = thumbNail.getBoundingClientRect();
    const currentSize = {w: (viewBox.width / borderWidth) * borderRect.width, h: (viewBox.height / borderHeight) * borderRect.height};
    const currentPos = {x: viewBox.x, y: viewBox.y};

    visibleRect.style.width = currentSize.w + 'px';
    visibleRect.style.height = currentSize.h + 'px';
    visibleRect.style.left = ((currentPos.x - minX) / borderWidth) * borderRect.width - 4 + 'px';
    visibleRect.style.top = ((currentPos.y - minY) / borderHeight) * borderRect.height - 4 + 'px';
}