"use client";
import { useState } from "react";
import { setUsable } from "./actions";
export default function Usability({
  route,
  madar,
  usable,
  reason,
}: {
  route: number;
  madar: number;
  usable: string;
  reason: string;
}) {
  const [pending, busy] = useState(false),
    [message, tell] = useState("");
  return (
    <form
      className="card flex flex-wrap gap-2 text-sm"
      onChange={() => tell("")}
      onSubmit={async (e) => {
        e.preventDefault();
        if (pending) return;
        const data = new FormData(e.currentTarget);
        busy(true);
        tell("");
        try {
          tell(
            (await setUsable(data))
              ? "حُفظ حكم الطريق"
              : "تعذّر الحفظ. تحقق من بيانات الطريق وأعد المحاولة.",
          );
        } catch {
          tell("تعذّر الاتصال. راجع الحكم قبل إعادة المحاولة.");
        } finally {
          busy(false);
        }
      }}
    >
      <input type="hidden" name="route" value={route} />
      <input type="hidden" name="madar" value={madar} />
      <label>
        صلاحيته للاعتبار{" "}
        <select
          name="usable"
          disabled={pending}
          defaultValue={usable}
          className="field px-2 py-1"
        >
          <option value="">لم يُحكم بعد</option>
          <option>يُستشهد به</option>
          <option>لا يُستشهد به</option>
        </select>
      </label>
      <input
        aria-label="سبب حكم الطريق"
        name="reason"
        disabled={pending}
        defaultValue={reason}
        placeholder="السبب"
        className="field px-2 py-1 flex-1 min-w-0"
      />
      <button disabled={pending} className="chip chip-accent">
        {pending ? "جارٍ الحفظ…" : "حفظ"}
      </button>
      <span role="status">{message}</span>
    </form>
  );
}
