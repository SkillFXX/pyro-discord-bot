// Colours a slider up to its value (Chrome and Edge have no native way to do it)
export function rangeFill(node) {
  const paint = () => {
    const min = Number(node.min || 0);
    const max = Number(node.max || 100);
    node.style.setProperty('--fill', `${((Number(node.value) - min) / (max - min || 1)) * 100}%`);
  };
  // Runs after Svelte has written the bound value
  const frame = requestAnimationFrame(paint);
  node.addEventListener('input', paint);
  return {
    update: () => requestAnimationFrame(paint),
    destroy: () => {
      cancelAnimationFrame(frame);
      node.removeEventListener('input', paint);
    },
  };
}
