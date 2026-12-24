import { useLayoutEffect, useRef } from "react";
import type { Guide } from "./panels.js";

export function PanelMap({
  guide,
  index,
  jump,
}: {
  guide: Guide;
  index: number;
  jump: (i: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { sample, panels } = guide;
  useLayoutEffect(() => {
    ref.current!.getContext("2d")!.drawImage(sample, 0, 0);
  }, [sample]);
  const ratio = sample.width / sample.height;
  return (
    <nav
      className="panel-map"
      aria-label="Page map"
      style={{ width: `min(17vw, 154px, ${ratio * 29}vh)` }}
    >
      <canvas
        ref={ref}
        aria-hidden="true"
        width={sample.width}
        height={sample.height}
      />
      {panels.map(({ x, y, w, h }, i) => (
        <button
          key={i}
          title={"Go to panel " + (i + 1)}
          aria-label={"Go to panel " + (i + 1)}
          aria-current={i === index ? "step" : undefined}
          style={{
            left: x * 100 + "%",
            top: y * 100 + "%",
            width: w * 100 + "%",
            height: h * 100 + "%",
          }}
          onClick={() => jump(i)}
        >
          <span>{i + 1}</span>
        </button>
      ))}
    </nav>
  );
}
