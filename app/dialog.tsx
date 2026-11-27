"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

export default function Dialog({ children, className, titleId, id, onClose }: {
  children: ReactNode;
  className?: string;
  titleId: string;
  id?: string;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog?.open) dialog?.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);

  return (
    <dialog ref={ref} id={id} className={className} aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      {children}
    </dialog>
  );
}
