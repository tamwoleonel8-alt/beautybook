"use client";

import type { ReactNode } from "react";

export default function ConfirmSubmitButton({
  children,
  confirmation,
  className,
}: {
  children: ReactNode;
  confirmation: string;
  className: string;
}) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(event) => {
        if (!window.confirm(confirmation)) event.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
