import { LockKeyhole, Users } from "lucide-react";
import { diaryVisibilityHint, type DiaryVisibility } from "@/lib/diary-visibility";

/**
 * Per-page audience picker used by the diary editors. Rendered as two radio
 * cards inside a fieldset: `private` stays the default, and `friends` spells
 * out exactly who gains access before the owner can pick it.
 */
export function DiaryVisibilityField({ value = "private" }: { value?: DiaryVisibility }) {
  const options = [
    { value: "private" as const, icon: LockKeyhole, title: "Private" },
    { value: "friends" as const, icon: Users, title: "Friends" },
  ];

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm text-muted">Who can read this page</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-start gap-3 rounded-sm border border-line bg-forest p-3.5 transition-colors has-[:checked]:border-lime has-[:checked]:bg-lime/5 has-[:focus-visible]:ring-1 has-[:focus-visible]:ring-lime"
          >
            <input
              type="radio"
              name="visibility"
              value={option.value}
              defaultChecked={value === option.value}
              className="peer sr-only"
            />
            <option.icon className="mt-0.5 size-4 shrink-0 text-muted transition-colors peer-checked:text-lime" aria-hidden />
            <span className="min-w-0">
              <span className="block text-sm font-medium text-paper">{option.title}</span>
              <span className="mt-0.5 block text-xs leading-5 text-muted">{diaryVisibilityHint(option.value)}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="text-xs leading-5 text-muted">
        Friends pages show on your profile only for people you follow who also follow you back.
        Nothing is ever public, and switching back to Private hides the page again.
      </p>
    </fieldset>
  );
}
