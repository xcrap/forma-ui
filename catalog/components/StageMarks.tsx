import { useLayoutEffect, useRef, useState } from 'react';
import type { Knob } from '../styling';

type Box = { x: number; y: number; width: number; height: number };
type Marks = {
  stage: { width: number; height: number };
  box: Box;
  /** Corner radii in reading order from the top left, in px. */
  corners: number[];
  /** What a padding or a gap fills. */
  fills: Box[];
};

/** The part that a variable changes: the one it names, or the component itself. */
export function shownPart(carrier: HTMLElement, id: string, knob?: Knob): HTMLElement {
  const own = `[data-fui="${CSS.escape(id)}"]`;
  const component = carrier.matches(own)
    ? carrier
    : (carrier.querySelector<HTMLElement>(own) ?? carrier);
  if (!knob?.part) return component;
  try {
    const named = /^[\w-]+$/.test(knob.part) ? `[data-part="${knob.part}"]` : knob.part;
    const parts = [...component.querySelectorAll<HTMLElement>(named)];
    return parts.find((part) => part.getClientRects().length) ?? component;
  } catch {
    return component;
  }
}

/** Where a part or a piece of text is on this page, also when it is inside a preview frame. */
function boxOf(node: Element | Range): Box {
  const box = node.getBoundingClientRect();
  const doc = 'ownerDocument' in node ? node.ownerDocument : node.startContainer.ownerDocument;
  const frame = doc?.defaultView?.frameElement?.getBoundingClientRect();
  return {
    x: box.x + (frame?.x ?? 0),
    y: box.y + (frame?.y ?? 0),
    width: box.width,
    height: box.height,
  };
}

function gapsBetween(element: HTMLElement): Box[] {
  // Words count as well: a gap can lie between an icon and its label.
  const boxes = [...element.childNodes]
    .map((node) => {
      if (node.nodeType === Node.ELEMENT_NODE) return boxOf(node as Element);
      const range = element.ownerDocument.createRange();
      range.selectNodeContents(node);
      return boxOf(range);
    })
    .filter(({ width, height }) => width && height);
  return boxes.slice(1).flatMap((next, index) => {
    const last = boxes[index];
    const top = Math.max(last.y, next.y);
    const bottom = Math.min(last.y + last.height, next.y + next.height);
    if (bottom > top) {
      const [left, right] = next.x > last.x ? [last, next] : [next, last];
      const x = left.x + left.width;
      return right.x > x ? [{ x, y: top, width: right.x - x, height: bottom - top }] : [];
    }
    const y = last.y + last.height;
    const x = Math.max(last.x, next.x);
    const width = Math.min(last.x + last.width, next.x + next.width) - x;
    return next.y > y && width > 0 ? [{ x, y, width, height: next.y - y }] : [];
  });
}

function measure(stage: Element, element: HTMLElement, name: string): Marks {
  const origin = stage.getBoundingClientRect();
  const style = getComputedStyle(element);
  const number = (property: string) => parseFloat(style.getPropertyValue(property)) || 0;
  const box = boxOf(element);
  let fills: Box[] = [];
  if (/-gap$/.test(name)) fills = gapsBetween(element);
  if (/-padding(-\w+)?$/.test(name)) {
    const [top, right, bottom, left] = ['top', 'right', 'bottom', 'left'].map(
      (side) => number('padding-' + side) + number(`border-${side}-width`),
    );
    const middle = box.height - top - bottom;
    fills = [
      { x: box.x, y: box.y, width: box.width, height: top },
      { x: box.x, y: box.y + box.height - bottom, width: box.width, height: bottom },
      { x: box.x, y: box.y + top, width: left, height: middle },
      { x: box.x + box.width - right, y: box.y + top, width: right, height: middle },
    ].filter(({ width, height }) => width > 0 && height > 0);
  }
  const place = ({ x, y, width, height }: Box) => ({
    x: x - origin.x,
    y: y - origin.y,
    width,
    height,
  });
  const limit = Math.min(box.width, box.height) / 2;
  return {
    stage: { width: origin.width, height: origin.height },
    box: place(box),
    corners: ['top-left', 'top-right', 'bottom-right', 'bottom-left'].map((corner) =>
      Math.min(limit, number(`border-${corner}-radius`)),
    ),
    fills: fills.map(place),
  };
}

const rounded = (value: number) => Math.round(value * 10) / 10;

