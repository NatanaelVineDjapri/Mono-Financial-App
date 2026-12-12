// Web preview only (see metro.config.js): react-native-linear-gradient has no web build, and react-native-gifted-charts
// (bar charts on Overview and Reports) loads it at import time. This stand-in draws a flat View in the first colour, which is
// enough to open the app in a browser. Android builds never resolve this file.
const React = require('react');
const { View } = require('react-native');

function LinearGradient({ colors, style, children, ...rest }) {
  const first = Array.isArray(colors) && colors.length > 0 ? colors[0] : 'transparent';
  return React.createElement(View, { ...rest, style: [{ backgroundColor: first }, style] }, children);
}

module.exports = { LinearGradient, default: LinearGradient };
