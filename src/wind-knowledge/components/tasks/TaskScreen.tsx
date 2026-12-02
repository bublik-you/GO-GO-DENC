import type { ReactNode } from "react";
import { DialogSheet } from "../../../wind/components/DialogSheet";
import { TaskReward } from "./TaskReward";

export function TaskScreen({ title, label, xp, onBack, children }: {
  title: string; label: string; xp: number; onBack: () => void; children: ReactNode;
}) {
  return (
    <DialogSheet title={title} label={label} onClose={onBack} className="dialog-sheet--task-screen"
      headerAside={<div className="task-total-xp" aria-label="Общий опыт"><TaskReward amount={xp} total /></div>}>
      {children}
    </DialogSheet>
  );
}
