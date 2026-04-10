import { plusDaysIso } from "./reopenTime";

type ReopenSelectorProps = {
  now: Date;
  onChange: (iso: string) => void;
};

export function ReopenSelector({ now, onChange }: ReopenSelectorProps) {
  return (
    <div className="reopen-selector">
      <button type="button" onClick={() => onChange(plusDaysIso(now, 30))}>
        30天后开启
      </button>
      <button type="button" onClick={() => onChange(plusDaysIso(now, 365))}>
        1年后开启
      </button>
    </div>
  );
}
