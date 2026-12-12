// Web preview only (see metro.config.js): expo-file-system's new `File` class has no web implementation, and the database
// opener reads the bundled schema asset through it. On the web the asset is just a URL, so this File reads that URL.
// Everything else is the real module. Android builds never resolve this file.
const real = require('expo-file-system');

class WebFile {
  constructor(uri) {
    this.uri = typeof uri === 'string' ? uri : uri && uri.uri;
  }

  async text() {
    // eslint-disable-next-line no-restricted-globals -- web preview only: reads the app's own bundled asset by its local URL, never a user's data
    const response = await fetch(this.uri);
    return response.text();
  }
}

module.exports = { ...real, File: WebFile };
