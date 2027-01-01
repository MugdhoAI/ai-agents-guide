// Regression tests for script.js, run with: node test/script.test.js
//
// The page script reads the saved theme from localStorage as its very
// first step, with no error handling. In browsers that refuse storage
// access (blocked cookies/storage, some private modes), that read
// throws, the whole script dies, and every enhancement on the page
// stops working: the mobile menu will not open, the theme button does
// nothing, and the copy buttons are dead. These tests drive the real
// script.js in a vm with a small fake DOM and hostile storage.

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const test = require('node:test');
const assert = require('node:assert');

const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');

function makeClassList() {
    const classes = new Set();
    return {
        add: (name) => classes.add(name),
        contains: (name) => classes.has(name),
        toggle: (name, force) => {
            const on = force === undefined ? !classes.has(name) : Boolean(force);
            if (on) classes.add(name); else classes.delete(name);
            return on;
        },
        remove: (name) => classes.delete(name),
    };
}

function makeElement() {
    return {
        classList: makeClassList(),
        textContent: '',
        listeners: {},
        attrs: {},
        dataset: {},
        focused: false,
        children: [],
        style: {},
        appendChild(child) { child.parent = this; this.children.push(child); },
        remove() {
            this.removed = true;
            if (this.parent && this.parent.children) {
                this.parent.children = this.parent.children.filter((c) => c !== this);
            }
        },
        select() { this.selected = true; },
        addEventListener(type, fn) {
            (this.listeners[type] = this.listeners[type] || []).push(fn);
        },
        setAttribute(name, value) { this.attrs[name] = value; },
        getAttribute(name) { return name in this.attrs ? this.attrs[name] : null; },
        removeAttribute(name) { delete this.attrs[name]; },
        focus() { this.focused = true; },
        querySelector: () => null,
        querySelectorAll: () => [],
    };
}

function click(element, event = {}) {
    for (const fn of element.listeners.click || []) fn({ target: element, ...event });
}

// storage: object with getItem/setItem, or the string 'denied' to make
// both throw, like a browser refusing storage access.
function loadPage(storage, options = {}) {
    const body = makeElement();
    const nav = makeElement();
    const theme = makeElement();
    const menubtn = makeElement();
    const navLink = makeElement();
    nav.querySelectorAll = (selector) => (selector === 'a' ? [navLink] : []);
    nav.contains = (el) => el === nav || el === navLink;
    menubtn.contains = (el) => el === menubtn;
    const documentListeners = {};
    const codeText = makeElement(); codeText.innerText = 'npm test';
    const copyBtn = makeElement(); copyBtn.textContent = 'Copy';
    const codeBlock = makeElement();
    codeBlock.querySelector = (sel) => ({ '.copy': copyBtn, code: codeText })[sel] || null;
    const promptText = makeElement(); promptText.innerText = 'Fix the failing test';
    const promptBtn = makeElement(); promptBtn.textContent = 'Copy prompt';
    const promptBlock = makeElement();
    promptBlock.querySelector = (sel) => ({ '.copy-prompt': promptBtn, p: promptText })[sel] || null;
    const tocLinks = [];
    const sections = {};
    let searchElements = null;
    if (options.search) {
        const searchInput = makeElement(); searchInput.value = '';
        const searchResults = makeElement(); searchResults.setAttribute('hidden', '');
        const searchClear = makeElement(); searchClear.setAttribute('hidden', '');
        const searchStatus = makeElement();
        sections['guide-search'] = searchInput;
        sections['search-results'] = searchResults;
        sections['search-clear'] = searchClear;
        sections['search-status'] = searchStatus;
        searchElements = { searchInput, searchResults, searchClear, searchStatus };
    }
    if (options.toc) {
        for (const id of ['s0', 's1']) {
            const link = makeElement();
            link.attrs.href = '#' + id;
            tocLinks.push(link);
            const section = makeElement();
            section.id = id;
            sections[id] = section;
        }
    }
    let observerCallback = null;
    const observed = [];
    const timers = [];
    const copied = [];
    const documentStub = {
        body,
        querySelector: (selector) => ({ nav, '.theme': theme, '.menubtn': menubtn })[selector] || null,
        querySelectorAll: (sel) => ({ '.code': [codeBlock], '.prompt': [promptBlock], '.toc a': tocLinks })[sel] || [],
        getElementById: (id) => sections[id] || null,
        createElement: () => makeElement(),
        execCommand: (command) => {
            if (command === 'copy' && options.fallbackCopyWorks) {
                const area = body.children[body.children.length - 1];
                copied.push(area.value);
                return true;
            }
            return false;
        },
        addEventListener(type, fn) {
            (documentListeners[type] = documentListeners[type] || []).push(fn);
        },
    };
    const localStorage = storage === 'denied'
        ? {
            getItem() { throw new Error('storage access denied'); },
            setItem() { throw new Error('storage access denied'); },
        }
        : storage;
    const mediaListeners = [];
    const wideListeners = [];
    const mediaQuery = {
        matches: Boolean(options.systemDark),
        media: '(prefers-color-scheme: dark)',
        addEventListener: (type, fn) => { if (type === 'change') mediaListeners.push(fn); },
    };
    const wideQuery = {
        matches: false,
        media: '(min-width: 651px)',
        addEventListener: (type, fn) => { if (type === 'change') wideListeners.push(fn); },
    };
    const sandbox = {
        document: documentStub,
        localStorage,
        matchMedia: (query) => (query.includes('min-width') ? wideQuery : mediaQuery),
        navigator: options.noClipboard ? {} : { clipboard: { writeText: async (text) => {
            if (options.clipboardFails) throw new Error('denied');
            copied.push(text);
        } } },
        IntersectionObserver: class {
            constructor(callback) { observerCallback = callback; }
            observe(el) { observed.push(el); }
        },
        setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
        clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].fn = null; },
    };
    if (options.serviceWorker) {
        sandbox.navigator.serviceWorker = options.serviceWorker;
    }
    if (options.protocol) {
        sandbox.location = { protocol: options.protocol, href: '' };
    } else if (options.search) {
        sandbox.location = { protocol: 'file:', href: '' };
    }
    if (options.console) {
        sandbox.console = options.console;
    }
    vm.createContext(sandbox);
    let loadError = null;
    try {
        vm.runInContext(source, sandbox);
    } catch (error) {
        loadError = error;
    }
    const setSystemDark = (dark) => {
        mediaQuery.matches = dark;
        for (const fn of mediaListeners) fn({ matches: dark });
    };
    const setWide = (wide) => {
        wideQuery.matches = wide;
        for (const fn of wideListeners) fn({ matches: wide });
    };
    const intersect = (id) => observerCallback([{ isIntersecting: true, target: sections[id] }]);
    return { body, nav, theme, menubtn, navLink, documentListeners, copyBtn, promptBtn, timers, copied, loadError, setSystemDark, setWide, tocLinks, observed, intersect, searchElements, sandbox };
}

