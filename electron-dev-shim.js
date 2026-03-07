/**
 * electron-dev-shim.js
 * Removes the npm 'electron' package from Node's module cache so that
 * Electron's own built-in module takes precedence.
 * This resolves the Windows bug where require('electron') returns a path string.
 */

// Delete the npm electron entry from the module cache
const electronNpmPath = require.resolve('electron');
delete require.cache[electronNpmPath];

// Also remove from the parent module's children
module.parent && (module.parent.children = module.parent.children.filter(
    (m) => m.filename !== electronNpmPath
));
