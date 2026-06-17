(function () {
    if (window.__MP_NETWORK_LOGGER__) return;
    window.__MP_NETWORK_LOGGER__ = true;

    function send(record) {
        try {
            window.webkit.messageHandlers.NetworkLogger.postMessage(record);
        } catch (e) { /* host without logger */ }
    }

    function uuid() {
        return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    }

    function safeText(body) {
        if (body == null) return null;
        if (typeof body === 'string') return body;
        if (body instanceof FormData) {
            var pairs = [];
            try { body.forEach(function (v, k) { pairs.push(k + '=' + String(v)); }); } catch (e) {}
            return '[FormData] ' + pairs.join('&');
        }
        if (body instanceof URLSearchParams) return body.toString();
        if (body instanceof Blob) return '[Blob ' + body.size + ' bytes]';
        if (body instanceof ArrayBuffer) return '[ArrayBuffer ' + body.byteLength + ' bytes]';
        try { return JSON.stringify(body); } catch (e) { return String(body); }
    }

    function absoluteUrl(u) {
        try { return new URL(String(u), location.href).href; }
        catch (e) { return String(u); }
    }

    function headersFromObj(h) {
        var out = {};
        if (!h) return out;
        if (typeof h.forEach === 'function') {
            h.forEach(function (v, k) { out[k] = v; });
        } else if (Array.isArray(h)) {
            h.forEach(function (kv) { out[kv[0]] = kv[1]; });
        } else if (typeof h === 'object') {
            Object.keys(h).forEach(function (k) { out[k] = String(h[k]); });
        }
        return out;
    }

    // ============ fetch ============
    var origFetch = window.fetch;
    if (typeof origFetch === 'function') {
        window.fetch = function (input, init) {
            var id = uuid();
            var startedAt = Date.now();
            var url, method, reqHeaders, reqBody;
            try {
                if (input instanceof Request) {
                    url = input.url;
                    method = (init && init.method) || input.method || 'GET';
                    reqHeaders = headersFromObj(input.headers);
                    if (init && init.headers) {
                        Object.assign(reqHeaders, headersFromObj(init.headers));
                    }
                } else {
                    url = absoluteUrl(input);
                    method = (init && init.method) || 'GET';
                    reqHeaders = headersFromObj(init && init.headers);
                }
                reqBody = init && init.body ? safeText(init.body) : null;
            } catch (e) {
                url = absoluteUrl(input); method = 'GET'; reqHeaders = {}; reqBody = null;
            }

            send({
                id: id, type: 'request', source: 'fetch',
                method: method.toUpperCase(), url: url,
                headers: reqHeaders, body: reqBody, startedAt: startedAt
            });

            return origFetch.apply(this, arguments).then(function (response) {
                var cloned;
                try { cloned = response.clone(); } catch (e) { cloned = response; }
                var respHeaders = headersFromObj(cloned.headers);
                var status = cloned.status;
                var statusText = cloned.statusText;
                var finishedAt = Date.now();
                var dur = finishedAt - startedAt;

                cloned.text().then(function (text) {
                    send({
                        id: id, type: 'response', source: 'fetch',
                        status: status, statusText: statusText,
                        headers: respHeaders, body: text,
                        finishedAt: finishedAt, duration: dur
                    });
                }).catch(function () {
                    send({
                        id: id, type: 'response', source: 'fetch',
                        status: status, statusText: statusText,
                        headers: respHeaders, body: '[unreadable body]',
                        finishedAt: finishedAt, duration: dur
                    });
                });
                return response;
            }).catch(function (err) {
                send({
                    id: id, type: 'error', source: 'fetch',
                    error: String(err && (err.message || err)),
                    finishedAt: Date.now(), duration: Date.now() - startedAt
                });
                throw err;
            });
        };
    }

    // ============ XMLHttpRequest ============
    var OrigXHR = window.XMLHttpRequest;
    if (typeof OrigXHR === 'function') {
        var origOpen = OrigXHR.prototype.open;
        var origSend = OrigXHR.prototype.send;
        var origSetHeader = OrigXHR.prototype.setRequestHeader;

        OrigXHR.prototype.open = function (method, url) {
            this.__mp_id = uuid();
            this.__mp_method = String(method || 'GET').toUpperCase();
            this.__mp_url = absoluteUrl(url || '');
            this.__mp_reqHeaders = {};
            return origOpen.apply(this, arguments);
        };

        OrigXHR.prototype.setRequestHeader = function (k, v) {
            try {
                this.__mp_reqHeaders = this.__mp_reqHeaders || {};
                this.__mp_reqHeaders[k] = v;
            } catch (e) {}
            return origSetHeader.apply(this, arguments);
        };

        OrigXHR.prototype.send = function (body) {
            var self = this;
            self.__mp_startedAt = Date.now();
            send({
                id: self.__mp_id, type: 'request', source: 'xhr',
                method: self.__mp_method, url: self.__mp_url,
                headers: self.__mp_reqHeaders || {},
                body: safeText(body), startedAt: self.__mp_startedAt
            });

            self.addEventListener('loadend', function () {
                var respHeaders = {};
                var raw = '';
                try { raw = self.getAllResponseHeaders() || ''; } catch (e) {}
                raw.split(/\r?\n/).forEach(function (line) {
                    var idx = line.indexOf(':');
                    if (idx > 0) respHeaders[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
                });
                var bodyOut;
                try {
                    var rt = self.responseType;
                    if (rt === '' || rt === 'text') bodyOut = self.responseText;
                    else if (rt === 'json') bodyOut = JSON.stringify(self.response);
                    else bodyOut = '[' + (rt || 'binary') + ']';
                } catch (e) { bodyOut = '[unavailable]'; }
                var finishedAt = Date.now();
                send({
                    id: self.__mp_id, type: 'response', source: 'xhr',
                    status: self.status, statusText: self.statusText,
                    headers: respHeaders, body: bodyOut,
                    finishedAt: finishedAt, duration: finishedAt - (self.__mp_startedAt || finishedAt)
                });
            });

            return origSend.apply(this, arguments);
        };
    }
})();