/** Four corner strokes that follow the radius of the box, a step outside of it. */
function cornerPath({ x, y, width, height }: Box, corners: number[]) {
  const away = 3;
  const reach = 7;
  const [left, top, right, bottom] = [x - away, y - away, x + width + away, y + height + away];
  return [
    [left, top, 1, 1, 1],
    [right, top, -1, 1, 0],
    [right, bottom, -1, -1, 1],
    [left, bottom, 1, -1, 0],
  ]
    .map(([cx, cy, sx, sy, sweep], index) => {
      const radius = corners[index] ? corners[index] + away : 0;
      const start = `M${cx} ${cy + sy * (radius + reach)}V${cy + sy * radius}`;
      const arc = radius ? `A${radius} ${radius} 0 0 ${sweep} ${cx + sx * radius} ${cy}` : '';
      return `${start}${arc}H${cx + sx * (radius + reach)}`;
    })
    .join('');
}

/**
 * Pencil marks on the stage for the variable under the reader's hand: which part it changes, and how
 * large that is now.
 */
export function StageMarks({
  knob,
  element,
  id,
}: {
  knob?: Knob;
  element: HTMLElement | null;
  id: string;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const [marks, setMarks] = useState<Marks>();
  useLayoutEffect(() => {
    if (!knob || !element) {
      setMarks(undefined);
      return;
    }
    // Followed frame by frame while the marks show: a transition or an open menu moves the part.
    let frame = 0;
    let last = '';
    const follow = () => {
      const stage = layer.current?.parentElement;
      if (stage && element.isConnected) {
        const next = measure(stage, shownPart(element, id, knob), knob.name);
        const text = JSON.stringify(next);
        if (text !== last) setMarks(next);
        last = text;
      }
      frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [knob, element, id]);

  const property = knob?.name.match(/-(radius|height|width|padding|gap)(-\w+)?$/)?.[1];
  const box = marks?.box;
  return (
    <div ref={layer} className="stage-marks" aria-hidden="true" data-on={knob ? '' : undefined}>
      {marks && box && knob && (
        <svg width={marks.stage.width} height={marks.stage.height}>
          {property === 'radius' && <path d={cornerPath(box, marks.corners)} />}
          {marks.fills.map((fill, index) => (
            <rect key={index} className="stage-fill" {...fill} />
          ))}
          {!marks.fills.length && !/radius|height|width/.test(property ?? '') && (
            <rect
              x={box.x - 4.5}
              y={box.y - 4.5}
              width={box.width + 9}
              height={box.height + 9}
              rx={marks.corners[0] ? marks.corners[0] + 4.5 : 0}
            />
          )}
          {property === 'height' && <Height box={box} stage={marks.stage} />}
          {property === 'width' && <Width box={box} stage={marks.stage} />}
        </svg>
      )}
    </div>
  );
}

function Height({ box, stage }: { box: Box; stage: { width: number } }) {
  // To the left of the part, or inside its edge when the part is as wide as the stage.
  const x = Math.round(box.x > 60 ? box.x - 14 : Math.min(box.x + 14, stage.width - 14)) + 0.5;
  const [top, bottom] = [box.y, box.y + box.height];
  return (
    <>
      <path d={`M${x - 4} ${top}h8M${x - 4} ${bottom}h8M${x} ${top}V${bottom}`} />
      <text
        x={x + (box.x > 60 ? -9 : 9)}
        y={(top + bottom) / 2}
        textAnchor={box.x > 60 ? 'end' : 'start'}
        dominantBaseline="central"
      >
        {rounded(box.height)}
      </text>
    </>
  );
}
function Width({ box, stage }: { box: Box; stage: { height: number } }) {
  // Below the part, since a label stands above it. Above or inside when there is no room.
  const bottom = box.y + box.height;
  const below = bottom + 36 < stage.height;
  const y = Math.round(below ? bottom + 14 : box.y > 72 ? box.y - 14 : box.y + 14) + 0.5;
  const [left, right] = [box.x, box.x + box.width];
  return (
    <>
      <path d={`M${left} ${y - 4}v8M${right} ${y - 4}v8M${left} ${y}H${right}`} />
      <text x={(left + right) / 2} y={below ? y + 17 : y - 9} textAnchor="middle">
        {rounded(box.width)}
      </text>
    </>
  );
}