function memoryStorage(initial = {}) {
    const data = { ...initial };
    return {
        data,
        getItem: (key) => (key in data ? data[key] : null),
        setItem: (key, value) => { data[key] = String(value); },
    };
}

test('when storage access is denied the menu and theme still work', () => {
    const page = loadPage('denied');
    assert.strictEqual(page.loadError, null,
        `script should survive denied storage, got: ${page.loadError}`);
    click(page.menubtn);
    assert.ok(page.nav.classList.contains('open'), 'menu should open');
    click(page.theme);
    assert.ok(page.body.classList.contains('dark'), 'theme should toggle');
});

test('a saved dark theme is applied on load', () => {
    const page = loadPage(memoryStorage({ 'agents-theme': 'dark' }));
    assert.strictEqual(page.loadError, null);
    assert.ok(page.body.classList.contains('dark'));
    assert.strictEqual(page.theme.textContent, '☀');
});

test('toggling the theme saves the choice when storage works', () => {
    const storage = memoryStorage();
    const page = loadPage(storage);
    click(page.theme);
    assert.strictEqual(storage.data['agents-theme'], 'dark');
    assert.strictEqual(page.theme.textContent, '☀');
    click(page.theme);
    assert.strictEqual(storage.data['agents-theme'], 'light');
});

test('when saving throws, the theme still toggles and the icon updates', () => {
    const storage = {
        getItem: () => null,
        setItem() { throw new Error('quota exceeded'); },
    };
    const page = loadPage(storage);
    assert.strictEqual(page.loadError, null);
    click(page.theme);
    assert.ok(page.body.classList.contains('dark'));
    assert.strictEqual(page.theme.textContent, '☀');
});

test('with no saved theme the system dark preference is followed', () => {
    const page = loadPage(memoryStorage(), { systemDark: true });
    assert.strictEqual(page.loadError, null);
    assert.ok(page.body.classList.contains('dark'));
    assert.strictEqual(page.theme.textContent, '☀');
});

