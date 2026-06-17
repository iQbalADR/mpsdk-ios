(function () {
    window.NativeBridge = {
        _callbacks: {},
        _callbackId: 0,
        _eventListeners: {},
        _registeredFunctions: {},

        _call: function (action, params) {
            return new Promise(function (resolve, reject) {
                var callbackId = 'cb_' + (++NativeBridge._callbackId);
                NativeBridge._callbacks[callbackId] = { resolve: resolve, reject: reject };

                window.webkit.messageHandlers.NativeBridge.postMessage({
                    action: action,
                    params: params || {},
                    callbackId: callbackId
                });
            });
        },

        _handleCallback: function (callbackId, result) {
            var callback = NativeBridge._callbacks[callbackId];
            if (callback) {
                if (result.error) {
                    callback.reject(new Error(result.error));
                } else {
                    callback.resolve(result);
                }
                delete NativeBridge._callbacks[callbackId];
            }
        },

        // ==========================================
        // Event System (Native → JS)
        // ==========================================

        _onNativeEvent: function (eventName, data) {
            var listeners = NativeBridge._eventListeners[eventName] || [];
            listeners.forEach(function (listener) {
                try {
                    listener(data);
                } catch (e) {
                    console.error('Event listener error:', e);
                }
            });
        },

        on: function (eventName, callback) {
            if (!NativeBridge._eventListeners[eventName]) {
                NativeBridge._eventListeners[eventName] = [];
            }
            NativeBridge._eventListeners[eventName].push(callback);
            return function () {
                NativeBridge.off(eventName, callback);
            };
        },

        off: function (eventName, callback) {
            var listeners = NativeBridge._eventListeners[eventName];
            if (listeners) {
                var index = listeners.indexOf(callback);
                if (index > -1) {
                    listeners.splice(index, 1);
                }
            }
        },

        once: function (eventName, callback) {
            var self = this;
            var wrapper = function (data) {
                self.off(eventName, wrapper);
                callback(data);
            };
            this.on(eventName, wrapper);
        },

        // ==========================================
        // Function Registry (Native → JS)
        // ==========================================

        _callFromNative: function (functionName, args) {
            var fn = NativeBridge._registeredFunctions[functionName];
            if (fn) {
                try {
                    return fn.apply(null, args);
                } catch (e) {
                    console.error('Function call error:', e);
                    return { error: e.message };
                }
            } else {
                console.warn('Function not registered:', functionName);
                return { error: 'Function not registered' };
            }
        },

        register: function (functionName, callback) {
            NativeBridge._registeredFunctions[functionName] = callback;
        },

        unregister: function (functionName) {
            delete NativeBridge._registeredFunctions[functionName];
        },

        // ==========================================
        // Device & App APIs
        // ==========================================

        getDeviceInfo: function () {
            return this._call('getDeviceInfo');
        },

        setNavigationBarTitle: function (title) {
            return this._call('setNavigationBarTitle', { title: title });
        },

        // ==========================================
        // UI APIs
        // ==========================================

        showToast: function (message) {
            return this._call('showToast', { message: message });
        },

        showAlert: function (title, message) {
            return this._call('showAlert', { title: title, message: message });
        },

        showConfirm: function (title, message) {
            return this._call('showConfirm', { title: title, message: message });
        },

        hapticFeedback: function (type) {
            return this._call('hapticFeedback', { type: type || 'medium' });
        },

        // ==========================================
        // Storage APIs
        // ==========================================

        getStorage: function (key) {
            return this._call('getStorage', { key: key });
        },

        setStorage: function (key, value) {
            return this._call('setStorage', { key: key, value: value });
        },

        removeStorage: function (key) {
            return this._call('removeStorage', { key: key });
        },

        // ==========================================
        // Location APIs
        // ==========================================

        getLocation: function () {
            return this._call('getLocation');
        },

        // ==========================================
        // Camera & Photo APIs
        // ==========================================

        scanBarcode: function () {
            return this._call('scanBarcode');
        },

        // ==========================================
        // NFC APIs
        // ==========================================

        // options: { alertMessage?: string (iOS prompt), timeoutMs?: number (Android only) }
        // Resolves with { records: [...] } on success or { error, reason } on failure.
        nfcRead: function (options) {
            return this._call('nfcRead', options || {});
        },

        nfcCancel: function () {
            return this._call('nfcCancel');
        },

        takePhoto: function () {
            return this._call('takePhoto');
        },

        choosePhoto: function () {
            return this._call('choosePhoto');
        },

        // ==========================================
        // Share & File APIs
        // ==========================================

        share: function (options) {
            return this._call('share', options || {});
        },

        saveImageToPhotos: function (base64Image) {
            return this._call('saveImageToPhotos', { image: base64Image });
        },

        downloadFile: function (url, filename) {
            return this._call('downloadFile', { url: url, filename: filename });
        },

        // ==========================================
        // Clipboard APIs
        // ==========================================

        copyToClipboard: function (text) {
            return this._call('copyToClipboard', { text: text });
        },

        getClipboard: function () {
            return this._call('getClipboard');
        },

        // ==========================================
        // Analytics APIs (Rate Limited)
        // ==========================================

        analytics: {
            logEvent: function (name, params) {
                return NativeBridge._call('analyticsLogEvent', { name: name, params: params });
            },

            logError: function (error, context) {
                return NativeBridge._call('analyticsLogError', { error: error, context: context });
            },

            logScreenView: function (screenName, screenClass) {
                return NativeBridge._call('analyticsLogScreenView', { screenName: screenName, screenClass: screenClass });
            },

            setUserId: function (userId) {
                return NativeBridge._call('analyticsSetUserId', { userId: userId });
            },

            setUserProperty: function (name, value) {
                return NativeBridge._call('analyticsSetUserProperty', { name: name, value: value });
            }
        },

        // ==========================================
        // Custom Actions (JS → Native)
        // ==========================================

        callCustomAction: function (action, params) {
            return this._call(action, params || {});
        }
    };

    console.log('✅ NativeBridge initialized');
})();
