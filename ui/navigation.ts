export function move(index: number, count: number, key: string, shift = false) {
  switch (key) {
    case "Home":
      return 0;
    case "End":
      return count - 1;
    case "ArrowRight":
      return Math.min(count - 1, index + 1);
    case "ArrowLeft":
      return Math.max(0, index - 1);
    case " ":
      return move(index, count, shift ? "ArrowLeft" : "ArrowRight");
    default:
      return index;
  }
}
export function gesture() {
  let last = -Infinity,
    total = 0,
    turned = false;
  return (delta: number, time: number) => {
    if (time - last > 160) {
      total = 0;
      turned = false;
    }
    last = time;
    total += delta;
    if (turned || Math.abs(total) < 32) return 0;
    turned = true;
    return Math.sign(total);
  };
}
