export const isEditableTarget = (target: EventTarget | null): boolean => {
  const el = target as { isContentEditable?: boolean; tagName?: string } | null;
  return !!el && (!!el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName ?? ""));
};
