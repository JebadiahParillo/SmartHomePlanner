import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { Card } from "@heroui/react";
import { STEP } from "../lib/nudge";

const pad = "btn-soft touch";

/** Buttons that do what dragging does, for anyone who can't or would rather not drag. */
export function NudgePad({
  name,
  onMove,
  onResize,
}: {
  name: string;
  onMove: (dx: number, dy: number) => void;
  onResize?: (dw: number, dh: number) => void;
}) {
  return (
    <Card>
      <Card.Header>
        <Card.Title>Move without dragging</Card.Title>
        <Card.Description>
          Each press moves {name} about half a foot.{" "}
          {onResize ? "Arrow keys do the same when the room is focused; Shift plus an arrow resizes it." : "Arrow keys do the same when it is focused."}
        </Card.Description>
      </Card.Header>
      <Card.Content className="gap-3">
        <div role="group" aria-label={`Move ${name}`} className="grid w-fit grid-cols-3 gap-1">
          <span />
          <button type="button" className={pad} aria-label="Move up" onClick={() => onMove(0, -STEP)}><ArrowUp size={16} /></button>
          <span />
          <button type="button" className={pad} aria-label="Move left" onClick={() => onMove(-STEP, 0)}><ArrowLeft size={16} /></button>
          <span />
          <button type="button" className={pad} aria-label="Move right" onClick={() => onMove(STEP, 0)}><ArrowRight size={16} /></button>
          <span />
          <button type="button" className={pad} aria-label="Move down" onClick={() => onMove(0, STEP)}><ArrowDown size={16} /></button>
          <span />
        </div>
        {onResize && (
          <div role="group" aria-label={`Resize ${name}`} className="flex flex-wrap gap-1">
            <button type="button" className={pad} onClick={() => onResize(STEP, 0)}>Wider</button>
            <button type="button" className={pad} onClick={() => onResize(-STEP, 0)}>Narrower</button>
            <button type="button" className={pad} onClick={() => onResize(0, STEP)}>Taller</button>
            <button type="button" className={pad} onClick={() => onResize(0, -STEP)}>Shorter</button>
          </div>
        )}
      </Card.Content>
    </Card>
  );
}
