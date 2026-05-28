"use client";

import { useEffect } from "react";
import { AppErrorState } from "@/components/layout/app-error-state";

export default function ProtectedError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <AppErrorState
      title="No se pudo renderizar esta seccion"
      detail="Puedes volver a intentarlo sin perder ventas, productos o configuraciones guardadas localmente."
      onRetry={reset}
    />
  );
}