test('a saved light theme wins over the system dark preference', () => {
    const page = loadPage(memoryStorage({ 'agents-theme': 'light' }), { systemDark: true });
    assert.strictEqual(page.loadError, null);
    assert.ok(!page.body.classList.contains('dark'));
    assert.strictEqual(page.theme.textContent, '☾');
});

test('the theme button reports its pressed state', () => {
    const page = loadPage(memoryStorage({ 'agents-theme': 'dark' }));
    assert.strictEqual(page.theme.attrs['aria-pressed'], 'true');
    click(page.theme);
    assert.strictEqual(page.theme.attrs['aria-pressed'], 'false');
});

test('Escape closes the open menu and returns focus to the menu button', () => {
    const page = loadPage(memoryStorage());
    click(page.menubtn);
    assert.ok(page.nav.classList.contains('open'));
    assert.strictEqual(page.menubtn.attrs['aria-expanded'], 'true');
    for (const fn of page.documentListeners.keydown || []) fn({ key: 'Escape' });
    assert.ok(!page.nav.classList.contains('open'));
    assert.strictEqual(page.menubtn.attrs['aria-expanded'], 'false');
    assert.ok(page.menubtn.focused);
});

test('choosing a nav link closes the mobile menu', () => {
    const page = loadPage(memoryStorage());
    click(page.menubtn);
    assert.ok(page.nav.classList.contains('open'));
    click(page.navLink);
    assert.ok(!page.nav.classList.contains('open'));
    assert.strictEqual(page.menubtn.attrs['aria-expanded'], 'false');
});

test('copy buttons copy the code and prompt text, then restore their label', async () => {
    const page = loadPage(memoryStorage());
    click(page.copyBtn);
    click(page.promptBtn);
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepStrictEqual(page.copied, ['npm test', 'Fix the failing test']);
    assert.strictEqual(page.copyBtn.textContent, 'Copied!');
    for (const t of page.timers) if (t.fn) t.fn();
    assert.strictEqual(page.copyBtn.textContent, 'Copy');
    assert.strictEqual(page.promptBtn.textContent, 'Copy prompt');
});

test('rapid repeat copy clicks still restore the original label', async () => {
    const page = loadPage(memoryStorage());
    click(page.copyBtn);
    await new Promise((resolve) => setImmediate(resolve));
    click(page.copyBtn);
    await new Promise((resolve) => setImmediate(resolve));
    assert.strictEqual(page.copyBtn.textContent, 'Copied!');
    for (const t of page.timers) if (t.fn) t.fn();
    assert.strictEqual(page.copyBtn.textContent, 'Copy');
});

test('a denied clipboard reports copy unavailable and restores the label', async () => {
    const page = loadPage(memoryStorage(), { clipboardFails: true });
    click(page.copyBtn);
    await new Promise((resolve) => setImmediate(resolve));
    assert.strictEqual(page.copyBtn.textContent, 'Copy unavailable');
    for (const t of page.timers) if (t.fn) t.fn();
    assert.strictEqual(page.copyBtn.textContent, 'Copy');
});

test('with no saved theme, system theme changes apply live', () => {
    const page = loadPage(memoryStorage());
    assert.ok(!page.body.classList.contains('dark'));
    page.setSystemDark(true);
    assert.ok(page.body.classList.contains('dark'));
    assert.strictEqual(page.theme.attrs['aria-pressed'], 'true');
    page.setSystemDark(false);
    assert.ok(!page.body.classList.contains('dark'));
});

test('a saved or manually chosen theme ignores system changes', () => {
    const saved = loadPage(memoryStorage({ 'agents-theme': 'light' }));
    saved.setSystemDark(true);
    assert.ok(!saved.body.classList.contains('dark'));

    const manual = loadPage(memoryStorage());
    click(manual.theme);
    assert.ok(manual.body.classList.contains('dark'));
    manual.setSystemDark(false);
    assert.ok(manual.body.classList.contains('dark'), 'manual choice should win');
});

test('when the clipboard API is denied, the fallback copy still works', async () => {
    const page = loadPage(memoryStorage(), { clipboardFails: true, fallbackCopyWorks: true });
    click(page.copyBtn);
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepStrictEqual(page.copied, ['npm test']);
    assert.strictEqual(page.copyBtn.textContent, 'Copied!');
    const live = page.body.children.find((el) => el.attrs['aria-live'] === 'polite');
    assert.ok(live, 'a polite live region should announce the result');
    assert.strictEqual(live.textContent, 'Copied to clipboard');
});

