var $ = {
    q: (e) => document.querySelector(e),
    l: (e, s = document, ...h) => {
        s.addEventListener(e, (event) => {
            h.forEach(h => h(event));
        });
    },
    rl: (e, s = document, ...h) => {
        s.removeEventListener(e, (event) => {
            h.forEach(h => h(event));
        })
    },
    i: (e) => document.getElementById(e),
    s: (el, attrs) => {
        for (let key in attrs) {
            if (attrs.hasOwnProperty(key)) {
                el.setAttribute(key, attrs[key]);
            }
        }
    },
    c: (e, i, p, ns, attrs) => {
        var el = ns ? document.createElementNS(ns, e) : document.createElement(e);
        if (i)
            el[(e === "img" || e === "video" || e === "audio") ? "src" : "innerHTML"] = i;
        if (p)
            p.append(el);
        if (e === "img")
            el.draggable = false;
        if (attrs)
            $.s(el, attrs);
        return el;
    }
};

const SILENCE = 1500;
let IODebounceTimer;

function IODebounce(func, delay) {
    return function(...args) {
        clearTimeout(IODebounceTimer);
        IODebounceTimer = setTimeout(() => func.apply(this, args), delay);
    };
}

const debouncedLogin = IODebounce(prtsLogin, SILENCE);
const usernameInput = $.i('prts_username');
const passwordInput = $.i('prts_password');

if (usernameInput) {
    $.l('input', usernameInput, debouncedLogin, prtsReposition);
    $.l('keydown', usernameInput, (event) => {
        if (event.key === 'Enter') {
            clearTimeout(IODebounceTimer);
            prtsLogin();
        }
    });
}

if (passwordInput) {
    $.l('input', passwordInput, debouncedLogin, prtsReposition);
    $.l('keydown', passwordInput, (event) => {
        if (event.key === 'Enter') {
            clearTimeout(IODebounceTimer);
            prtsLogin();
        }
    });
}

function prtsLogin() {
    let authenData = [
        $.i('prts_username'),
        $.i('prts_password')
    ];

    fetch('http://localhost:3000/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username: authenData[0].value, password: authenData[1].value })
        })
        .then(response => {
            return response.json().then(data => {
                if (response.status) {
                    prtsAuthenticator(authenData, response.status, data);
                } else {
                    throw new Error('Unexpected response status');
                }
            });
        })
        .catch(error => {
            console.error('Error:', error);
            return error;
        });
}