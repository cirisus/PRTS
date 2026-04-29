const svgNS = "http://www.w3.org/2000/svg";
var svg;
var scaleBar;
var thumbNail;
var visibleRect;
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
const thumbRatio = 0.1;
const borderWidth = maxX - minX;
const borderHeight = maxY - minY;
function initializeMap() {
    let mainArea = $.q('section[main-area]');
    svg = $.c('svg',0,mainArea,svgNS, {id: 'mapSvg', 'viewBox': '0 0 1200 1200'});
    scaleBar = $.c('div',0,mainArea,0,{id: 'scaleRate'});
    $.c('div',0,scaleBar,0,0);
    thumbNail = $.c('div',0,mainArea,0,{id: 'thumbNail'});
    visibleRect = $.c('div',0,thumbNail,0,0);
    thumbNail.style.width = borderWidth * thumbRatio + 'px';
    thumbNail.style.height = borderHeight * thumbRatio + 'px';
    terraLanding();
    drawMap();
    updateThumbNail();
}