test('without a clipboard API at all, the fallback copy is used', async () => {
    const page = loadPage(memoryStorage(), { noClipboard: true, fallbackCopyWorks: true });
    click(page.promptBtn);
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepStrictEqual(page.copied, ['Fix the failing test']);
    assert.strictEqual(page.promptBtn.textContent, 'Copied!');
});

test('clicking outside the open menu closes it, clicking inside does not', () => {
    const page = loadPage(memoryStorage());
    click(page.menubtn);
    const outside = makeElement();
    for (const fn of page.documentListeners.click || []) fn({ target: page.nav });
    assert.ok(page.nav.classList.contains('open'), 'inside click keeps it open');
    for (const fn of page.documentListeners.click || []) fn({ target: outside });
    assert.ok(!page.nav.classList.contains('open'), 'outside click closes it');
    assert.strictEqual(page.menubtn.attrs['aria-expanded'], 'false');
});

test('widening past the mobile breakpoint closes the menu', () => {
    const page = loadPage(memoryStorage());
    click(page.menubtn);
    assert.ok(page.nav.classList.contains('open'));
    page.setWide(true);
    assert.ok(!page.nav.classList.contains('open'));
});

test('the table of contents highlights the section being read', () => {
    const page = loadPage(memoryStorage(), { toc: true });
    assert.strictEqual(page.observed.length, 2);
    page.intersect('s1');
    assert.ok(page.tocLinks[1].classList.contains('active'));
    assert.strictEqual(page.tocLinks[1].attrs['aria-current'], 'location');
    assert.ok(!page.tocLinks[0].classList.contains('active'));
    page.intersect('s0');
    assert.ok(page.tocLinks[0].classList.contains('active'));
    assert.ok(!page.tocLinks[1].classList.contains('active'));
    assert.strictEqual(page.tocLinks[1].attrs['aria-current'], undefined);
});

test('each guide links to the previous and next guide', () => {
    const order = ['freebuff.html', 'codex.html', 'claude-code.html', 'hermes.html', 'gemini-cli.html'];
    order.forEach((file, i) => {
        const html = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
        const prev = i > 0 ? order[i - 1] : 'index.html';
        const next = i < order.length - 1 ? order[i + 1] : 'index.html';
        assert.ok(html.includes(`rel="prev" href="${prev}"`), `${file} prev link`);
        assert.ok(html.includes(`rel="next" href="${next}"`), `${file} next link`);
    });
});

test('every page has a favicon, theme colour, and share metadata', () => {
    const pages = ['index.html', 'concepts.html', 'codex.html', 'claude-code.html', 'hermes.html', 'gemini-cli.html', 'freebuff.html', '404.html'];
    const titles = new Set();
    for (const file of pages) {
        const html = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
        assert.ok(html.includes('rel="icon" href="assets/favicon.svg"'), `${file} favicon`);
        assert.ok(html.includes('name="theme-color"'), `${file} theme colour`);
        titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
        if (file !== '404.html') {
            const canonical = html.match(/rel="canonical" href="([^"]+)"/)[1];
            assert.ok(html.includes(`property="og:url" content="${canonical}"`), `${file} og url matches canonical`);
            assert.ok(html.includes('name="twitter:card" content="summary_large_image"'), `${file} twitter card`);
        }
    }
    assert.strictEqual(titles.size, pages.length, 'page titles are unique');
    assert.ok(fs.existsSync(path.join(__dirname, '..', 'assets', 'favicon.svg')));
});

test('pages carry basic accessibility semantics', () => {
    const pages = ['index.html', 'concepts.html', 'codex.html', 'claude-code.html', 'hermes.html', 'gemini-cli.html', 'freebuff.html', '404.html'];
    for (const file of pages) {
        const html = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
        assert.ok(!/<button(?![^>]*type=)/.test(html), `${file} buttons declare their type`);
        assert.ok(html.includes('id="main" tabindex="-1"'), `${file} skip link target can take focus`);
        assert.ok(html.includes('aria-label="Primary"'), `${file} primary nav is labelled`);
        if (html.includes('class="toc"')) {
            assert.ok(html.includes('aria-label="On this page"'), `${file} toc is labelled`);
        }
        for (const pre of html.match(/<pre[^>]*>/g) || []) {
            assert.ok(pre.includes('tabindex="0"'), `${file} code blocks are keyboard scrollable`);
        }
    }
});

