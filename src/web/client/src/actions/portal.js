// Moves an overlay to <body>: its fields no longer bubble into the settings form around it
export function portal(node) {
  document.body.appendChild(node);
  return { destroy: () => node.remove() };
}
