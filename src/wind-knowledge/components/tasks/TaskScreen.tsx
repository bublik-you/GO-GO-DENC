import type { ReactNode } from "react";
import { DialogSheet } from "../../../wind/components/DialogSheet";
import { TaskReward } from "./TaskReward";

export function TaskScreen({ title, label, xp, onBack, children, covered, focus }: {
  title: string; label: string; xp: number; onBack: () => void; children: ReactNode; covered?: boolean; focus?: boolean;
}) {
  return (
    <DialogSheet title={title} label={label} onClose={onBack} covered={covered} back className={"dialog-sheet--task-screen" + (focus?" wind-focus":"")}
      headerAside={<div className="task-total-xp" aria-label="Общий опыт"><TaskReward amount={xp} total /></div>}>
      {children}
    </DialogSheet>
  );
}