test('registers the service worker on HTTPS', () => {
    const calls = [];
    const page = loadPage(memoryStorage(), {
        protocol: 'https:',
        serviceWorker: {
            register(url) {
                calls.push(url);
                return Promise.resolve();
            }
        }
    });

    assert.strictEqual(page.loadError, null);
    assert.deepStrictEqual(calls, ['./service-worker.js']);
});

test('does not register a service worker for local files', () => {
    const calls = [];
    const page = loadPage(memoryStorage(), {
        protocol: 'file:',
        serviceWorker: {
            register(url) {
                calls.push(url);
                return Promise.resolve();
            }
        }
    });

    assert.strictEqual(page.loadError, null);
    assert.deepStrictEqual(calls, []);
    click(page.theme);
    assert.ok(page.body.classList.contains('dark'));
});

test('unsupported browsers retain existing functionality', () => {
    const page = loadPage(memoryStorage(), {
        protocol: 'https:'
    });

    assert.strictEqual(page.loadError, null);
    click(page.menubtn);
    assert.ok(page.nav.classList.contains('open'));
});

test('service worker registration failure is handled safely', async () => {
    const warnings = [];
    const page = loadPage(memoryStorage(), {
        protocol: 'https:',
        serviceWorker: {
            register() {
                return Promise.reject(new Error('Registration denied'));
            }
        },
        console: {
            warn(...args) {
                warnings.push(args);
            }
        }
    });

    await Promise.resolve();

    assert.strictEqual(page.loadError, null);
    assert.strictEqual(warnings.length, 1);
    click(page.theme);
    assert.ok(page.body.classList.contains('dark'));
});

const workerSource = fs.readFileSync(
    path.join(__dirname, '..', 'service-worker.js'),
    'utf8'
);

function loadWorker() {
    const handlers = {};
    const deleted = [];
    const cached = [];
    const opened = [];
    let claimed = false;

    const sandbox = {
        URL,
        Request,
        self: {
            registration: {
                scope: 'https://example.com/ai-agents-guide/'
            },
            addEventListener(type, handler) {
                handlers[type] = handler;
            },
            clients: {
                async claim() {
                    claimed = true;
                }
            }
        },
        caches: {
            async open(name) {
                opened.push(name);
                return {
                    async addAll(assets) {
                        cached.push(...assets);
                    }
                };
            },
            async keys() {
                return [
                    'ai-agents-guide-v0',
                    'ai-agents-guide-v1',
                    'ai-agents-guide-v2',
                    'ai-agents-guide-v3',
                    'unrelated-app-v1'
                ];
            },
            async delete(name) {
                deleted.push(name);
                return true;
            }
        }
    };

    vm.runInNewContext(workerSource, sandbox);

    return {
        handlers,
        deleted,
        cached,
        opened,
        isClaimed: () => claimed
    };
}

test('service worker precaches all essential resources', async () => {
    const worker = loadWorker();
    let pending;

    worker.handlers.install({
        waitUntil(promise) {
            pending = promise;
        }
    });

    await pending;

    assert.deepStrictEqual(worker.opened, [
        'ai-agents-guide-v3'
    ]);

    const expected = [
        './',
        './index.html',
        './concepts.html',
        './codex.html',
        './claude-code.html',
        './hermes.html',
        './gemini-cli.html',
        './freebuff.html',
        './404.html',
        './style.css',
        './script.js',
        './manifest.webmanifest',
        './assets/favicon.svg',
        './assets/ai-agents-guide-hero.svg'
    ];

    for (const asset of expected) {
        assert.ok(worker.cached.some(request =>
            request.url === new URL(
                asset, 'https://example.com/ai-agents-guide/'
            ).href && request.cache === 'reload'
        ), asset);
    }
});

test('activation deletes only outdated guide caches', async () => {
    const worker = loadWorker();
    let pending;

    worker.handlers.activate({
        waitUntil(promise) {
            pending = promise;
        }
    });

    await pending;

    assert.deepStrictEqual(worker.deleted, [
        'ai-agents-guide-v0',
        'ai-agents-guide-v1',
        'ai-agents-guide-v2'
    ]);

    assert.ok(worker.isClaimed());
});

function loadFetchWorker({ offline = false } = {}) {
    const handlers = {};
    const writes = [];
    const cachedResponse = { body: 'Cached guide' };
    const freshResponse = {
        ok: true,
        body: 'Updated guide',
        clone() {
            return { ...this };
        }
    };

    const sandbox = {
        URL,
        Request,
        self: {
            registration: {
                scope: 'https://example.com/ai-agents-guide/'
            },
            addEventListener(type, handler) {
                handlers[type] = handler;
            }
        },
        caches: {
            async open() {
                return {
                    async match(request) {
                        assert.ok(!new URL(request).search);
                        return cachedResponse;
                    },
                    async put(request, response) {
                        writes.push({ request, response });
                    }
                };
            }
        },
        async fetch() {
            if (offline) throw new Error('Network unavailable');
            return freshResponse;
        }
    };

    vm.runInNewContext(workerSource, sandbox);

    return { handlers, writes, cachedResponse, freshResponse };
}

