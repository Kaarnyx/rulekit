const controls = /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/g;

export function terminalText(value) {
  return value.replace(controls, char => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'));
}

export function terminalJson(value, indent) {
  return JSON.stringify(value, null, indent).split('\n').map(terminalText).join('\n');
}
