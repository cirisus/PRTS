window.onload = function() {
    prtsPointer();
    sparklingSeriesAnimation();
    diamondSeriesAnimation();
};
function getBaseLog(x, y) {
    return Math.log(y) / Math.log(x);
}
function prtsPointer() {
    const lazyTime = 3000;
    const mouseFollow = document.getElementById('PRTS');
    const CursorStylesMapping = {
        'A': 'pointer',
        'BUTTON': 'pointer',
        'INPUT': 'input',
        'TEXTAREA': 'input',
        'SELECT': 'input',
        'OPTION': 'input',
    };

    let timeoutId;

    const resetTimer = () => {
        clearTimeout(timeoutId);
        mouseFollow.classList.remove('inert');
        timeoutId = setTimeout(() => {
            mouseFollow.classList.add('inert');
        }, lazyTime);
    };

    document.addEventListener('mousedown', e => {
        resetTimer();
        mouseFollow.classList.add('click');

        const clickEffect = document.createElement('div');
        clickEffect.className = 'prts';
        clickEffect.style.left = `${e.clientX}px`;
        clickEffect.style.top = `${e.clientY}px`;
        document.body.appendChild(clickEffect);

        clickEffect.addEventListener('animationend', () => {
            document.body.removeChild(clickEffect);
        });
    });

    document.addEventListener('mouseup', () => {
        resetTimer();
        mouseFollow.classList.remove('click');
    });

    document.addEventListener('mousemove', e => {
        resetTimer();
        mouseFollow.style.left = `${e.pageX}px`;
        mouseFollow.style.top = `${e.clientY}px`;
    });

    document.addEventListener('mouseout', () => {
        mouseFollow.classList.add('inert');
    });

    document.addEventListener('mouseover', e => {
        mouseFollow.classList.remove('inert');
        const targetElement = e.target;
        const CursorStylesMap = CursorStylesMapping[targetElement.tagName.toUpperCase()];

        if (CursorStylesMap) {
            mouseFollow.className = CursorStylesMap;
        } else {
            mouseFollow.classList.remove('pointer', 'input');
        }
    });

    resetTimer();
}
const sparklingSeriesAnimation = () => {
    setTimeout(() => {
        const element = document.querySelector('.prts_standBy');
        const seqs = [
            "010101111".split(''),
            "001101011".split(''),
            "000110101".split('')
        ];
        const duration = 800;
        let start = null;
        let index = 0;
        const curveFactor = 2.8; //must > 1; the bigger, then more linear

        const step = (timestamp) => {
            if (!start) start = timestamp;
            const progress = timestamp - start;
            const targetProgress = Math.exp(index / seqs[0].length * getBaseLog(curveFactor, duration));
            if (progress >= targetProgress) {
                seqs.forEach((seq, i) => {
                    element.style.setProperty(`--seq-${i+1}`, seq[index]);
                });
                index++;
                start = null;
            }
            if (index < seqs[0].length) {
                requestAnimationFrame(step);
            }
        };
        requestAnimationFrame(step);
    }, 400);
};
const diamondSeriesAnimation = () => {
    setTimeout(() => {
        const el = document.querySelector('.prts_Diamonds');
        const series = [
            "1010100001111111".split(''),
            "1010100001111111".split(''),
            "0000001110000000".split(''),
            "0110001001111111".split(''),
            "0001100100000011".split(''),
            "0000000010011011".split(''),
            "0000000001001101".split('')
        ];
        const duration = 1200;
        let start = null;
        let index = 0;
        const curveFactor = 3; //must > 1; the bigger, then more linear

        const step = (timestamp) => {
            if (!start) start = timestamp;
            const progress = timestamp - start;
            if (index >= series[0].length) return;
            requestAnimationFrame(step);
            const targetProgress = Math.exp(index / series[0].length * getBaseLog(curveFactor, duration));
            if (progress < targetProgress) return;
            series.forEach((serie, i) => {
                el.style.setProperty(`--seri-${i+1}`, serie[index]);
                if(i === 1) { // for seri2
                    el.style.setProperty('--seri-2-determined', serie[index] === '1' ? 'var(--daylight-dark)' : 'var(--daylight-primary)');
                }
            });
            index++;
            start = null;
        };
        requestAnimationFrame(step);
    }, 2000);
};
const diamondWithdraw = () => {
    const duration = 1200;
    const footer = $.q('#prts_footer');
    const diamonds = $.q('.prts_Diamonds');
    const footSeries = [
        "1101101110".split(''),
        "1110101100".split(''),
        "1010101010".split(''),
        "0100101000".split(''),
        "1100001100".split(''),
    ];
    const diamondReverse = [
        "11111110000101010".split(''),
        "11111110000101010".split(''),
        "00000011100000000".split(''),
        "11111110010001100".split(''),
        "11000000100110000".split(''),
        "11011001000000000".split(''),
        "10110010000000000".split('')
    ];
    let start = null;
    let index = 0;
    const curveFactor = 2.7; //must > 1; the bigger, then more linear

    const step = (timestamp) => {
        if (!start) start = timestamp;
        const progress = timestamp - start;
        const maxLength = Math.max(footSeries[0].length, diamondReverse[0].length);
        if (index >= maxLength) {
            footer.remove();
            return;
        }
        requestAnimationFrame(step);
        const targetProgress = Math.exp(index / maxLength * getBaseLog(curveFactor, duration));
        if (progress < targetProgress) return;
        if (index < footSeries[0].length) {
            footSeries.forEach((serie, i) => {
                footer.style.setProperty(`--footSeri-${i + 1}`, serie[index]);
            });
        }
        if (index < diamondReverse[0].length) {
            diamondReverse.forEach((serie, i) => {
                diamonds.style.setProperty(`--seri-${i + 1}`, serie[index]);
            });
        }
        index++;
        start = null;
    };
    requestAnimationFrame(step);
    setInterval(() => {
        $.q('#prts_top').classList.add('susp');
    },1000)
};
function prtsAuthenticator(authenData, statusCode, data) {
    if(!data.isNew) {
       switch(statusCode) {
            case 200:
                prtsProcess(authenData);
                localStorage.setItem('username', authenData[0].value);
                localStorage.setItem('password', authenData[1].value);
                break;
            case 400:
                updateStatus(0);
                break;
            case 401:
                updateStatus(1);
                break;
            case 422:
                updateStatus(0);
                break;
       }
    } else {
        switch(statusCode) {
            case 201:
                updateStatus(2);
                setInterval(() => {
                    prtsReposition();
                }, 2800);
                setInterval(() => {
                    prtsProcess(authenData);
                }, 3300);
                break;
            case 400:
                updateStatus(3);
                regexInfo(authenData);
                break;
            case 412:
                updateStatus(4);
                regexInfo(authenData);
                break;
        }
    }
}
function regexInfo(authenData) {
    toTest = authenData[1].value;
    const regex = /^(?=.*[a-z])(?=.*[A-Z]).{8,}$/;
    const targetSection = $.q('aside')
    const isInformed = $.q('prts_regex');
    const regexTip = '8 digits at least, including uppercase.'
    if(!isInformed & targetSection.childNodes.length == 0) {
        $.c('div', regexTip, targetSection, null, { id: 'prts_regex', 'data-text': regexTip});
    }

}
function updateStatus(msg) {
    let currentMsg = $.q('span.prts_error') ? $.q('span.prts_error').getAttribute('data-status') : null;
    if (!currentMsg) {
        prtsReport(msg);
    } else if(currentMsg != msg) {
        prtsReposition();
        setTimeout(() => {
            prtsReport(msg);
        }, 510);
    } else {
        return;
    }
}
function prtsReport(msg) {
    const statusText = [
        'ERR - PWD/ID Unfilled',
        'ERR - PWD/ID Mismatch',
        'ATT - New Access Granted',
        'ATT - Password Required',
        'ATT - Password Invalid',
        'WRN - Susp for Vandalism',
        'FAT - System Overload',
        'NTC - System Maintenance'
    ];
    const typeBar = $.q('span.prts_IOLabel');
    $.c('span', statusText[msg], typeBar, null, { class: 'prts_error', 'data-text': statusText[msg], 'data-status': msg });
}
function prtsReposition() {
    const errorElement = $.q('.prts_error');
    const infoElement = $.q('#prts_regex')
    if (errorElement || infoElement) {
        if(errorElement) {
        errorElement.classList.add('removed');
        }
        if(infoElement) {
        infoElement.classList.add('removed');
        }
        setTimeout(() => {
            if(errorElement) {
            errorElement.remove();
            }
            if(infoElement) {
            infoElement.remove();
            }
        }, 500);
    }
}
function prtsProcess(authenData) {
    diamondWithdraw();
    const partialFadeOut = document.querySelectorAll('span.prts_IOLabel');
    const globalFadeout = document.querySelector('.prts_authentication');
    partialFadeOut.forEach(element => element.style.animation = 'main_IOLabel_FadeOut 1s cubic-bezier(0.8, 0, 0.75, 0) forwards');
    globalFadeout.classList.add('fadeout');
        let prts_IOInput = document.querySelector('.prts_IOInput');
        let classNames = ['prts_Mask', 'prts_Loader','prts_permitted'];
        let loaderElement, permittedElement;
        classNames.forEach(className => {
            let newDiv = document.createElement('div');
            newDiv.className = className;
            prts_IOInput.appendChild(newDiv);
            if (className === 'prts_Loader') {
                loaderElement = newDiv;
            }
            if (className === 'prts_permitted') {
                permittedElement = newDiv;
            }
        });
        if (loaderElement) {
            for (let j = 0; j < 4; j++) {
                let newDiv = document.createElement('div');
                newDiv.className = 'prts_Verifactor';
                loaderElement.appendChild(newDiv);
            }
        }
        if (permittedElement) {
            const confirmTexts = ['Administrator', 'authority', 'welcome'];

            for (let i = 0; i < 3; i++) {
                let prts_confirm = document.createElement('div');
                prts_confirm.className = 'prts_confirm';
                prts_confirm.textContent = confirmTexts[i];
                permittedElement.appendChild(prts_confirm);
            }
        }
        authenData.forEach(data => {
            data.blur();
            data.style.pointerEvents = "none";
        });
    let loader = document.querySelector('.prts_Loader');
    let verifactors = document.getElementsByClassName('prts_Verifactor');

    if (loader && verifactors.length === 4) {
        prtsOutput(0, 1300);
    }
    monitor_Destroy_Inject($.q('#prts_authenticationIO'), 'global_LightOut');
}
function monitor_Destroy_Inject(toDestroy, tickName) {
    if(toDestroy) {
    $.l('animationend', toDestroy, (e) => {
        if (e.animationName === tickName) {
            toDestroy.remove();
            initializeMap();
        }
    });
    }
}
function prtsOutput(loaderDelayID, permissionDelayID) {
    setTimeout(() => {
    let element = document.querySelector('.prts_IOInput');
    let postSeqs = [
        "010222222222222222".split(''),//Background
        "000101111111111111".split(''),//Loader
        "000001111111111010".split(''),//Outline
        "000102011111111111".split(''),//Qua1
        "000100002011111111".split(''),//Qua2
        "000100000002011111".split(''),//Qua3
        "000100000000002011".split(''),//Qua4
        "111100000000000000".split('') //InputArea
    ];
    let duration = 750;
    let interval = duration / postSeqs[0].length;
    let index = 0;

    let verifactors = document.getElementsByClassName('prts_Verifactor');

    let intervalId = setInterval(() => {
        postSeqs.map((seq, i) => {
            element.style.setProperty('--postSeq-' + (i+1), seq[index]);
            if (i >= 3 && i < 7) {
                verifactors[i-3].innerHTML = seq[index] === '0' ? '' : seq[index] === '1' ? '/' : '*';
            }
        });
        index++;
        if (index >= postSeqs[0].length) {
            clearInterval(intervalId);
        }
    }, interval);
}, loaderDelayID);

    setTimeout(() => {
        let element = document.querySelector('.prts_permitted');
        let postSeris = [
            "1001".split(''),
            "0101".split('')
        ];
        let duration = 350;
        let interval = duration / postSeris[0].length;
        let index = 0;

        let intervalId = setInterval(() => {
            postSeris.map((seri, i) => {
                element.style.setProperty('--postSeri-' + (i+1), seri[index]);
            });
            index++;
            if (index >= postSeris[0].length) {
                clearInterval(intervalId);
            }
        }, interval);
    }, permissionDelayID);
    //window.location.href = 'http://127.0.0.1:5500/SIOS/Terra.html';
}