test('online requests return fresh content and update the cache', async () => {
    const worker = loadFetchWorker();
    let pending;

    worker.handlers.fetch({
        request: {
            method: 'GET',
            url: 'https://example.com/ai-agents-guide/index.html'
        },
        respondWith(promise) {
            pending = promise;
        }
    });

    assert.strictEqual(await pending, worker.freshResponse);
    assert.strictEqual(worker.writes.length, 1);
    assert.strictEqual(worker.writes[0].response.body, 'Updated guide');
});

test('offline requests return cached guide content', async () => {
    const worker = loadFetchWorker({ offline: true });
    let pending;

    worker.handlers.fetch({
        request: {
            method: 'GET',
            url: 'https://example.com/ai-agents-guide/codex.html'
        },
        respondWith(promise) {
            pending = promise;
        }
    });

    assert.strictEqual(await pending, worker.cachedResponse);
    assert.strictEqual(worker.writes.length, 0);
});

test('service worker ignores third-party and non-GET requests', () => {
    const worker = loadFetchWorker();

    const requests = [
        {
            method: 'GET',
            url: 'https://www.googletagmanager.com/gtag/js'
        },
        {
            method: 'POST',
            url: 'https://example.com/ai-agents-guide/index.html'
        }
    ];

    for (const request of requests) {
        worker.handlers.fetch({
            request,
            respondWith() {
                assert.fail('Request should not be intercepted');
            }
        });
    }
});
test('offline requests with query parameters return cached content', async () => {
    const worker = loadFetchWorker({ offline: true });
    let pending;

    worker.handlers.fetch({
        request: {
            method: 'GET',
            url: 'https://example.com/ai-agents-guide/index.html?utm_source=chatgpt.com'
        },
        respondWith(promise) {
            pending = promise;
        }
    });

    assert.ok(pending);
    assert.strictEqual(await pending, worker.cachedResponse);
    assert.strictEqual(worker.writes.length, 0);
});

test('online requests with query parameters use normalized cache keys', async () => {
    const worker = loadFetchWorker();
    let pending;

    worker.handlers.fetch({
        request: {
            method: 'GET',
            url: 'https://example.com/ai-agents-guide/index.html?utm_source=chatgpt.com'
        },
        respondWith(promise) {
            pending = promise;
        }
    });

    assert.ok(pending);
    assert.strictEqual(await pending, worker.freshResponse);
    assert.strictEqual(worker.writes.length, 1);
    assert.strictEqual(
        worker.writes[0].request,
        'https://example.com/ai-agents-guide/index.html'
    );
});
test('every page links to the core concepts guide in primary navigation', () => {
    const pages = [
        'index.html',
        'concepts.html',
        'codex.html',
        'claude-code.html',
        'hermes.html',
        'gemini-cli.html',
        'freebuff.html',
        '404.html'
    ];

    for (const file of pages) {
        const html = fs.readFileSync(
            path.join(__dirname, '..', file), 'utf8'
        );

        const nav = html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/);

        assert.ok(nav, `${file} has navigation`);
        assert.ok(
            nav[0].includes('href="concepts.html"'),
            `${file} links to core concepts`
        );
    }
});

test('core concepts page covers the required topics', () => {
    const html = fs.readFileSync(
        path.join(__dirname, '..', 'concepts.html'), 'utf8'
    );

    const topics = [
        'The agent loop',
        'Tools',
        'Memory and context',
        'Planning and execution',
        'Failure modes',
        'Worked example'
    ];

    for (const topic of topics) {
        assert.ok(html.includes(topic), `missing topic: ${topic}`);
    }

    assert.ok(html.includes('href="concepts.html" aria-current="page"'));
    assert.ok(html.includes('Last verified:'));
    assert.ok(html.includes('href="index.html"'));
});

test('core concepts table of contents points to existing sections', () => {
    const html = fs.readFileSync(
        path.join(__dirname, '..', 'concepts.html'), 'utf8'
    );

    const toc = html.match(/<aside\b[^>]*>[\s\S]*?<\/aside>/);
    assert.ok(toc, 'table of contents exists');

    const links = [...toc[0].matchAll(/href="#([^"]+)"/g)];
    assert.strictEqual(links.length, 6);

    for (const [, id] of links) {
        assert.ok(
            html.includes(`id="${id}"`),
            `missing section: ${id}`
        );
    }
});

