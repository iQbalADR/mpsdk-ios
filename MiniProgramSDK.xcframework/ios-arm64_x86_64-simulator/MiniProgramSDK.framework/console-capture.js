(function () {
    // Store original console methods
    var originalLog = console.log;
    var originalWarn = console.warn;
    var originalError = console.error;
    var originalDebug = console.debug;
    var originalInfo = console.info;

    function stringifyArg(arg) {
        if (arg == null) return String(arg);
        if (typeof arg === 'string') return arg;
        if (arg instanceof Error) return (arg.stack || (arg.name + ': ' + arg.message));
        if (typeof arg === 'object') {
            try { return JSON.stringify(arg, null, 2); }
            catch (e) { return String(arg); }
        }
        return String(arg);
    }

    function sendToNative(level, args, extra) {
        try {
            var message = Array.from(args).map(stringifyArg).join(' ');
            var params = { level: level, message: message };
            if (extra) {
                if (extra.file) params.file = extra.file;
                if (typeof extra.line === 'number') params.line = extra.line;
            }
            if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.NativeBridge) {
                window.webkit.messageHandlers.NativeBridge.postMessage({
                    action: '_debugConsole',
                    callbackId: 'debug_' + Date.now(),
                    params: params
                });
            }
        } catch (e) {
            // Ignore errors in debug logging
        }
    }

    console.log = function () {
        originalLog.apply(console, arguments);
        sendToNative('log', arguments);
    };

    console.warn = function () {
        originalWarn.apply(console, arguments);
        sendToNative('warn', arguments);
    };

    console.error = function () {
        originalError.apply(console, arguments);
        sendToNative('error', arguments);
    };

    console.debug = function () {
        originalDebug.apply(console, arguments);
        sendToNative('debug', arguments);
    };

    console.info = function () {
        originalInfo.apply(console, arguments);
        sendToNative('info', arguments);
    };

    // Capture uncaught errors AND resource load failures.
    // `error` events for resource tags (script/link/img) don't bubble — listen in
    // capture phase. These are exactly the failures that cause blank pages under
    // file:// (e.g. `<base href="/">` mis-resolution, modulepreload of missing chunks).
    window.addEventListener('error', function (e) {
        var target = e.target || e.srcElement;
        if (target && target !== window && target.tagName) {
            var tag = String(target.tagName).toLowerCase();
            var url = target.src || target.href || '';
            sendToNative('error', [
                'Resource failed to load: <' + tag + '> ' + url
            ], { file: url || undefined });
            return;
        }
        var detail = (e.error && (e.error.stack || e.error.message)) || e.message || 'Error';
        sendToNative('error', [detail], { file: e.filename, line: e.lineno });
    }, true);

    // Capture unhandled promise rejections
    window.addEventListener('unhandledrejection', function (e) {
        var reason = e.reason;
        var msg;
        if (reason && reason.stack) msg = reason.stack;
        else if (reason && reason.message) msg = reason.message;
        else { try { msg = JSON.stringify(reason); } catch (_) { msg = String(reason); } }
        sendToNative('error', ['Unhandled rejection: ' + msg]);
    });

    // Surface a one-shot snapshot of the document state shortly after first paint.
    // This is the single most useful signal when a page renders blank: it tells you
    // whether scripts ran, whether app-root populated, and what assets were on the page.
    function snapshot() {
        try {
            var scripts = Array.prototype.map.call(document.scripts, function (s) {
                return (s.src || '(inline)') + (s.type ? ' [type=' + s.type + ']' : '');
            });
            var links = Array.prototype.map.call(document.querySelectorAll('link'), function (l) {
                return (l.rel || '?') + ' → ' + (l.href || '(none)');
            });
            var appRoot = document.querySelector('app-root, [ng-version], #app, #root, [data-reactroot]');
            var info = {
                url: location.href,
                baseURI: document.baseURI,
                readyState: document.readyState,
                title: document.title,
                bodyChildren: document.body ? document.body.childElementCount : 0,
                rootSelector: appRoot ? appRoot.tagName.toLowerCase() : null,
                rootChildren: appRoot ? appRoot.childElementCount : 0,
                rootHTMLPreview: appRoot ? (appRoot.innerHTML || '').slice(0, 200) : null,
                scriptCount: document.scripts.length,
                scripts: scripts,
                links: links
            };
            sendToNative('info', ['[Snapshot] ' + JSON.stringify(info, null, 2)]);
        } catch (e) {
            sendToNative('warn', ['Snapshot failed: ' + (e && e.message)]);
        }
    }

    if (document.readyState === 'complete') {
        setTimeout(snapshot, 100);
    } else {
        window.addEventListener('load', function () { setTimeout(snapshot, 100); });
    }

    console.log('[MiniProgramDebugger] Console capture initialized');
})();
