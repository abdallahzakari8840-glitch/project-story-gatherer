/* Load optional portal features once, only when the visitor opens them. */
(function () {
  'use strict';
  var pending = {};
  window.loadPortalFeature = function (name) {
    if (!/^(map|games|day|builder)$/.test(name)) return Promise.reject(new Error('Unknown feature'));
    if (!pending[name]) pending[name] = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = '/portal-v5/' + name + '.js?v=opt1';
      script.onload = resolve;
      script.onerror = function () { delete pending[name]; script.remove(); reject(new Error('Feature unavailable')); };
      document.head.appendChild(script);
    });
    return pending[name];
  };
})();