test('homepage, README and sitemap link to the core concepts guide', () => {
    const root = path.join(__dirname, '..');
    const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
    const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');

    const url = 'https://mugdhoai.github.io/ai-agents-guide/concepts.html';

    assert.ok(
        /href="concepts.html"[^>]*>Read the core concepts/.test(home),
        'homepage concepts button'
    );
    assert.ok(readme.includes(url), 'README link');
    assert.ok(sitemap.includes(`<loc>${url}</loc>`), 'sitemap entry');
});

test('every page links to the Gemini CLI guide in primary navigation', () => {
    const pages = [
        'index.html',
        'concepts.html',
        'codex.html',
        'claude-code.html',
        'hermes.html',
        'gemini-cli.html',
        'freebuff.html',
        '404.html'
    ];

    for (const file of pages) {
        const html = fs.readFileSync(
            path.join(__dirname, '..', file), 'utf8'
        );

        const nav = html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/);

        assert.ok(nav, `${file} has navigation`);
        assert.ok(
            nav[0].includes('href="gemini-cli.html"'),
            `${file} links to Gemini CLI`
        );
    }
});

test('Gemini CLI guide table of contents points to existing sections', () => {
    const html = fs.readFileSync(
        path.join(__dirname, '..', 'gemini-cli.html'), 'utf8'
    );

    const toc = html.match(/<aside\b[^>]*>[\s\S]*?<\/aside>/);
    assert.ok(toc, 'table of contents exists');

    const links = [...toc[0].matchAll(/href="#([^"]+)"/g)];
    assert.strictEqual(links.length, 8);

    for (const [, id] of links) {
        assert.ok(
            html.includes(`id="${id}"`),
            `missing section: ${id}`
        );
    }

    assert.ok(html.includes('href="gemini-cli.html" aria-current="page"'));
    assert.ok(html.includes('Last verified:'));
    assert.ok(html.includes('GEMINI.md'));
});

test('homepage, README and sitemap link to the Gemini CLI guide', () => {
    const root = path.join(__dirname, '..');
    const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
    const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');

    const url = 'https://mugdhoai.github.io/ai-agents-guide/gemini-cli.html';

    assert.ok(
        /class="card c4" href="gemini-cli.html"/.test(home),
        'homepage Gemini CLI card'
    );
    assert.ok(readme.includes(url), 'README link');
    assert.ok(sitemap.includes(`<loc>${url}</loc>`), 'sitemap entry');
});

test('agent guide code blocks have descriptive, unique labels', () => {
    const root = path.join(__dirname, '..');
    const pages = ['codex.html', 'claude-code.html', 'hermes.html', 'freebuff.html'];

    for (const page of pages) {
        const html = fs.readFileSync(path.join(root, page), 'utf8');
        const preCount = [...html.matchAll(/<pre\b/g)].length;
        const labels = [...html.matchAll(/<pre\b[^>]*\baria-label="([^"]*)"/g)]
            .map(([, label]) => label);

        assert.strictEqual(labels.length, preCount, `${page}: every code block needs an aria-label`);
        assert.ok(
            labels.every((label) => label !== 'Code sample'),
            `${page}: generic code sample labels are not descriptive`
        );
        assert.strictEqual(
            new Set(labels).size,
            labels.length,
            `${page}: code block labels must be unique`
        );
    }
});

test('client-side search finds prompts across multiple guides with working links', () => {
    const page = loadPage(memoryStorage(), { search: true });
    assert.strictEqual(page.loadError, null);
    const { searchInput, searchResults, searchClear, searchStatus } = page.searchElements;

    searchInput.value = 'debug';
    for (const fn of searchInput.listeners.input || []) fn();

    assert.strictEqual(searchResults.getAttribute('hidden'), null);
    assert.strictEqual(searchClear.getAttribute('hidden'), null);
    assert.strictEqual(searchInput.getAttribute('aria-expanded'), 'true');

    const hrefs = searchResults.children.map((node) => node.getAttribute('href'));
    assert.ok(hrefs.includes('freebuff.html#s4'), 'includes Freebuff prompt link');
    assert.ok(hrefs.includes('codex.html#s4'), 'includes Codex prompt link');
    assert.ok(hrefs.includes('claude-code.html#s4'), 'includes Claude Code prompt link');
    assert.ok(hrefs.includes('hermes.html#s4'), 'includes Hermes prompt link');
    assert.ok(hrefs.includes('gemini-cli.html#s4'), 'includes Gemini CLI prompt link');
    assert.ok(searchStatus.textContent.includes('results for debug'));
});

