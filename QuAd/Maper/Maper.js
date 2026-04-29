const HEX_SIZE = 25;
const ROW_NUM = 30;
const COL_NUM = 35;

// 计算六边形的宽度和高度
function calculateHexDimensions(hexRadius) {
    const hexWidth = Math.sqrt(3) * hexRadius;
    const hexHeight = 2 * hexRadius;
    const hexVertDist = hexHeight * 3 / 4;
    return { hexWidth, hexHeight, hexVertDist };
}

// 创建一个六边形的点坐标
function createHexagonPoints(x, y, hexRadius) {
    const points = [];
    for (let i = 0; i < 6; i++) {
        const angle = Math.PI / 3 * i - Math.PI / 6;
        const px = x + hexRadius * Math.cos(angle);
        const py = y + hexRadius * Math.sin(angle);
        points.push(`${px},${py}`);
    }
    return points.join(" ");
}

// 清空 SVG 元素中的所有子元素
function clearSvg(svg) {
    while (svg.firstChild) {
        svg.removeChild(svg.firstChild);
    }
}

// 在 SVG 中添加一个六边形
function addHexagonToSvg(svg, x, y, hexRadius) {
    const hex = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
    hex.setAttribute("points", createHexagonPoints(x, y, hexRadius));
    hex.setAttribute("stroke", "black");
    hex.setAttribute("fill", "none");
    svg.appendChild(hex);
}

// 构建六边形网格
function buildHexGrid(svg, rows, cols, hexRadius) {
    const { hexWidth, hexHeight, hexVertDist } = calculateHexDimensions(hexRadius);

    clearSvg(svg);

    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const xOffset = col * hexWidth + (row % 2) * (hexWidth / 2);
            const yOffset = row * hexVertDist;
            addHexagonToSvg(svg, xOffset, yOffset, hexRadius);
        }
    }
}

window.onload = function() {
    const svg = document.getElementById("svg");
    const hexSizeInput = document.getElementById("hexSize");
    const rowNumInput = document.getElementById("rowNum");
    const colNumInput = document.getElementById("colNum");
    const hexSizeValue = document.getElementById("hexSizeValue");
    const rowNumValue = document.getElementById("rowNumValue");
    const colNumValue = document.getElementById("colNumValue");

    let viewBox = { x: 0, y: 0, width: 800, height: 800 };

    function updateViewBox() {
        svg.setAttribute("viewBox", `${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`);
    }

    function generateGrid() {
        const hexSize = parseInt(hexSizeInput.value, 10);
        const rowNum = parseInt(rowNumInput.value, 10);
        const colNum = parseInt(colNumInput.value, 10);
        buildHexGrid(svg, rowNum, colNum, hexSize);
    }

    hexSizeInput.addEventListener("input", function() {
        hexSizeValue.textContent = hexSizeInput.value;
        generateGrid();
    });

    rowNumInput.addEventListener("input", function() {
        rowNumValue.textContent = rowNumInput.value;
        generateGrid();
    });

    colNumInput.addEventListener("input", function() {
        colNumValue.textContent = colNumInput.value;
        generateGrid();
    });

    document.addEventListener("keydown", function(event) {
        const step = 10;
        const zoomFactor = 1.1;

        if (event.metaKey) {
            switch (event.key) {
                case '+':
                case '=': // Some keyboards use '=' for '+'
                    event.preventDefault();
                    viewBox.width /= zoomFactor;
                    viewBox.height /= zoomFactor;
                    break;
                case '-':
                    event.preventDefault();
                    viewBox.width *= zoomFactor;
                    viewBox.height *= zoomFactor;
                    break;
                case 'r':
                    event.preventDefault();
                    viewBox = { x: 0, y: 0, width: 800, height: 800 };
                    break;
            }
        } else {
            switch (event.key) {
                case 'ArrowUp':
                    viewBox.y += step;
                    break;
                case 'ArrowDown':
                    viewBox.y -= step;
                    break;
                case 'ArrowLeft':
                    viewBox.x += step;
                    break;
                case 'ArrowRight':
                    viewBox.x -= step;
                    break;
            }
        }

        updateViewBox();
    });

    // 初始生成网格
    generateGrid();
    updateViewBox();
    initialControl();
};