test('client-side search matches install, errors, empty state, and keyboard controls', () => {
    const page = loadPage(memoryStorage(), { search: true });
    const { searchInput, searchResults, searchClear, searchStatus } = page.searchElements;

    searchInput.value = 'CLAUDE.md';
    for (const fn of searchInput.listeners.input || []) fn();
    const claudeHrefs = searchResults.children.map((node) => node.getAttribute('href'));
    assert.ok(claudeHrefs.includes('claude-code.html#s7'), 'finds CLAUDE.md section');

    // Empty state for unmatched query
    searchInput.value = 'zzzznotfound';
    for (const fn of searchInput.listeners.input || []) fn();
    assert.strictEqual(searchResults.children.length, 1);
    assert.strictEqual(searchResults.children[0].className, 'search-empty');
    assert.ok(searchStatus.textContent.includes('No results found'));

    // Restore results and test keyboard ArrowDown / ArrowUp / Enter / Escape
    searchInput.value = 'codex not found';
    for (const fn of searchInput.listeners.input || []) fn();
    const links = searchResults.children;
    assert.ok(links.length >= 1);
    assert.strictEqual(links[0].getAttribute('href'), 'codex.html#s5');

    for (const fn of searchInput.listeners.keydown || []) fn({ key: 'ArrowDown' });
    assert.ok(links[0].focused, 'ArrowDown focuses first result');

    for (const fn of searchInput.listeners.keydown || []) fn({ key: 'Enter' });
    assert.strictEqual(page.sandbox.location.href, 'codex.html#s5');

    for (const fn of searchInput.listeners.keydown || []) fn({ key: 'Escape' });
    assert.strictEqual(searchInput.value, '');
    assert.strictEqual(searchResults.getAttribute('hidden'), '');
    assert.strictEqual(searchClear.getAttribute('hidden'), '');
    assert.strictEqual(searchInput.getAttribute('aria-expanded'), 'false');
    assert.ok(searchInput.focused, 'Escape returns focus to input');
    assert.strictEqual(searchStatus.textContent, 'Search cleared');
});

test('all client-side search index targets resolve to existing files and section IDs', () => {
    const root = path.join(__dirname, '..');
    const urlMatches = [...source.matchAll(/url:'([^']+)'/g)].map(([, u]) => u);
    assert.ok(urlMatches.length >= 60, 'expected full guide search index');

    for (const target of urlMatches) {
        const [file, hash] = target.split('#');
        const html = fs.readFileSync(path.join(root, file), 'utf8');
        if (hash) {
            assert.ok(html.includes(`id="${hash}"`), `${target} missing anchor id="${hash}"`);
        }
    }
});

test('homepage comparison table contains all five agent guides', () => {
    const html = fs.readFileSync(
        path.join(__dirname, '..', 'index.html'),
        'utf8'
    );

    // Check that the comparison section exists
    const comparison = html.match(
        /<section\b(?=[^>]*\bid="comparison")[^>]*>[\s\S]*?<\/section>/
    );

    assert.ok(comparison, 'comparison section exists');

    const table = comparison[0];

    // Check table headings
    const headings = [
        'Guide',
        'Cost and access',
        'Where it runs',
        'Start here if'
    ];

    for (const heading of headings) {
        assert.ok(
            table.includes(heading),
            `comparison table is missing heading: ${heading}`
        );
    }

    // Check all five agent links
    const agents = [
        ['Freebuff', 'freebuff.html'],
        ['OpenAI Codex', 'codex.html'],
        ['Claude Code', 'claude-code.html'],
        ['Hermes Agent', 'hermes.html'],
        ['Gemini CLI', 'gemini-cli.html']
    ];

    for (const [name, link] of agents) {
        assert.ok(
            table.includes(`href="${link}"`),
            `comparison table is missing link for ${name}`
        );

        assert.ok(
            table.includes(name),
            `comparison table is missing ${name}`
        );
    }

    // Ensure exactly five agent links are present
    const links = [
        ...table.matchAll(/href="(?:freebuff|codex|claude-code|hermes|gemini-cli)\.html"/g)
    ];

    assert.strictEqual(
        links.length,
        5,
        'comparison table should contain exactly five agent links'
    );
});
